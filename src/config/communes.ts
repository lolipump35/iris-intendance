/**
 * Distances routières approximatives depuis Concarneau, en kilomètres aller simple.
 * Repli utilisé quand la clé Google Maps n'est pas posée. À affiner librement.
 */
export const communesFromConcarneau: { name: string; km: number; minutes: number }[] = [
  { name: "Concarneau", km: 3, minutes: 10 },
  { name: "Trégunc", km: 8, minutes: 14 },
  { name: "La Forêt-Fouesnant", km: 11, minutes: 16 },
  { name: "Fouesnant", km: 14, minutes: 18 },
  { name: "Névez", km: 12, minutes: 18 },
  { name: "Pont-Aven", km: 15, minutes: 20 },
  { name: "Riec-sur-Bélon", km: 18, minutes: 24 },
  { name: "Melgven", km: 16, minutes: 20 },
  { name: "Rosporden", km: 18, minutes: 22 },
  { name: "Bannalec", km: 22, minutes: 26 },
  { name: "Clohars-Carnoët", km: 20, minutes: 24 },
  { name: "Moëlan-sur-Mer", km: 22, minutes: 28 },
  { name: "Quimperlé", km: 25, minutes: 30 },
  { name: "Bénodet", km: 18, minutes: 25 },
  { name: "Combrit", km: 26, minutes: 32 },
  { name: "Île-Tudy", km: 30, minutes: 36 },
  { name: "Sainte-Marine", km: 22, minutes: 28 },
  { name: "Quimper", km: 25, minutes: 30 },
  { name: "Ergué-Gabéric", km: 28, minutes: 32 },
  { name: "Saint-Évarzec", km: 20, minutes: 24 },
  { name: "Elliant", km: 24, minutes: 28 },
  { name: "Pluguffan", km: 30, minutes: 34 },
  { name: "Plomelin", km: 24, minutes: 30 },
  { name: "Pont-l'Abbé", km: 32, minutes: 38 },
  { name: "Loctudy", km: 36, minutes: 42 },
  { name: "Lesconil", km: 40, minutes: 46 },
  { name: "Penmarc'h", km: 45, minutes: 50 },
  { name: "Le Guilvinec", km: 42, minutes: 48 },
  { name: "Douarnenez", km: 50, minutes: 55 },
  { name: "Audierne", km: 58, minutes: 65 },
  { name: "Châteaulin", km: 55, minutes: 55 },
  { name: "Plogastel-Saint-Germain", km: 38, minutes: 40 },
  { name: "Guidel", km: 38, minutes: 40 },
  { name: "Lorient", km: 50, minutes: 50 },
  { name: "Hennebont", km: 55, minutes: 55 },
  { name: "Auray", km: 70, minutes: 65 },
  { name: "Carnac", km: 75, minutes: 70 },
  { name: "Quiberon", km: 85, minutes: 80 },
  { name: "Vannes", km: 90, minutes: 75 },
  { name: "Brest", km: 110, minutes: 95 },
  { name: "Rennes", km: 190, minutes: 140 },
  { name: "Nantes", km: 210, minutes: 150 },
];

export function foldPlace(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function matchCommune(address: string) {
  const folded = foldPlace(address);
  if (!folded) return null;
  const ranked = [...communesFromConcarneau].sort((a, b) => foldPlace(b.name).length - foldPlace(a.name).length);
  return ranked.find((commune) => folded.includes(foldPlace(commune.name))) ?? null;
}

export function suggestCommunes(query: string, limit = 6) {
  const folded = foldPlace(query);
  if (folded.length < 2) return [];
  return communesFromConcarneau
    .filter((commune) => foldPlace(commune.name).includes(folded))
    .slice(0, limit)
    .map((commune) => commune.name);
}
