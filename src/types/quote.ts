import type { CareCadence } from "./service";

export type PropertyType = "appartement" | "maison" | "autre";

export type QuoteStatus = "recu" | "en_etude" | "envoye" | "accepte" | "refuse";

/** Demande de devis. Le montant définitif n'existe qu'après étude du logement. */
export interface QuoteRequest {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  locality: string;
  propertyType: PropertyType;
  services: string[];
  cadence: CareCadence;
  message?: string;
  createdAt: string;
  status: QuoteStatus;
}

/** Saisie future du calculateur. Le résultat reste une fourchette. */
export interface EstimateInput {
  propertyType: Exclude<PropertyType, "autre">;
  surfaceM2?: number;
  services: string[];
  cadence: CareCadence;
}

export interface EstimateResult {
  indicative: true;
  contractual: false;
  currency: "EUR";
  lowCents: number;
  highCents: number;
  assumptions: string[];
}
