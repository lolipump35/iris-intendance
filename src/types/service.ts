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

/** Un temps du passage, affiché autrement qu'en liste brute. */
export interface PassageMoment {
  title: string;
  text: string;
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
  moments: PassageMoment[];
  /** true : le crédit d'impôt de 50 % peut s'appliquer, sous conditions. */
  sapEligible: boolean;
  visual: ServiceVisual;
  criterionLabel: string;
  bands: SurfaceBand[];
  sections: ServiceSection[];
  price: PriceHint;
}

export type CareCadence = "ponctuel" | "annuel";

export interface CarePlan {
  id: CareCadence;
  title: string;
  horizon: string;
  summary: string;
  points: string[];
  priceNote: string;
}
