/** Iris et Greenwave, micro-entreprises distinctes. */
export type EntityId = "IRIS" | "GREENWAVE";

export type FiscalNature = "SAP" | "NON_SAP";

/** Déduit des prestations du passage, hors ventilation des frais. */
export type Scenario = "MIXTE" | "FULL_SAP" | "FULL_NON_SAP";

/**
 * OK : sous le seuil d'alerte.
 * APPROCHE : entre 25 % et 30 % de CA hors SAP, affectation encore possible.
 * BLOQUE : au-delà de 30 %, ou première ligne hors SAP sans CA.
 */
export type GuardLevel = "OK" | "APPROCHE" | "BLOQUE";

/** Officiel = encaissements. Pilotage = encaissé + facturé non encaissé. */
export type LedgerLayer = "officiel" | "pilotage";

export type LedgerKind = "engage" | "encaisse" | "extourne";

export type PaymentStatus = "EN_ATTENTE" | "PAYEE";

/** Complet seulement quand chaque facture émise (montant > 0) est payée. */
export type DossierSettlement = "AUCUN" | "PARTIEL" | "COMPLET";

export type DossierPhase =
  | "estimation"
  | "en_etude"
  | "devis"
  | "signe"
  | "facture"
  | "clos"
  | "refuse";

export interface EntityProfile {
  id: EntityId;
  legalName: string;
  tradeName: string;
  siret: string;
  sapAgreement: string;
  rcPro: { insurer: string; policyNumber: string };
  invoiceMentions: string;
}

/** Compteurs d'une entité sur une année civile. Montants en centimes. */
export interface EntityYear {
  entityId: EntityId;
  year: number;
  caSapEncaisseCents: number;
  caNonSapEncaisseCents: number;
  caSapEngageCents: number;
  caNonSapEngageCents: number;
}

export interface RatioView {
  caSapCents: number;
  caNonSapCents: number;
  caTotalCents: number;
  /** Null tant que le CA de la couche est nul. */
  ratioSap: number | null;
  ratioNonSap: number | null;
  /** Centimes hors SAP encore absorbables sans passer au-dessus de 30 %. */
  headroomNonSapCents: number;
  /** Vrai uniquement au-delà de 30 %, pas à 30 % pile. */
  overLimit: boolean;
}

export interface Snapshot extends RatioView {
  entityId: EntityId;
  year: number;
  layer: LedgerLayer;
}

export interface AllocatableLine {
  id: string;
  label: string;
  /** Mesure ou quantité affichée sur le devis et la facture. */
  detail?: string;
  amountCents: number;
  nature: FiscalNature;
  role: "prestation" | "dechets" | "frais";
  /** Famille catalogue (interieurs, vitres, …). Absente pour les frais et les déchets. */
  family?: string;
  /** La famille compte dans la part SAP du prorata de frais. */
  familySap?: boolean;
}

export interface EntityOption {
  entityId: EntityId;
  guard: GuardLevel;
  before: RatioView;
  after: RatioView;
}

export interface PlannedLine {
  id: string;
  label: string;
  detail?: string;
  amountCents: number;
  nature: FiscalNature;
  role: AllocatableLine["role"];
  entityId: EntityId | null;
  guard: GuardLevel;
  /** Contrefactuel des deux entités au moment du choix. Une seule entrée pour un frais déjà rattaché. */
  options: EntityOption[];
}

export interface AllocationPlan {
  ok: true;
  scenario: Scenario;
  lines: PlannedLine[];
  before: Snapshot[];
  after: Snapshot[];
  /** Faux si une prestation ou un frais hors SAP n'a pas d'entité légale. */
  canEmit: boolean;
}

export type AllocationFailure = {
  ok: false;
  code: "MONTANT_INVALIDE" | "LIGNE_DUPLIQUEE" | "ENTITES_REQUISES" | "COMPTEURS_INVALIDES";
};

export type AllocationResult = AllocationPlan | AllocationFailure;

export interface LedgerEntry {
  /** Clé d'idempotence. Convention : `${invoiceId}:${kind}`. */
  id: string;
  invoiceId: string;
  entityId: EntityId;
  year: number;
  kind: LedgerKind;
  sapCents: number;
  nonSapCents: number;
}

export interface LedgerState {
  years: EntityYear[];
  appliedIds: string[];
}

export type ApplyLedgerResult =
  | { ok: true; applied: boolean; state: LedgerState }
  | { ok: false; code: "MONTANT_INVALIDE" | "ANNEE_INCONNUE" | "ENGAGE_INSUFFISANT"; state: LedgerState };

export interface PayableInvoice {
  status: PaymentStatus;
  amountCents: number;
}
