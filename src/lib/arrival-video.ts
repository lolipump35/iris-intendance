/** Playback ID public Mux, ou chaîne vide si la vidéo n'est pas encore liée. */
export function cleanPlaybackId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^[A-Za-z0-9]+$/.test(trimmed) ? trimmed : null;
}

/** URL https ou chemin du site, ou chaîne vide. */
export function cleanPosterUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

export interface ArrivalVideoSettings {
  playbackId: string;
  poster: string;
}
