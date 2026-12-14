import type { EntityId } from "../types/quota";

/**
 * Coordonnées et références encore absentes.
 * Remplacer chaque valeur `[À COMPLÉTER : …]` avant d'émettre une facture réelle.
 * Les SIRET de démonstration restent dans `src/config/entities.ts`.
 */
export interface IssuerBlanks {
  seatAddress: string;
  email: string;
  phone: string;
  iban: string;
  bic: string;
  /** Numéro de déclaration ou d'agrément SAP, distinct du SIRET. */
  sapDeclaration: string;
  rcProNumber: string;
}

export const issuerBlanks: Record<EntityId, IssuerBlanks> = {
  IRIS: {
    seatAddress: "[À COMPLÉTER : adresse du siège Iris]",
    email: "[À COMPLÉTER : e-mail Iris]",
    phone: "[À COMPLÉTER : téléphone Iris]",
    iban: "[À COMPLÉTER : IBAN Iris]",
    bic: "[À COMPLÉTER : BIC Iris]",
    sapDeclaration: "[À COMPLÉTER : N° déclaration SAP Iris]",
    rcProNumber: "[À COMPLÉTER : N° RC Pro Iris]",
  },
  GREENWAVE: {
    seatAddress: "[À COMPLÉTER : adresse du siège Greenwave]",
    email: "[À COMPLÉTER : e-mail Greenwave]",
    phone: "[À COMPLÉTER : téléphone Greenwave]",
    iban: "[À COMPLÉTER : IBAN Greenwave]",
    bic: "[À COMPLÉTER : BIC Greenwave]",
    sapDeclaration: "[À COMPLÉTER : N° déclaration SAP Greenwave]",
    rcProNumber: "[À COMPLÉTER : N° RC Pro Greenwave]",
  },
};

export const billingTerms = {
  quoteValidityDays: 30,
  /** Utilisée tant qu'aucune date d'exécution n'est enregistrée sur le dossier. */
  serviceDate: "[À COMPLÉTER : date d'exécution]",
  vatMention: "TVA non applicable, art. 293 B du CGI.",
  sapCredit:
    "Les prestations SAP sont des services à la personne ouvrant droit au crédit d'impôt de l'art. 199 sexdecies du CGI, dans les conditions légales. Les prestations Hors-SAP n'ouvrent pas ce crédit et sont hors agrément.",
  quoteSplit:
    "Le montant global indiqué est réparti sur deux prestataires distincts, Iris et Greenwave, et donnera lieu à deux factures correspondantes.",
  quoteAcceptance:
    "Le devis est accepté par la signature du client. Passé le délai de validité, l'entreprise doit le confirmer avant toute intervention.",
  latePenalty:
    "En cas de retard de paiement : pénalités au taux légal et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L. 441-10 et D. 441-5 du code de commerce).",
} as const;
