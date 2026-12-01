export interface PriceHint {
  label: string;
  range: string;
  unit: string;
  note: string;
}

/** Tranche de surface, toujours affichée en texte. `low` et `high` servent au balisage. */
export interface SurfaceBand {
  id: string;
  label: string;
  range: string;
  low: number;
  high: number;
}

export interface ServiceSection {
  heading: string;
  paragraphs: string[];
}

/** Photo de la prestation. Laisser `src` vide tant que le fichier n'est pas dans `public/`. */
export interface ServiceVisual {
  src: string;
  alt: string;
}

export interface ServiceFamily {
  id: string;
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  lead: string;
  includes: string[];
  visual: ServiceVisual;
  criterionLabel: string;
  bands: SurfaceBand[];
  sections: ServiceSection[];
  price: PriceHint;
}

export type CareCadence = "ponctuel" | "annuel" | "bisannuel";

export interface CarePlan {
  id: CareCadence;
  title: string;
  horizon: string;
  summary: string;
  points: string[];
  priceNote: string;
}
