import { entities } from "../config/entities";
import { billingTerms, issuerBlanks } from "../config/legal";
import { toAllocatableLines } from "../lib/allocate-quote";
import { addressLabel, type ClientRequestStatus } from "../lib/dossier-status";
import { priceQuote, type QuoteInput } from "../lib/quote";
import { applyLedger, emptyYear, entityIds, proposeAllocation, snapshot } from "../lib/quota";
import type { AllocatableLine, AllocationPlan, EntityId, EntityYear, LedgerState, PaymentStatus } from "../types/quota";
import { authenticateAccount, registerAccount } from "./accounts";
import { devSeedEnabled } from "./dev-seed";

export interface PostalAddress {
  street: string;
  complement: string;
  postalCode: string;
  city: string;
  commune: string;
}

export interface ClientProfile {
  email: string;
  fullName: string;
  phone: string;
  address: PostalAddress;
}

export interface DossierInvoice {
  id: string;
  dossierId: string;
  entityId: EntityId;
  number: string;
  issuedOn: string;
  amountCents: number;
  sapCents: number;
  nonSapCents: number;
  status: PaymentStatus;
}

export interface DossierRecord {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address: PostalAddress;
  addressLabel: string;
  message: string;
  status: ClientRequestStatus;
  createdAt: string;
  openedAt: string | null;
  cadence: QuoteInput["cadence"];
  indicativeCents: number;
  lines: AllocatableLine[];
  allocation: AllocationPlan | null;
  invoices: DossierInvoice[];
  /** Session Checkout (`cs_`) ou PaymentIntent (`pi_`) en cours pour le règlement de la prestation. */
  stripePaymentId?: string;
  stripeAmountCents?: number;
  /** Date d'acceptation par entreprise. Le devis n'est signé que lorsque chacune a la sienne. */
  signatures?: Partial<Record<EntityId, string>>;
  /** Présent uniquement sur les dossiers du jeu de démonstration. */
  isDevSeed?: boolean;
}

export interface PilotageData {
  version: 3 | 4;
  profiles: ClientProfile[];
  dossiers: DossierRecord[];
  ledger: LedgerState;
}

type Io = { read: (path: string) => Promise<string>; write: (path: string, body: string) => Promise<void> };

let io: Io | null = null;
let memory: PilotageData | null = null;
let accountsReady = false;

export const demoAccounts = {
  admin: { email: "admin@iris-intendance.fr", name: "Iris Admin", password: "Iris-Admin-2026!" },
  client: { email: "music.theory35@gmail.com", name: "Camille Le Gall", password: "Iris-Client-2026!" },
} as const;

export function setPilotageIo(next: Io): void {
  io = next;
  memory = null;
  accountsReady = false;
}

function storeFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/data/pilotage.json`;
}

function passage(input: QuoteInput): { lines: AllocatableLine[]; indicativeCents: number } {
  const totals = priceQuote({ ...input, cadence: "ponctuel" });
  return { lines: toAllocatableLines(totals.lines), indicativeCents: totals.perPassage * 100 };
}

const quietGarden: Pick<QuoteInput, "windows" | "windowsHeight" | "terrasseM2" | "waste" | "wasteVolume" | "includeFixedFees"> = {
  windows: 0,
  windowsHeight: 0,
  terrasseM2: 0,
  waste: "sur-place",
  wasteVolume: "moyen",
  includeFixedFees: true,
};

function yearsOf(ledger: LedgerState): EntityYear[] {
  return entityIds.map((id) => ledger.years.find((year) => year.entityId === id && year.year === 2026) ?? emptyYear(id, 2026));
}

function book(ledger: LedgerState, invoice: DossierInvoice): LedgerState {
  const engage = applyLedger(ledger, {
    id: `${invoice.id}:engage`,
    invoiceId: invoice.id,
    entityId: invoice.entityId,
    year: 2026,
    kind: "engage",
    sapCents: invoice.sapCents,
    nonSapCents: invoice.nonSapCents,
  });
  if (!engage.ok) return ledger;
  if (invoice.status !== "PAYEE") return engage.state;
  const paid = applyLedger(engage.state, {
    id: `${invoice.id}:encaisse`,
    invoiceId: invoice.id,
    entityId: invoice.entityId,
    year: 2026,
    kind: "encaisse",
    sapCents: invoice.sapCents,
    nonSapCents: invoice.nonSapCents,
  });
  return paid.ok ? paid.state : engage.state;
}

function invoicesFor(
  dossierId: string,
  plan: AllocationPlan,
  issuedOn: string,
  paid: ReadonlySet<EntityId>,
  serial: { n: number },
): DossierInvoice[] {
  const invoices: DossierInvoice[] = [];
  for (const entityId of entityIds) {
    const lines = plan.lines.filter((line) => line.entityId === entityId && line.guard !== "BLOQUE");
    const amountCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
    if (amountCents <= 0) continue;
    const sapCents = lines.filter((line) => line.nature === "SAP").reduce((sum, line) => sum + line.amountCents, 0);
    serial.n += 1;
    invoices.push({
      id: `${dossierId}-${entityId}`,
      dossierId,
      entityId,
      number: `F2026-${String(serial.n).padStart(4, "0")}`,
      issuedOn,
      amountCents,
      sapCents,
      nonSapCents: amountCents - sapCents,
      status: paid.has(entityId) ? "PAYEE" : "EN_ATTENTE",
    });
  }
  return invoices;
}

function openingLedger(): LedgerState {
  let state: LedgerState = {
    years: [emptyYear("IRIS", 2026), emptyYear("GREENWAVE", 2026)],
    appliedIds: [],
  };
  const openings: { id: string; entityId: EntityId; sapCents: number; nonSapCents: number }[] = [
    { id: "ouverture-iris-2026", entityId: "IRIS", sapCents: 4_000_000, nonSapCents: 800_000 },
    { id: "ouverture-greenwave-2026", entityId: "GREENWAVE", sapCents: 2_500_000, nonSapCents: 200_000 },
  ];
  for (const row of openings) {
    const engage = applyLedger(state, { ...row, invoiceId: row.id, year: 2026, kind: "engage" });
    if (!engage.ok) continue;
    const paid = applyLedger(engage.state, { ...row, invoiceId: row.id, year: 2026, kind: "encaisse", id: `${row.id}:encaisse` });
    state = paid.ok ? paid.state : engage.state;
  }
  return state;
}

interface SeedSpec {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address: PostalAddress;
  message: string;
  status: ClientRequestStatus;
  createdAt: string;
  openedAt: string | null;
  cadence: QuoteInput["cadence"];
  input: QuoteInput;
  invoiceOn?: string;
  paid?: EntityId[];
}

export function buildDemoStore(): PilotageData {
  const camille: PostalAddress = {
    street: "12 chemin des Ajoncs",
    complement: "",
    postalCode: "29900",
    city: "Concarneau",
    commune: "Concarneau",
  };
  const specs: SeedSpec[] = [
    {
      id: "dos-solene-nouveau",
      email: "solene.bihan@example.com",
      fullName: "Solène Bihan",
      phone: "06 18 44 20 11",
      address: { street: "4 impasse du Men Du", complement: "Maison bleue", postalCode: "29120", city: "Pont-l'Abbé", commune: "Pont-l'Abbé" },
      message: "Terrasse et visite avant l'été. Personne sur place en juillet.",
      status: "EN_ATTENTE_VERIFICATION",
      createdAt: "2026-12-09T08:40:00.000Z",
      openedAt: null,
      cadence: "ponctuel",
      input: { ...quietGarden, cadence: "ponctuel", services: ["terrasses", "ouverture"], interieursM2: 0, terrasseM2: 55, km: 22, minutes: 28 },
    },
    {
      id: "dos-yann-signe",
      email: "yann.lemoal@example.com",
      fullName: "Yann Le Moal",
      phone: "06 44 21 90 17",
      address: { street: "3 venelle du Port", complement: "Portail à gauche", postalCode: "29750", city: "Loctudy", commune: "Loctudy" },
      message: "Devis signé. Intervention à planifier en semaine, accès par le portail.",
      status: "DEVIS_SIGNE",
      createdAt: "2026-12-01T09:30:00.000Z",
      openedAt: "2026-12-01T11:00:00.000Z",
      cadence: "ponctuel",
      input: {
        cadence: "ponctuel",
        services: ["jardins"],
        interieursM2: 0,
        windows: 0,
        windowsHeight: 0,
        terrasseM2: 0,
        lawnM2: 160,
        lawnState: "regulier",
        hedgeLengthM: 12,
        hedgeHeightM: 1.4,
        hedgeSides: 1,
        waste: "sur-place",
        wasteVolume: "moyen",
        km: 18,
        minutes: 22,
        includeFixedFees: true,
      },
    },
    {
      id: "dos-marc-sap",
      email: "marc.kerloch@example.com",
      fullName: "Marc Kerloch",
      phone: "02 98 50 12 40",
      address: { street: "8 rue des Filets", complement: "", postalCode: "29100", city: "Douarnenez", commune: "Douarnenez" },
      message: "Intérieurs et vitres, deux fois dans l'année.",
      status: "DEVIS_ENVOYE",
      createdAt: "2026-11-02T10:00:00.000Z",
      openedAt: "2026-11-02T14:12:00.000Z",
      cadence: "annuel",
      input: {
        cadence: "annuel",
        services: ["interieurs", "vitres"],
        interieursM2: 110,
        windows: 14,
        windowsHeight: 2,
        terrasseM2: 0,
        waste: "sur-place",
        wasteVolume: "moyen",
        km: 30,
        minutes: 35,
        includeFixedFees: true,
      },
    },
    {
      id: "dos-camille-attente",
      email: demoAccounts.client.email,
      fullName: demoAccounts.client.name,
      phone: "06 72 18 45 03",
      address: camille,
      message: "Ouverture de printemps à confirmer, je suis absente cette semaine.",
      status: "EN_ATTENTE_VERIFICATION",
      createdAt: "2026-12-08T16:20:00.000Z",
      openedAt: null,
      cadence: "ponctuel",
      input: { ...quietGarden, cadence: "ponctuel", services: ["ouverture"], interieursM2: 0, km: 6, minutes: 12 },
    },
    {
      id: "dos-camille-propose",
      email: demoAccounts.client.email,
      fullName: demoAccounts.client.name,
      phone: "06 72 18 45 03",
      address: camille,
      message: "Devis d'intérieurs envoyé, en attente de signature.",
      status: "DEVIS_ENVOYE",
      createdAt: "2026-11-20T09:00:00.000Z",
      openedAt: "2026-11-20T11:00:00.000Z",
      cadence: "ponctuel",
      input: { ...quietGarden, cadence: "ponctuel", services: ["interieurs"], interieursM2: 75, km: 6, minutes: 12 },
    },
    {
      id: "dos-camille-mixte",
      email: demoAccounts.client.email,
      fullName: demoAccounts.client.name,
      phone: "06 72 18 45 03",
      address: camille,
      message: "Résidence fermée d'octobre à avril.",
      status: "DEVIS_SIGNE",
      createdAt: "2026-03-12T09:00:00.000Z",
      openedAt: "2026-03-12T11:00:00.000Z",
      cadence: "ponctuel",
      input: {
        cadence: "ponctuel",
        services: ["interieurs", "terrasses"],
        interieursM2: 90,
        windows: 0,
        windowsHeight: 0,
        terrasseM2: 45,
        waste: "sur-place",
        wasteVolume: "moyen",
        km: 6,
        minutes: 12,
        includeFixedFees: true,
      },
      invoiceOn: "2026-03-18",
      paid: ["IRIS"],
    },
    {
      id: "dos-camille-juin",
      email: demoAccounts.client.email,
      fullName: demoAccounts.client.name,
      phone: "06 72 18 45 03",
      address: camille,
      message: "Tonte et taille de haie, déchets évacués.",
      status: "TERMINE",
      createdAt: "2026-06-03T09:00:00.000Z",
      openedAt: "2026-06-03T10:00:00.000Z",
      cadence: "ponctuel",
      input: {
        cadence: "ponctuel",
        services: ["jardins"],
        interieursM2: 0,
        windows: 0,
        windowsHeight: 0,
        terrasseM2: 0,
        lawnM2: 280,
        lawnState: "regulier",
        hedgeLengthM: 18,
        hedgeHeightM: 1.6,
        hedgeSides: 2,
        waste: "evacuation",
        wasteVolume: "moyen",
        km: 6,
        minutes: 12,
        includeFixedFees: true,
      },
      invoiceOn: "2026-06-20",
      paid: ["IRIS", "GREENWAVE"],
    },
    {
      id: "dos-nora-sept",
      email: "nora.poulmarc@example.com",
      fullName: "Nora Poulmarc'h",
      phone: "07 61 09 33 28",
      address: { street: "27 allée des Hortensias", complement: "Appartement 3", postalCode: "29300", city: "Quimperlé", commune: "Quimperlé" },
      message: "Vitres hautes et terrasse après l'hiver.",
      status: "TERMINE",
      createdAt: "2026-09-04T09:00:00.000Z",
      openedAt: "2026-09-04T15:00:00.000Z",
      cadence: "ponctuel",
      input: {
        cadence: "ponctuel",
        services: ["vitres", "terrasses"],
        interieursM2: 0,
        windows: 16,
        windowsHeight: 4,
        terrasseM2: 30,
        waste: "sur-place",
        wasteVolume: "moyen",
        km: 24,
        minutes: 30,
        includeFixedFees: true,
      },
      invoiceOn: "2026-09-15",
      paid: ["IRIS", "GREENWAVE"],
    },
  ];

  let ledger = openingLedger();
  const serial = { n: 100 };
  const dossiers: DossierRecord[] = [];
  for (const spec of specs) {
    const quoted = passage(spec.input);
    let allocation: AllocationPlan | null = null;
    let invoices: DossierInvoice[] = [];
    if (spec.status !== "EN_ATTENTE_VERIFICATION" && spec.status !== "CONSULTEE_PAR_PRESTATAIRE") {
      const plan = proposeAllocation({ lines: quoted.lines, years: yearsOf(ledger) });
      if (plan.ok && plan.canEmit) {
        allocation = plan;
        if (spec.invoiceOn) {
          invoices = invoicesFor(spec.id, plan, spec.invoiceOn, new Set(spec.paid ?? []), serial);
          for (const invoice of invoices) ledger = book(ledger, invoice);
        }
      }
    }
    const status: ClientRequestStatus =
      invoices.length > 0 && invoices.every((invoice) => invoice.status === "PAYEE")
        ? "TERMINE"
        : invoices.length > 0
          ? spec.status === "TERMINE"
            ? "EN_COURS_EXECUTION"
            : spec.status
          : spec.status;
    dossiers.push({
      id: spec.id,
      email: spec.email,
      fullName: spec.fullName,
      phone: spec.phone,
      address: spec.address,
      addressLabel: addressLabel(spec.address),
      message: spec.message,
      status,
      createdAt: spec.createdAt,
      openedAt: spec.openedAt,
      cadence: spec.cadence,
      indicativeCents: quoted.indicativeCents,
      lines: quoted.lines,
      allocation,
      invoices,
      signatures:
        status === "EN_ATTENTE_VERIFICATION" || status === "CONSULTEE_PAR_PRESTATAIRE" || status === "DEVIS_ENVOYE"
          ? {}
          : Object.fromEntries(quotedEntityIds({ allocation }).map((id) => [id, spec.openedAt ?? spec.createdAt])),
      isDevSeed: true,
    });
  }

  const profiles: ClientProfile[] = [];
  for (const dossier of dossiers) {
    if (profiles.some((profile) => profile.email === dossier.email)) continue;
    profiles.push({ email: dossier.email, fullName: dossier.fullName, phone: dossier.phone, address: dossier.address });
  }
  return { version: 4, profiles, dossiers, ledger };
}

function emptyStore(): PilotageData {
  return {
    version: 4,
    profiles: [],
    dossiers: [],
    ledger: { years: [emptyYear("IRIS", 2026), emptyYear("GREENWAVE", 2026)], appliedIds: [] },
  };
}

/** Retire les dossiers marqués `isDevSeed` et rejoue le grand livre sur les factures restantes. */
export function withoutDevSeed(data: PilotageData): PilotageData {
  const dossiers = data.dossiers.filter((dossier) => dossier.isDevSeed !== true);
  let ledger: LedgerState = { years: [emptyYear("IRIS", 2026), emptyYear("GREENWAVE", 2026)], appliedIds: [] };
  for (const dossier of dossiers) {
    for (const invoice of dossier.invoices) ledger = book(ledger, invoice);
  }
  const profiles = data.profiles.filter((profile) => dossiers.some((dossier) => dossier.email === profile.email));
  return { version: 4, profiles, dossiers, ledger };
}

async function persist(data: PilotageData): Promise<void> {
  memory = data;
  const path = storeFile();
  if (!path || !io) return;
  await io.write(path, `${JSON.stringify(data, null, 2)}\n`);
}

export async function ensureDemoAccounts(): Promise<void> {
  if (accountsReady) return;
  if (!devSeedEnabled()) {
    accountsReady = true;
    return;
  }
  for (const account of [demoAccounts.admin, demoAccounts.client]) {
    const existing = await authenticateAccount(account.email, account.password);
    if (existing.ok) continue;
    const created = await registerAccount(account.name, account.email, account.password);
    if (!created.ok && !created.message.includes("existe déjà")) return;
  }
  accountsReady = true;
}

export async function loadPilotage(): Promise<PilotageData> {
  if (memory) return memory;
  const path = storeFile();
  let parsed: PilotageData | null = null;
  if (path && io) {
    try {
      const raw = JSON.parse(await io.read(path)) as PilotageData;
      if (raw && Array.isArray(raw.dossiers) && raw.ledger) parsed = raw;
    } catch {
      parsed = null;
    }
  }
  const readable = parsed?.version === 3 || parsed?.version === 4;
  if (!devSeedEnabled()) {
    const clean = withoutDevSeed(readable && parsed ? parsed : emptyStore());
    await persist(clean);
    return clean;
  }
  if (parsed?.version === 4) {
    memory = parsed;
    return memory;
  }
  const seeded = buildDemoStore();
  await persist(seeded);
  return seeded;
}

export async function findClientProfile(email: string): Promise<ClientProfile | null> {
  const data = await readyPilotage();
  const key = email.trim().toLowerCase();
  return data.profiles.find((profile) => profile.email === key) ?? null;
}

export async function readyPilotage(): Promise<PilotageData> {
  const data = await loadPilotage();
  await ensureDemoAccounts();
  return data;
}

function replace(data: PilotageData, dossier: DossierRecord): PilotageData {
  return { ...data, dossiers: data.dossiers.map((item) => (item.id === dossier.id ? dossier : item)) };
}

export async function createDossier(entry: {
  email: string;
  fullName: string;
  phone: string;
  address: PostalAddress;
  message: string;
  cadence: QuoteInput["cadence"];
  input: QuoteInput;
}): Promise<DossierRecord> {
  const data = await readyPilotage();
  const quoted = passage(entry.input);
  const dossier: DossierRecord = {
    id: `dos-${Date.now().toString(36)}`,
    email: entry.email.trim().toLowerCase(),
    fullName: entry.fullName.trim(),
    phone: entry.phone.trim(),
    address: entry.address,
    addressLabel: addressLabel(entry.address),
    message: entry.message.trim(),
    status: "EN_ATTENTE_VERIFICATION",
    createdAt: new Date().toISOString(),
    openedAt: null,
    cadence: entry.cadence,
    indicativeCents: quoted.indicativeCents,
    lines: quoted.lines,
    allocation: null,
    invoices: [],
  };
  const profiles = data.profiles.filter((profile) => profile.email !== dossier.email);
  profiles.push({ email: dossier.email, fullName: dossier.fullName, phone: dossier.phone, address: dossier.address });
  await persist({ ...data, profiles, dossiers: [dossier, ...data.dossiers] });
  return dossier;
}

export async function openDossier(id: string): Promise<DossierRecord | null> {
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === id);
  if (!current) return null;
  if (current.openedAt && current.status !== "EN_ATTENTE_VERIFICATION") return current;
  const next: DossierRecord = {
    ...current,
    openedAt: current.openedAt ?? new Date().toISOString(),
    status: current.status === "EN_ATTENTE_VERIFICATION" ? "CONSULTEE_PAR_PRESTATAIRE" : current.status,
  };
  await persist(replace(data, next));
  return next;
}

export async function previewDossier(id: string): Promise<{ dossier: DossierRecord; allocation: AllocationPlan } | null> {
  const data = await readyPilotage();
  const dossier = data.dossiers.find((item) => item.id === id);
  if (!dossier) return null;
  const allocation = proposeAllocation({ lines: dossier.lines, years: yearsOf(data.ledger) });
  if (!allocation.ok) return null;
  return { dossier, allocation };
}

export async function emitDevis(id: string): Promise<DossierRecord | { error: string }> {
  const preview = await previewDossier(id);
  if (!preview) return { error: "Cette demande est introuvable, ou les lignes ne se répartissent pas." };
  if (!preview.allocation.canEmit) return { error: "Une ligne hors SAP dépasserait le plafond de 30 %. Le devis ne peut pas être émis ainsi." };
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === id);
  if (!current) return { error: "Cette demande est introuvable." };
  if (current.invoices.length > 0) return current;
  const next: DossierRecord = {
    ...current,
    allocation: preview.allocation,
    status: "DEVIS_ENVOYE",
    signatures: {},
    openedAt: current.openedAt ?? new Date().toISOString(),
  };
  await persist(replace(data, next));
  return next;
}

export function quotedEntityIds(dossier: Pick<DossierRecord, "allocation">): EntityId[] {
  const lines = dossier.allocation?.lines ?? [];
  return entityIds.filter((id) => lines.some((line) => line.entityId === id && line.guard !== "BLOQUE" && line.amountCents > 0));
}

/** `entityId` null accepte toutes les entreprises du devis. Le statut signé n'arrive qu'une fois chacune couverte. */
export function applyEntitySignature(dossier: DossierRecord, entityId: EntityId | null, at: string): DossierRecord | null {
  if (dossier.status !== "DEVIS_ENVOYE" || !dossier.allocation?.canEmit) return null;
  const expected = quotedEntityIds(dossier);
  if (expected.length === 0) return null;
  if (entityId && !expected.includes(entityId)) return null;
  const signatures = { ...(dossier.signatures ?? {}) };
  for (const id of entityId ? [entityId] : expected) signatures[id] = signatures[id] ?? at;
  const complete = expected.every((id) => Boolean(signatures[id]));
  return { ...dossier, signatures, status: complete ? "DEVIS_SIGNE" : "DEVIS_ENVOYE" };
}

export async function signDevis(id: string, entityId: EntityId | null = null): Promise<DossierRecord | null> {
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === id);
  if (!current) return null;
  const next = applyEntitySignature(current, entityId, new Date().toISOString());
  if (!next) return null;
  await persist(replace(data, next));
  return next;
}

export async function invoiceDossier(id: string): Promise<DossierRecord | { error: string }> {
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === id);
  if (!current) return { error: "Cette demande est introuvable." };
  if (current.invoices.length > 0) return current;
  if (current.status !== "DEVIS_SIGNE" || !current.allocation?.ok || !current.allocation.canEmit) {
    return { error: "Le devis doit être signé, avec une répartition qui tient sous les 30 %." };
  }
  const issuedOn = new Date().toISOString().slice(0, 10);
  const serial = { n: data.dossiers.reduce((max, dossier) => Math.max(max, ...dossier.invoices.map((invoice) => Number(invoice.number.slice(6)) || 0)), 100) };
  const invoices = invoicesFor(current.id, current.allocation, issuedOn, new Set(), serial);
  if (invoices.length === 0) return { error: "Aucune facture à émettre." };
  let ledger = data.ledger;
  for (const invoice of invoices) ledger = book(ledger, invoice);
  const next: DossierRecord = { ...current, invoices, status: "EN_COURS_EXECUTION" };
  await persist({ ...replace(data, next), ledger });
  return next;
}

export async function attachStripePayment(id: string, stripePaymentId: string, stripeAmountCents: number): Promise<DossierRecord | null> {
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === id);
  if (!current) return null;
  const next: DossierRecord = { ...current, stripePaymentId, stripeAmountCents };
  await persist(replace(data, next));
  return next;
}

export async function findByStripePayment(stripePaymentId: string): Promise<DossierRecord | null> {
  const data = await readyPilotage();
  return data.dossiers.find((dossier) => dossier.stripePaymentId === stripePaymentId) ?? null;
}

/** Encaissement de toutes les factures encore dues d'une prestation. */
export async function settleDossier(id: string): Promise<{ ok: true } | { error: string }> {
  const data = await readyPilotage();
  const dossier = data.dossiers.find((item) => item.id === id);
  if (!dossier) return { error: "Dossier introuvable." };
  for (const invoice of dossier.invoices) {
    if (invoice.status === "PAYEE" || invoice.amountCents <= 0) continue;
    const paid = await payInvoice(invoice.id);
    if ("error" in paid) return paid;
  }
  return { ok: true };
}

export async function payInvoice(id: string): Promise<DossierInvoice | { error: string }> {
  const data = await readyPilotage();
  const dossier = data.dossiers.find((item) => item.invoices.some((invoice) => invoice.id === id));
  const invoice = dossier?.invoices.find((item) => item.id === id);
  if (!dossier || !invoice) return { error: "Facture introuvable." };
  if (invoice.status === "PAYEE") return invoice;
  const paid = applyLedger(data.ledger, {
    id: `${invoice.id}:encaisse`,
    invoiceId: invoice.id,
    entityId: invoice.entityId,
    year: Number(invoice.issuedOn.slice(0, 4)),
    kind: "encaisse",
    sapCents: invoice.sapCents,
    nonSapCents: invoice.nonSapCents,
  });
  if (!paid.ok) return { error: "L'encaissement n'a pas pu être enregistré." };
  const invoices = dossier.invoices.map((item) => (item.id === id ? { ...item, status: "PAYEE" as const } : item));
  const complete = invoices.every((item) => item.status === "PAYEE");
  const next: DossierRecord = { ...dossier, invoices, status: complete ? "TERMINE" : "EN_COURS_EXECUTION" };
  await persist({ ...replace(data, next), ledger: paid.state });
  return invoices.find((item) => item.id === id)!;
}

/** DEV: identifiant du dossier unique du parcours client de test. */
export const DEV_PARCOURS_ID = "dos-dev-parcours";

function parcoursInput(): QuoteInput {
  return {
    cadence: "ponctuel",
    services: ["interieurs", "terrasses"],
    interieursM2: 80,
    windows: 0,
    windowsHeight: 0,
    terrasseM2: 40,
    waste: "evacuation",
    wasteVolume: "moyen",
    km: 6,
    minutes: 12,
    includeFixedFees: true,
  };
}

function subtractEncaisse(state: LedgerState, invoice: DossierInvoice): LedgerState {
  const mark = `${invoice.id}:dev-retrait`;
  if (state.appliedIds.includes(mark)) return state;
  const year = Number(invoice.issuedOn.slice(0, 4));
  const index = state.years.findIndex((item) => item.entityId === invoice.entityId && item.year === year);
  if (index < 0) return state;
  const current = state.years[index]!;
  const years = state.years.slice();
  years[index] = {
    ...current,
    caSapEncaisseCents: Math.max(0, current.caSapEncaisseCents - invoice.sapCents),
    caNonSapEncaisseCents: Math.max(0, current.caNonSapEncaisseCents - invoice.nonSapCents),
  };
  return { years, appliedIds: [...state.appliedIds, mark] };
}

function unwindInvoices(state: LedgerState, invoices: DossierInvoice[]): LedgerState {
  let ledger = state;
  for (const invoice of invoices) {
    if (invoice.amountCents <= 0) continue;
    if (invoice.status === "PAYEE") {
      ledger = subtractEncaisse(ledger, invoice);
      continue;
    }
    const undone = applyLedger(ledger, {
      id: `${invoice.id}:dev-extourne`,
      invoiceId: invoice.id,
      entityId: invoice.entityId,
      year: Number(invoice.issuedOn.slice(0, 4)),
      kind: "extourne",
      sapCents: invoice.sapCents,
      nonSapCents: invoice.nonSapCents,
    });
    if (undone.ok) ledger = undone.state;
  }
  return ledger;
}

function releaseParcoursMarks(state: LedgerState): LedgerState {
  const prefix = `${DEV_PARCOURS_ID}-`;
  return { ...state, appliedIds: state.appliedIds.filter((id) => !id.startsWith(prefix)) };
}

/** DEV: remet le parcours de test sur une seule demande en attente de confirmation. */
export async function resetDevParcours(): Promise<DossierRecord | { error: string }> {
  if (!devSeedEnabled()) return { error: "Indisponible hors développement." };
  const data = await readyPilotage();
  const email = demoAccounts.client.email;
  const existing = data.dossiers.find((dossier) => dossier.id === DEV_PARCOURS_ID);
  const sample = data.dossiers.find((dossier) => dossier.email === email);
  const address = sample?.address ?? {
    street: "12 chemin des Ajoncs",
    complement: "",
    postalCode: "29900",
    city: "Concarneau",
    commune: "Concarneau",
  };
  const quoted = passage(parcoursInput());
  const dossier: DossierRecord = {
    id: DEV_PARCOURS_ID,
    email,
    fullName: sample?.fullName ?? demoAccounts.client.name,
    phone: sample?.phone ?? "06 72 18 45 03",
    address,
    addressLabel: addressLabel(address),
    message: "Parcours de test. La demande attend la confirmation du prestataire.",
    status: "EN_ATTENTE_VERIFICATION",
    createdAt: new Date().toISOString(),
    openedAt: null,
    cadence: "ponctuel",
    indicativeCents: quoted.indicativeCents,
    lines: quoted.lines,
    allocation: null,
    invoices: [],
    signatures: {},
    isDevSeed: true,
  };
  const dossiers = [dossier, ...data.dossiers.filter((item) => item.id !== DEV_PARCOURS_ID)];
  const unwound = existing ? unwindInvoices(data.ledger, existing.invoices) : data.ledger;
  await persist({ ...data, dossiers, ledger: releaseParcoursMarks(unwound) });
  return dossier;
}

/** DEV: une seule étape du parcours admin, de la demande jusqu'au règlement. */
export async function stepDevParcours(): Promise<{ dossier: DossierRecord; invoiced: boolean } | { error: string }> {
  if (!devSeedEnabled()) return { error: "Indisponible hors développement." };
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === DEV_PARCOURS_ID);
  if (!current) {
    const created = await resetDevParcours();
    if ("error" in created) return created;
    return { dossier: created, invoiced: false };
  }
  if (current.status === "EN_ATTENTE_VERIFICATION" || current.status === "CONSULTEE_PAR_PRESTATAIRE") {
    await openDossier(current.id);
    const emitted = await emitDevis(current.id);
    if ("error" in emitted) return emitted;
    return { dossier: emitted, invoiced: false };
  }
  if (current.status === "DEVIS_ENVOYE") {
    const signed = await signDevis(current.id, null);
    if (!signed) return { error: "La signature n'a pas pu être enregistrée." };
    return { dossier: signed, invoiced: false };
  }
  if (current.status === "DEVIS_SIGNE") {
    const billed = await invoiceDossier(current.id);
    if ("error" in billed) return billed;
    return { dossier: billed, invoiced: true };
  }
  if (current.status === "EN_COURS_EXECUTION") {
    const nextInvoice = current.invoices.find((invoice) => invoice.status !== "PAYEE" && invoice.amountCents > 0);
    if (!nextInvoice) return { error: "Aucune facture à régler." };
    const paid = await payInvoice(nextInvoice.id);
    if ("error" in paid) return paid;
    const refreshed = await readyPilotage();
    const dossier = refreshed.dossiers.find((item) => item.id === DEV_PARCOURS_ID);
    if (!dossier) return { error: "Demande introuvable." };
    return { dossier, invoiced: false };
  }
  return { error: "Ce parcours est terminé. Réinitialisez la demande pour recommencer." };
}

/** DEV: dossiers montrés dans l'admin. Un seul parcours de test, le reste du jeu reste en réserve. */
export function adminDossiers(data: PilotageData): DossierRecord[] {
  if (!devSeedEnabled()) return data.dossiers;
  return data.dossiers.filter((dossier) => dossier.id === DEV_PARCOURS_ID);
}

/** DEV: fait avancer le parcours côté prestataire, sans changer de compte. */
export async function advanceDevParcours(): Promise<DossierRecord | { error: string }> {
  if (!devSeedEnabled()) return { error: "Indisponible hors développement." };
  const data = await readyPilotage();
  const current = data.dossiers.find((dossier) => dossier.id === DEV_PARCOURS_ID);
  if (!current) return { error: "Réinitialisez d'abord la demande de test." };
  if (current.status === "EN_ATTENTE_VERIFICATION" || current.status === "CONSULTEE_PAR_PRESTATAIRE") {
    const emitted = await emitDevis(current.id);
    if ("error" in emitted) return emitted;
    return emitted;
  }
  if (current.status === "DEVIS_ENVOYE") {
    return { error: "Chaque devis attend sa signature. Le prestataire reprend ensuite la facturation." };
  }
  if (current.status === "DEVIS_SIGNE") return invoiceDossier(current.id);
  if (current.status === "EN_COURS_EXECUTION") return { error: "Les factures sont émises. Le règlement se fait avec Payer." };
  return { error: "Ce parcours est terminé. Réinitialisez la demande pour recommencer." };
}

export function publicEntities() {
  return entityIds.map((id) => {
    const entity = entities[id];
    return {
      id,
      legalName: entity.legalName,
      tradeName: entity.tradeName,
      siret: entity.siret,
      invoiceMentions: entity.invoiceMentions,
      rcPro: entity.rcPro,
      sapAgreement: entity.sapAgreement,
      issuer: issuerBlanks[id],
      terms: billingTerms,
    };
  });
}

export function gaugesOf(data: PilotageData) {
  return yearsOf(data.ledger).map((year) => {
    const view = snapshot(year, "pilotage");
    const officiel = snapshot(year, "officiel");
    return {
      ...publicEntities().find((entity) => entity.id === year.entityId),
      pilotage: view,
      officiel,
      alert: view.overLimit ? "DEPASSEMENT" : (view.ratioNonSap ?? 0) >= 0.25 ? "APPROCHE" : "OK",
    };
  });
}

export async function findInvoice(id: string): Promise<{ dossier: DossierRecord; invoice: DossierInvoice } | null> {
  const data = await readyPilotage();
  for (const dossier of data.dossiers) {
    const invoice = dossier.invoices.find((item) => item.id === id);
    if (invoice) return { dossier, invoice };
  }
  return null;
}
