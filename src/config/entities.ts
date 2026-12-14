import type { EntityId, EntityProfile } from "../types/quota";

/**
 * Identités affichées sur les devis et factures.
 * Les numéros ci-dessous sont fictifs, pour la démonstration, en attendant les vrais SIRET,
 * agréments SAP et polices RC Pro.
 */
export const entities: Record<EntityId, EntityProfile> = {
  IRIS: {
    id: "IRIS",
    legalName: "Iris",
    tradeName: "Iris Intendance",
    siret: "84930100100019",
    sapAgreement: "SAP-DEMO-IRIS",
    rcPro: { insurer: "RC Pro démonstration", policyNumber: "IRIS-DEMO-001" },
    invoiceMentions:
      "TVA non applicable, art. 293 B du CGI. La part SAP relève des services à la personne. La part hors SAP est hors agrément et n'ouvre pas le crédit d'impôt.",
  },
  GREENWAVE: {
    id: "GREENWAVE",
    legalName: "Greenwave",
    tradeName: "Greenwave",
    siret: "84930100200014",
    sapAgreement: "SAP-DEMO-GW",
    rcPro: { insurer: "RC Pro démonstration", policyNumber: "GW-DEMO-001" },
    invoiceMentions:
      "TVA non applicable, art. 293 B du CGI. La part SAP relève des services à la personne. La part hors SAP est hors agrément et n'ouvre pas le crédit d'impôt.",
  },
};

export function entityLegalReady(id: EntityId): boolean {
  const entity = entities[id];
  return Boolean(
    entity.siret.trim() &&
      entity.sapAgreement.trim() &&
      entity.rcPro.insurer.trim() &&
      entity.rcPro.policyNumber.trim() &&
      entity.invoiceMentions.trim(),
  );
}
