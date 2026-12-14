import { describe, expect, it } from "vitest";
import { bundleStatus, quoteBundle } from "../src/lib/quote-bundle";

const iris = { amountCents: 12000, entityId: "IRIS" as const, guard: "OK" };
const wave = { amountCents: 8000, entityId: "GREENWAVE" as const, guard: "OK" };

describe("prestation en deux volets", () => {
  it("additionne les deux volets et nomme l'avancement", () => {
    const open = quoteBundle({
      lines: [],
      allocationLines: [iris, wave],
      invoices: [],
      signatures: {},
      indicativeCents: 1,
    });
    expect(open.joint).toBe(true);
    expect(open.totalCents).toBe(20000);
    expect(open.statusLabel).toBe("À signer");

    const half = quoteBundle({
      lines: [],
      allocationLines: [iris, wave],
      invoices: [],
      signatures: { IRIS: "2026-12-14T10:00:00.000Z" },
      indicativeCents: 1,
    });
    expect(half.statusLabel).toBe("Partiellement signé (1/2)");
    expect(half.parts[1]?.signed).toBe(false);

    const signed = quoteBundle({
      lines: [],
      allocationLines: [iris, wave],
      invoices: [],
      signatures: { IRIS: "2026-12-14T10:00:00.000Z", GREENWAVE: "2026-12-14T10:05:00.000Z" },
      indicativeCents: 1,
    });
    expect(signed.statusLabel).toBe("Signé");
  });

  it("suit le règlement de chaque facture sans mélanger les montants", () => {
    const partial = quoteBundle({
      lines: [],
      allocationLines: [iris, wave],
      invoices: [
        { id: "a", entityId: "IRIS", amountCents: 12000, status: "PAYEE" },
        { id: "b", entityId: "GREENWAVE", amountCents: 8000, status: "EN_ATTENTE" },
      ],
      signatures: { IRIS: "2026-12-14", GREENWAVE: "2026-12-14" },
      indicativeCents: 1,
    });
    expect(partial.totalCents).toBe(20000);
    expect(partial.statusLabel).toBe("Payé partiellement (1/2)");
    expect(bundleStatus(2, 2, 2, 2)).toBe("Payé");
  });
});
