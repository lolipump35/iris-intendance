export type BundleEntity = "IRIS" | "GREENWAVE";

export interface BundleLine {
  amountCents: number;
  entityId?: BundleEntity | null;
  guard?: string;
}

export interface BundleInvoice {
  id: string;
  entityId: BundleEntity;
  amountCents: number;
  status: "EN_ATTENTE" | "PAYEE";
}

export interface BundleInput {
  lines: BundleLine[];
  allocationLines?: BundleLine[] | null;
  invoices: BundleInvoice[];
  signatures?: Partial<Record<BundleEntity, string>>;
  indicativeCents: number;
}

export interface BundlePart {
  entityId: BundleEntity;
  cents: number;
  signed: boolean;
  invoice: BundleInvoice | null;
}

export interface QuoteBundle {
  joint: boolean;
  parts: BundlePart[];
  totalCents: number;
  indicative: boolean;
  signedCount: number;
  expected: number;
  paidCount: number;
  invoiceCount: number;
  statusLabel: string;
}

const order: BundleEntity[] = ["IRIS", "GREENWAVE"];

/** Un dossier = une prestation. Chaque entreprise citée est un volet, avec son montant. */
export function quoteBundle(input: BundleInput): QuoteBundle {
  const source = input.allocationLines ?? input.lines;
  const visible = source.filter((line) => line.guard !== "BLOQUE" && line.entityId);
  const parts = order.flatMap((entityId) => {
    const cents = visible.filter((line) => line.entityId === entityId).reduce((sum, line) => sum + line.amountCents, 0);
    const invoice = input.invoices.find((item) => item.entityId === entityId && item.amountCents > 0) ?? null;
    if (cents <= 0 && !invoice) return [];
    return [
      {
        entityId,
        cents: invoice?.amountCents ?? cents,
        signed: Boolean(input.signatures?.[entityId]),
        invoice,
      },
    ];
  });
  const indicative = parts.length === 0;
  const payable = parts.filter((part) => part.invoice);
  const paidCount = payable.filter((part) => part.invoice?.status === "PAYEE").length;
  const signedCount = parts.filter((part) => part.signed).length;
  return {
    joint: parts.length > 1,
    parts,
    totalCents: indicative ? input.indicativeCents : parts.reduce((sum, part) => sum + part.cents, 0),
    indicative,
    signedCount,
    expected: parts.length,
    paidCount,
    invoiceCount: payable.length,
    statusLabel: bundleStatus(parts.length, signedCount, payable.length, paidCount),
  };
}

export function bundleStatus(expected: number, signedCount: number, invoiceCount: number, paidCount: number): string {
  if (invoiceCount > 0) {
    if (paidCount <= 0) return "À régler";
    if (paidCount >= invoiceCount) return "Payé";
    return `Payé partiellement (${paidCount}/${invoiceCount})`;
  }
  if (expected > 0 && signedCount >= expected) return "Signé";
  if (signedCount > 0) return `Partiellement signé (${signedCount}/${expected})`;
  return "À signer";
}

export function entityLabel(id: BundleEntity): string {
  return id === "IRIS" ? "Iris" : "Greenwave";
}
