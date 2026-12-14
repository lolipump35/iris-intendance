import { pricing, type ServiceId } from "../config/pricing";
import type { QuoteLine, QuoteTotals } from "./quote";
import { proposeAllocation } from "./quota";
import type { AllocatableLine, AllocationResult, EntityYear, FiscalNature } from "../types/quota";

const gardenParts = new Set(["tonte", "haie", "arbustes", "jardins"]);

/** Les montants du devis sont des euros entiers. Le moteur 70/30 compte en centimes. */
export function eurosToCents(euros: number): number {
  if (!Number.isFinite(euros)) return Number.NaN;
  return Math.round(euros * 100);
}

function natureOf(sap: boolean): FiscalNature {
  return sap ? "SAP" : "NON_SAP";
}

/** Traduit les lignes de `priceQuote` vers le moteur. Les frais restent un pool, recomputé après affectation. */
export function toAllocatableLines(lines: QuoteLine[]): AllocatableLine[] {
  return lines.map((line) => {
    const amountCents = eurosToCents(line.amount);
    if (line.id === "frais-sap" || line.id === "frais-hors") {
      return { id: line.id, label: line.label, detail: line.detail, amountCents, nature: natureOf(line.sap), role: "frais" };
    }
    if (line.id === "dechets") {
      return { id: line.id, label: line.label, detail: line.detail, amountCents, nature: "NON_SAP", role: "dechets" };
    }
    const family = (gardenParts.has(line.id) ? "jardins" : line.id) as ServiceId;
    const known = family in pricing.services;
    return {
      id: line.id,
      label: line.label,
      detail: line.detail,
      amountCents,
      nature: natureOf(line.sap),
      role: "prestation",
      family: known ? family : undefined,
      familySap: known ? pricing.services[family].sap : undefined,
    };
  });
}

/** Répartition d'un passage. Le plan annuel s'alloue passage par passage, le CA simulé change entre les deux. */
export function allocateQuote(totals: QuoteTotals, years: EntityYear[]): AllocationResult {
  return proposeAllocation({ lines: toAllocatableLines(totals.lines), years });
}
