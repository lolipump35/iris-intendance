import { matchCommune, suggestCommunes } from "../config/communes";
import { pricing } from "../config/pricing";

function envValue(name: string): string {
  const fromDev = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  if (fromDev?.trim()) return fromDev.trim();
  const fromMeta = (import.meta.env as Record<string, string | undefined> | undefined)?.[name];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta.trim();
  if (typeof process !== "undefined" && process.env[name]?.trim()) return process.env[name].trim();
  return "";
}

function mapsKey() {
  return envValue("GOOGLE_MAPS_API_KEY") || envValue("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY");
}

export interface DistanceResult {
  ok: true;
  origin: string;
  destination: string;
  km: number;
  minutes: number;
  source: "google" | "fallback";
  approximate: boolean;
  note: string;
}

function fallbackDistance(address: string): DistanceResult {
  const commune = matchCommune(address);
  if (commune) {
    return {
      ok: true,
      origin: pricing.originLabel,
      destination: address,
      km: commune.km,
      minutes: commune.minutes,
      source: "fallback",
      approximate: true,
      note: `Distance indicative jusqu'à ${commune.name}, à confirmer.`,
    };
  }
  const postcode = address.match(/\b(\d{2})\d{3}\b/);
  const byDept: Record<string, { km: number; minutes: number; label: string }> = {
    "29": { km: 30, minutes: 35, label: "le Finistère" },
    "56": { km: 70, minutes: 65, label: "le Morbihan" },
    "22": { km: 120, minutes: 100, label: "les Côtes-d'Armor" },
    "35": { km: 180, minutes: 130, label: "l'Ille-et-Vilaine" },
    "44": { km: 200, minutes: 145, label: "la Loire-Atlantique" },
  };
  const dept = postcode ? byDept[postcode[1]] : undefined;
  if (dept) {
    return {
      ok: true,
      origin: pricing.originLabel,
      destination: address,
      km: dept.km,
      minutes: dept.minutes,
      source: "fallback",
      approximate: true,
      note: `Ordre de grandeur pour ${dept.label}, à confirmer.`,
    };
  }
  const km = pricing.travel.unknownKm;
  const minutes = Math.round((km / pricing.travel.assumedKmh) * 60);
  return {
    ok: true,
    origin: pricing.originLabel,
    destination: address,
    km,
    minutes,
    source: "fallback",
    approximate: true,
    note: "Commune non reconnue : distance de repli, à confirmer avant le passage.",
  };
}

async function googleDistance(address: string): Promise<DistanceResult | null> {
  const key = mapsKey();
  if (!key) return null;
  const url = new URL("https://maps.googleapis.com/maps/api/distancematrix/json");
  url.searchParams.set("origins", pricing.originAddress);
  url.searchParams.set("destinations", address);
  url.searchParams.set("language", "fr");
  url.searchParams.set("units", "metric");
  url.searchParams.set("key", key);
  try {
    const response = await fetch(url);
    const data = (await response.json()) as {
      rows?: { elements?: { status?: string; distance?: { value?: number }; duration?: { value?: number } }[] }[];
    };
    const element = data.rows?.[0]?.elements?.[0];
    if (element?.status !== "OK" || !element.distance?.value || !element.duration?.value) return null;
    return {
      ok: true,
      origin: pricing.originLabel,
      destination: address,
      km: Math.max(1, Math.round(element.distance.value / 1000)),
      minutes: Math.max(1, Math.round(element.duration.value / 60)),
      source: "google",
      approximate: false,
      note: `Trajet estimé depuis ${pricing.originLabel}.`,
    };
  } catch {
    return null;
  }
}

export async function resolveDistance(address: string): Promise<DistanceResult> {
  const clean = address.trim().slice(0, 180);
  const live = await googleDistance(clean);
  return live ?? fallbackDistance(clean);
}

export async function resolveLocality(lat: number, lng: number): Promise<{ ok: true; label: string } | { ok: false; message: string }> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return { ok: false, message: "La position reçue n'est pas lisible." };
  }
  const key = mapsKey();
  if (!key) return { ok: false, message: "La commune se choisit dans le champ : la localisation automatique n'est pas disponible." };
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat},${lng}`);
  url.searchParams.set("language", "fr");
  url.searchParams.set("result_type", "locality|postal_code");
  url.searchParams.set("key", key);
  try {
    const response = await fetch(url);
    const data = (await response.json()) as {
      results?: { address_components?: { long_name?: string; types?: string[] }[] }[];
    };
    for (const result of data.results ?? []) {
      const parts = result.address_components ?? [];
      const locality = parts.find((part) => part.types?.includes("locality") || part.types?.includes("postal_town"));
      if (locality?.long_name) return { ok: true, label: locality.long_name };
    }
    return { ok: false, message: "Aucune commune n'a été reconnue à cette position." };
  } catch {
    return { ok: false, message: "La commune n'a pas pu être lue. Indiquez-la dans le champ." };
  }
}

export async function resolvePlaces(query: string): Promise<string[]> {
  const clean = query.trim().slice(0, 80);
  const local = suggestCommunes(clean);
  const key = mapsKey();
  if (!key || clean.length < 3) return local;
  const url = new URL("https://maps.googleapis.com/maps/api/place/autocomplete/json");
  url.searchParams.set("input", clean);
  url.searchParams.set("components", "country:fr");
  url.searchParams.set("language", "fr");
  url.searchParams.set("types", "geocode");
  url.searchParams.set("key", key);
  try {
    const response = await fetch(url);
    const data = (await response.json()) as { predictions?: { description?: string }[] };
    const remote = (data.predictions ?? [])
      .map((item) => item.description?.trim() ?? "")
      .filter(Boolean)
      .slice(0, 6);
    return remote.length > 0 ? remote : local;
  } catch {
    return local;
  }
}
