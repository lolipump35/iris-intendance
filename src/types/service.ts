export interface PriceHint {
  label: string;
  range: string;
  unit: string;
  note: string;
}

export interface ServiceFamily {
  id: string;
  title: string;
  summary: string;
  includes: string[];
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
