export type ClientRequestStatus =
  | "EN_ATTENTE_VERIFICATION"
  | "CONSULTEE_PAR_PRESTATAIRE"
  | "DEVIS_ENVOYE"
  | "DEVIS_SIGNE"
  | "EN_COURS_EXECUTION"
  | "TERMINE";

export const statusLabel: Record<ClientRequestStatus, string> = {
  EN_ATTENTE_VERIFICATION: "En attente de vérification par notre équipe",
  CONSULTEE_PAR_PRESTATAIRE: "Demande consultée par l'équipe — nous vous recontactons très bientôt",
  DEVIS_ENVOYE: "Devis envoyé",
  DEVIS_SIGNE: "Devis signé",
  EN_COURS_EXECUTION: "Prestation en cours",
  TERMINE: "Prestation terminée",
};

export function mapsUrl(label: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label)}`;
}

export function addressLabel(parts: { street: string; complement?: string; postalCode: string; city: string }): string {
  return [parts.street, parts.complement, `${parts.postalCode} ${parts.city}`].filter((part) => part && part.trim()).join(", ");
}
