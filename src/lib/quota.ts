import type {
  AllocatableLine,
  AllocationResult,
  ApplyLedgerResult,
  DossierSettlement,
  EntityId,
  EntityOption,
  EntityYear,
  FiscalNature,
  GuardLevel,
  LedgerEntry,
  LedgerLayer,
  LedgerState,
  PayableInvoice,
  PlannedLine,
  RatioView,
  Scenario,
  Snapshot,
} from "../types/quota";

/** Alerte à 25 % (1/4). Blocage strict au-delà de 30 % (3/10). 30 % pile reste autorisé. */
export const QUOTA = {
  warnNonSap: 0.25,
  limitNonSap: 0.3,
} as const;

const WARN_NUM = 1;
const WARN_DEN = 4;
const LIMIT_NUM = 3;
const LIMIT_DEN = 10;
const HEADROOM_DEN = LIMIT_DEN - LIMIT_NUM;

export const entityIds: readonly EntityId[] = ["IRIS", "GREENWAVE"];

const rank: Record<EntityId, number> = { IRIS: 0, GREENWAVE: 1 };

export function emptyYear(entityId: EntityId, year: number): EntityYear {
  return {
    entityId,
    year,
    caSapEncaisseCents: 0,
    caNonSapEncaisseCents: 0,
    caSapEngageCents: 0,
    caNonSapEngageCents: 0,
  };
}

export function layerAmounts(year: EntityYear, layer: LedgerLayer): { sap: number; nonSap: number } {
  if (layer === "officiel") {
    return { sap: year.caSapEncaisseCents, nonSap: year.caNonSapEncaisseCents };
  }
  return {
    sap: year.caSapEncaisseCents + year.caSapEngageCents,
    nonSap: year.caNonSapEncaisseCents + year.caNonSapEngageCents,
  };
}

/** Marge hors SAP : max x tel que (non + x) / (total + x) <= 3/10. */
export function headroomNonSapCents(caNonSapCents: number, caTotalCents: number): number {
  if (caTotalCents <= 0) return 0;
  const numerator = LIMIT_NUM * caTotalCents - LIMIT_DEN * caNonSapCents;
  if (numerator <= 0) return 0;
  return Math.floor(numerator / HEADROOM_DEN);
}

export function ratioExceedsLimit(caNonSapCents: number, caTotalCents: number): boolean {
  if (caTotalCents <= 0) return false;
  return LIMIT_DEN * caNonSapCents > LIMIT_NUM * caTotalCents;
}

function ratioAtOrAboveWarn(caNonSapCents: number, caTotalCents: number): boolean {
  if (caTotalCents <= 0) return false;
  return WARN_DEN * caNonSapCents >= WARN_NUM * caTotalCents;
}

function ratioOf(part: number, total: number): number | null {
  if (total <= 0) return null;
  return part / total;
}

export function viewOf(caSapCents: number, caNonSapCents: number): RatioView {
  const caTotalCents = caSapCents + caNonSapCents;
  return {
    caSapCents,
    caNonSapCents,
    caTotalCents,
    ratioSap: ratioOf(caSapCents, caTotalCents),
    ratioNonSap: ratioOf(caNonSapCents, caTotalCents),
    headroomNonSapCents: headroomNonSapCents(caNonSapCents, caTotalCents),
    overLimit: ratioExceedsLimit(caNonSapCents, caTotalCents),
  };
}

export function snapshot(year: EntityYear, layer: LedgerLayer = "pilotage"): Snapshot {
  const amounts = layerAmounts(year, layer);
  return { entityId: year.entityId, year: year.year, layer, ...viewOf(amounts.sap, amounts.nonSap) };
}

export function guardFor(before: RatioView, amountCents: number, nature: FiscalNature): GuardLevel {
  if (nature === "SAP" || amountCents === 0) return "OK";
  const afterNon = before.caNonSapCents + amountCents;
  const afterTotal = before.caTotalCents + amountCents;
  if (before.caTotalCents === 0 || before.overLimit || ratioExceedsLimit(afterNon, afterTotal)) return "BLOQUE";
  if (ratioAtOrAboveWarn(afterNon, afterTotal)) return "APPROCHE";
  return "OK";
}

function withAddition(before: RatioView, amountCents: number, nature: FiscalNature): RatioView {
  if (nature === "SAP") return viewOf(before.caSapCents + amountCents, before.caNonSapCents);
  return viewOf(before.caSapCents, before.caNonSapCents + amountCents);
}

export function projectOn(year: EntityYear, amountCents: number, nature: FiscalNature, layer: LedgerLayer = "pilotage"): EntityOption {
  const before = viewOf(layerAmounts(year, layer).sap, layerAmounts(year, layer).nonSap);
  return {
    entityId: year.entityId,
    guard: guardFor(before, amountCents, nature),
    before,
    after: withAddition(before, amountCents, nature),
  };
}

/** Comparaison exacte de nonA/totA et nonB/totB. Négatif si A est plus bas. Un hors SAP nul vaut 0, même sans CA. */
function compareRatios(nonA: number, totA: number, nonB: number, totB: number): number {
  if (nonA <= 0 && nonB <= 0) return 0;
  if (totA <= 0 || nonA <= 0) return -1;
  if (totB <= 0 || nonB <= 0) return 1;
  const left = nonA * totB;
  const right = nonB * totA;
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function sortNonSap(options: EntityOption[]): EntityOption[] {
  return options.slice().sort((a, b) => {
    const byCurrent = compareRatios(a.before.caNonSapCents, a.before.caTotalCents, b.before.caNonSapCents, b.before.caTotalCents);
    if (byCurrent !== 0) return byCurrent;
    if (a.before.headroomNonSapCents !== b.before.headroomNonSapCents) {
      return b.before.headroomNonSapCents - a.before.headroomNonSapCents;
    }
    const byAfter = compareRatios(a.after.caNonSapCents, a.after.caTotalCents, b.after.caNonSapCents, b.after.caTotalCents);
    if (byAfter !== 0) return byAfter;
    return rank[a.entityId] - rank[b.entityId];
  });
}

function sortSap(options: EntityOption[]): EntityOption[] {
  return options.slice().sort((a, b) => {
    const byCurrent = compareRatios(a.before.caNonSapCents, a.before.caTotalCents, b.before.caNonSapCents, b.before.caTotalCents);
    if (byCurrent !== 0) return -byCurrent;
    if (a.before.caSapCents !== b.before.caSapCents) return a.before.caSapCents - b.before.caSapCents;
    if (a.before.caTotalCents !== b.before.caTotalCents) return a.before.caTotalCents - b.before.caTotalCents;
    return rank[a.entityId] - rank[b.entityId];
  });
}

function classify(lines: AllocatableLine[]): Scenario {
  const billable = lines.filter((line) => line.role !== "frais" && line.amountCents > 0);
  const hasSap = billable.some((line) => line.nature === "SAP");
  const hasNon = billable.some((line) => line.nature === "NON_SAP");
  if (hasSap && hasNon) return "MIXTE";
  if (hasNon) return "FULL_NON_SAP";
  return "FULL_SAP";
}

function centsValid(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function yearValid(year: EntityYear): boolean {
  return (
    Number.isInteger(year.year) &&
    centsValid(year.caSapEncaisseCents) &&
    centsValid(year.caNonSapEncaisseCents) &&
    centsValid(year.caSapEngageCents) &&
    centsValid(year.caNonSapEngageCents)
  );
}

function addEngage(year: EntityYear, amountCents: number, nature: FiscalNature): EntityYear {
  if (nature === "SAP") return { ...year, caSapEngageCents: year.caSapEngageCents + amountCents };
  return { ...year, caNonSapEngageCents: year.caNonSapEngageCents + amountCents };
}

function plannedFrom(line: AllocatableLine, entityId: EntityId | null, guard: GuardLevel, options: EntityOption[]): PlannedLine {
  return {
    id: line.id,
    label: line.label,
    detail: line.detail,
    amountCents: line.amountCents,
    nature: line.nature,
    role: line.role,
    entityId,
    guard,
    options,
  };
}

function byAmountDesc(a: AllocatableLine, b: AllocatableLine): number {
  if (a.amountCents !== b.amountCents) return b.amountCents - a.amountCents;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function splitPool(pool: number, weights: { entityId: EntityId; weight: number }[]): Map<EntityId, number> {
  const active = weights.filter((item) => item.weight > 0);
  const total = active.reduce((sum, item) => sum + item.weight, 0);
  const shares = new Map<EntityId, number>(weights.map((item) => [item.entityId, 0]));
  if (pool <= 0 || total <= 0) return shares;
  const rows = active.map((item) => {
    const exact = (pool * item.weight) / total;
    const base = Math.floor(exact);
    return { entityId: item.entityId, base, frac: exact - base };
  });
  let remainder = pool - rows.reduce((sum, row) => sum + row.base, 0);
  rows.sort((a, b) => b.frac - a.frac || rank[a.entityId] - rank[b.entityId]);
  for (const row of rows) {
    if (remainder <= 0) break;
    row.base += 1;
    remainder -= 1;
  }
  for (const row of rows) shares.set(row.entityId, row.base);
  return shares;
}

function collectFees(
  pool: number,
  assigned: PlannedLine[],
  source: AllocatableLine[],
): { entityId: EntityId; sapCents: number; nonSapCents: number }[] {
  const weights = entityIds.map((entityId) => ({
    entityId,
    weight: assigned.filter((line) => line.entityId === entityId).reduce((sum, line) => sum + line.amountCents, 0),
  }));
  const shares = splitPool(pool, weights);
  const families = new Map<EntityId, Map<string, boolean>>();
  for (const id of entityIds) families.set(id, new Map());
  for (const line of assigned) {
    if (!line.entityId) continue;
    const origin = source.find((item) => item.id === line.id);
    if (!origin?.family) continue;
    const map = families.get(line.entityId);
    if (!map?.has(origin.family)) map?.set(origin.family, origin.familySap === true);
  }
  return entityIds.map((entityId) => {
    const amount = shares.get(entityId) ?? 0;
    const map = families.get(entityId) ?? new Map<string, boolean>();
    const serviceCount = map.size;
    const sapCount = [...map.values()].filter(Boolean).length;
    if (amount <= 0 || serviceCount === 0 || sapCount <= 0) {
      return { entityId, sapCents: 0, nonSapCents: amount };
    }
    if (sapCount >= serviceCount) return { entityId, sapCents: amount, nonSapCents: 0 };
    const sapCents = Math.round((amount * sapCount) / serviceCount);
    return { entityId, sapCents, nonSapCents: amount - sapCents };
  });
}

/**
 * Répartit les prestations entre Iris et Greenwave, puis ventile le pool de frais
 * sans changer le total client. N'écrit aucun compteur.
 */
export function proposeAllocation(input: { lines: AllocatableLine[]; years: EntityYear[] }): AllocationResult {
  if (input.lines.some((line) => !centsValid(line.amountCents))) return { ok: false, code: "MONTANT_INVALIDE" };
  const ids = input.lines.map((line) => line.id);
  if (new Set(ids).size !== ids.length) return { ok: false, code: "LIGNE_DUPLIQUEE" };
  if (input.years.length !== 2 || input.years.some((year) => !yearValid(year))) return { ok: false, code: "COMPTEURS_INVALIDES" };
  const yearNumber = input.years[0]?.year;
  const byId = new Map(input.years.map((year) => [year.entityId, year]));
  if (byId.size !== 2 || !entityIds.every((id) => byId.has(id)) || input.years.some((year) => year.year !== yearNumber)) {
    return { ok: false, code: "ENTITES_REQUISES" };
  }

  const working = new Map<EntityId, EntityYear>(entityIds.map((id) => [id, { ...byId.get(id)! }]));
  const before = entityIds.map((id) => snapshot(working.get(id)!, "pilotage"));
  const scenario = classify(input.lines);
  const prestations = input.lines.filter((line) => line.role !== "frais" && line.amountCents > 0);
  const pool = input.lines.filter((line) => line.role === "frais").reduce((sum, line) => sum + line.amountCents, 0);
  const planned: PlannedLine[] = [];

  const assignGroup = (lines: AllocatableLine[], nature: FiscalNature) => {
    for (const line of lines.slice().sort(byAmountDesc)) {
      const options = entityIds.map((id) => projectOn(working.get(id)!, line.amountCents, nature));
      const ranked = nature === "NON_SAP" ? sortNonSap(options).filter((option) => option.guard !== "BLOQUE") : sortSap(options);
      const chosen = ranked[0];
      if (!chosen) {
        planned.push(plannedFrom(line, null, "BLOQUE", options));
        continue;
      }
      planned.push(plannedFrom(line, chosen.entityId, chosen.guard, options));
      working.set(chosen.entityId, addEngage(working.get(chosen.entityId)!, line.amountCents, nature));
    }
  };

  if (scenario !== "FULL_SAP") assignGroup(prestations.filter((line) => line.nature === "NON_SAP"), "NON_SAP");
  if (scenario !== "FULL_NON_SAP") assignGroup(prestations.filter((line) => line.nature === "SAP"), "SAP");

  const totalWeight = planned.reduce((sum, line) => sum + (line.entityId ? line.amountCents : 0), 0);
  if (pool > 0 && totalWeight <= 0) {
    planned.push({
      id: "frais",
      label: "Frais fixes",
      detail: "Déplacement, véhicule et matériel",
      amountCents: pool,
      nature: "NON_SAP",
      role: "frais",
      entityId: null,
      guard: "BLOQUE",
      options: [],
    });
  } else if (pool > 0) {
    for (const share of collectFees(pool, planned, input.lines)) {
      for (const part of [
        { nature: "SAP" as const, amount: share.sapCents, id: `frais-sap-${share.entityId}`, label: "Frais fixes — part SAP" },
        { nature: "NON_SAP" as const, amount: share.nonSapCents, id: `frais-hors-${share.entityId}`, label: "Frais fixes — part hors SAP" },
      ]) {
        if (part.amount <= 0) continue;
        const option = projectOn(working.get(share.entityId)!, part.amount, part.nature);
        const blocked = option.guard === "BLOQUE";
        planned.push({
          id: part.id,
          label: part.label,
          detail: "Déplacement, véhicule et matériel",
          amountCents: part.amount,
          nature: part.nature,
          role: "frais",
          entityId: share.entityId,
          guard: option.guard,
          options: [option],
        });
        if (!blocked) working.set(share.entityId, addEngage(working.get(share.entityId)!, part.amount, part.nature));
      }
    }
  }

  const after = entityIds.map((id) => snapshot(working.get(id)!, "pilotage"));
  const canEmit = planned.every((line) => line.entityId !== null && line.guard !== "BLOQUE");
  return { ok: true, scenario, lines: planned, before, after, canEmit };
}

export function applyLedger(state: LedgerState, entry: LedgerEntry): ApplyLedgerResult {
  if (state.appliedIds.includes(entry.id)) return { ok: true, applied: false, state };
  if (!centsValid(entry.sapCents) || !centsValid(entry.nonSapCents) || (entry.sapCents === 0 && entry.nonSapCents === 0)) {
    return { ok: false, code: "MONTANT_INVALIDE", state };
  }
  const index = state.years.findIndex((year) => year.entityId === entry.entityId && year.year === entry.year);
  if (entry.kind !== "engage" && index < 0) return { ok: false, code: "ANNEE_INCONNUE", state };
  const current = index >= 0 ? state.years[index]! : emptyYear(entry.entityId, entry.year);
  if (!yearValid(current) || !Number.isInteger(entry.year)) return { ok: false, code: "MONTANT_INVALIDE", state };

  let next: EntityYear;
  if (entry.kind === "engage") {
    next = {
      ...current,
      caSapEngageCents: current.caSapEngageCents + entry.sapCents,
      caNonSapEngageCents: current.caNonSapEngageCents + entry.nonSapCents,
    };
  } else if (entry.kind === "encaisse") {
    if (current.caSapEngageCents < entry.sapCents || current.caNonSapEngageCents < entry.nonSapCents) {
      return { ok: false, code: "ENGAGE_INSUFFISANT", state };
    }
    next = {
      ...current,
      caSapEngageCents: current.caSapEngageCents - entry.sapCents,
      caNonSapEngageCents: current.caNonSapEngageCents - entry.nonSapCents,
      caSapEncaisseCents: current.caSapEncaisseCents + entry.sapCents,
      caNonSapEncaisseCents: current.caNonSapEncaisseCents + entry.nonSapCents,
    };
  } else {
    if (current.caSapEngageCents < entry.sapCents || current.caNonSapEngageCents < entry.nonSapCents) {
      return { ok: false, code: "ENGAGE_INSUFFISANT", state };
    }
    next = {
      ...current,
      caSapEngageCents: current.caSapEngageCents - entry.sapCents,
      caNonSapEngageCents: current.caNonSapEngageCents - entry.nonSapCents,
    };
  }

  const years = state.years.slice();
  if (index < 0) years.push(next);
  else years[index] = next;
  return { ok: true, applied: true, state: { years, appliedIds: [...state.appliedIds, entry.id] } };
}

/** Une facture à 0 € ne compte pas. Une seule facture payée suffit si elle est la seule émise. */
export function settlementOf(invoices: PayableInvoice[]): DossierSettlement {
  const issued = invoices.filter((invoice) => invoice.amountCents > 0);
  if (issued.length === 0) return "AUCUN";
  const paid = issued.filter((invoice) => invoice.status === "PAYEE").length;
  if (paid === 0) return "AUCUN";
  if (paid === issued.length) return "COMPLET";
  return "PARTIEL";
}

export function prestationDebloquee(invoices: PayableInvoice[]): boolean {
  return settlementOf(invoices) === "COMPLET";
}
