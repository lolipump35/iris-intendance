export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

export function formatRatio(ratio: number | null): string {
  if (ratio == null) return "—";
  return `${(ratio * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}
