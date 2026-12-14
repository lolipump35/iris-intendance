import { describe, expect, it } from "vitest";
import { allocateQuote } from "../src/lib/allocate-quote";
import { priceQuote, type QuoteInput } from "../src/lib/quote";
import {
  applyLedger,
  emptyYear,
  headroomNonSapCents,
  prestationDebloquee,
  projectOn,
  proposeAllocation,
  settlementOf,
  snapshot,
} from "../src/lib/quota";
import type { AllocatableLine, EntityYear, LedgerState } from "../src/types/quota";

function year(entityId: EntityYear["entityId"], patch: Partial<EntityYear> = {}): EntityYear {
  return { ...emptyYear(entityId, 2026), ...patch, entityId, year: patch.year ?? 2026 };
}

function line(partial: Partial<AllocatableLine> & Pick<AllocatableLine, "id" | "amountCents" | "nature">): AllocatableLine {
  return { label: partial.id, role: "prestation", ...partial };
}

function pair(iris: Partial<EntityYear> = {}, green: Partial<EntityYear> = {}): EntityYear[] {
  return [year("IRIS", iris), year("GREENWAVE", green)];
}

describe("marge et garde-fou", () => {
  it("calcule la marge hors SAP sans dépasser 30 %", () => {
    expect(headroomNonSapCents(0, 10_000)).toBe(4_285);
    expect(headroomNonSapCents(3_000, 10_000)).toBe(0);
    expect(headroomNonSapCents(3_100, 10_000)).toBe(0);
    expect(headroomNonSapCents(0, 0)).toBe(0);
  });

  it("autorise 30 % pile et bloque au-delà", () => {
    const base = year("IRIS", { caSapEncaisseCents: 7_000 });
    const exact = projectOn(base, 3_000, "NON_SAP", "officiel");
    expect(exact.guard).toBe("APPROCHE");
    expect(exact.after.ratioNonSap).toBeCloseTo(0.3, 10);
    expect(projectOn(base, 3_001, "NON_SAP", "officiel").guard).toBe("BLOQUE");
  });

  it("alerte dès 25 % et laisse passer en dessous", () => {
    const base = year("IRIS", { caSapEncaisseCents: 7_500 });
    expect(projectOn(base, 2_400, "NON_SAP").guard).toBe("OK");
    expect(projectOn(base, 2_500, "NON_SAP").guard).toBe("APPROCHE");
  });

  it("bloque une première ligne hors SAP sans CA, et jamais une ligne SAP", () => {
    const empty = year("IRIS");
    expect(projectOn(empty, 100, "NON_SAP").guard).toBe("BLOQUE");
    const over = year("IRIS", { caSapEncaisseCents: 6_900, caNonSapEncaisseCents: 3_100 });
    expect(snapshot(over, "officiel").overLimit).toBe(true);
    expect(projectOn(over, 5_000, "SAP", "officiel").guard).toBe("OK");
    expect(projectOn(over, 1, "NON_SAP", "officiel").guard).toBe("BLOQUE");
  });
});

describe("répartition", () => {
  it("envoie le SAP rémunérateur vers l'entité qui doit diluer", () => {
    const plan = proposeAllocation({
      lines: [line({ id: "gros", amountCents: 5_000, nature: "SAP" }), line({ id: "petit", amountCents: 1_000, nature: "SAP" })],
      years: pair({ caSapEncaisseCents: 7_000, caNonSapEncaisseCents: 3_000 }, { caSapEncaisseCents: 9_000, caNonSapEncaisseCents: 1_000 }),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.scenario).toBe("FULL_SAP");
    expect(plan.lines.find((item) => item.id === "gros")?.entityId).toBe("IRIS");
    expect(plan.canEmit).toBe(true);
    const iris = plan.lines.find((item) => item.id === "gros")?.options.find((option) => option.entityId === "IRIS");
    const wave = plan.lines.find((item) => item.id === "gros")?.options.find((option) => option.entityId === "GREENWAVE");
    expect(iris?.before.ratioNonSap).toBeCloseTo(0.3, 10);
    expect(wave?.before.ratioNonSap).toBeCloseTo(0.1, 10);
  });

  it("équilibre deux entités sans hors SAP en alternant selon le CA SAP", () => {
    const plan = proposeAllocation({
      lines: [line({ id: "a", amountCents: 8_000, nature: "SAP" }), line({ id: "b", amountCents: 2_000, nature: "SAP" })],
      years: pair(),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.lines.map((item) => item.entityId)).toEqual(["IRIS", "GREENWAVE"]);
  });

  it("donne le hors SAP cher à l'entité la plus basse, sinon bloque", () => {
    const years = pair(
      { caSapEncaisseCents: 9_000, caNonSapEncaisseCents: 1_000 },
      { caSapEncaisseCents: 7_200, caNonSapEncaisseCents: 2_800 },
    );
    const affordable = proposeAllocation({
      lines: [line({ id: "terrasse", amountCents: 400, nature: "NON_SAP" })],
      years,
    });
    expect(affordable.ok && affordable.lines[0]?.entityId).toBe("IRIS");
    expect(affordable.ok && affordable.lines[0]?.guard).not.toBe("BLOQUE");

    const tooMuch = proposeAllocation({
      lines: [line({ id: "terrasse", amountCents: 50_000, nature: "NON_SAP" })],
      years,
    });
    expect(tooMuch.ok && tooMuch.canEmit).toBe(false);
    expect(tooMuch.ok && tooMuch.lines[0]?.entityId).toBeNull();
  });

  it("traite le hors SAP avant le SAP dans un dossier mixte", () => {
    const plan = proposeAllocation({
      lines: [
        line({ id: "interieurs", amountCents: 4_000, nature: "SAP", family: "interieurs", familySap: true }),
        line({ id: "terrasses", amountCents: 4_000, nature: "NON_SAP", family: "terrasses", familySap: false }),
      ],
      years: pair({ caSapEncaisseCents: 80_000, caNonSapEncaisseCents: 20_000 }, { caSapEncaisseCents: 50_000, caNonSapEncaisseCents: 5_000 }),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.scenario).toBe("MIXTE");
    expect(plan.lines.find((item) => item.id === "terrasses")?.entityId).toBe("GREENWAVE");
    expect(plan.lines.find((item) => item.id === "interieurs")?.entityId).toBe("IRIS");
  });

  it("ventile les frais au prorata des montants, puis SAP / hors SAP par famille", () => {
    const plan = proposeAllocation({
      lines: [
        line({ id: "interieurs", amountCents: 6_000, nature: "SAP", family: "interieurs", familySap: true }),
        line({ id: "terrasses", amountCents: 4_000, nature: "NON_SAP", family: "terrasses", familySap: false }),
        line({ id: "frais-sap", amountCents: 1_000, nature: "SAP", role: "frais" }),
      ],
      years: pair(
        { caSapEncaisseCents: 80_000, caNonSapEncaisseCents: 20_000 },
        { caSapEncaisseCents: 500_000, caNonSapEncaisseCents: 10_000 },
      ),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const fees = plan.lines.filter((item) => item.role === "frais");
    expect(fees.reduce((sum, item) => sum + item.amountCents, 0)).toBe(1_000);
    const irisFees = fees.filter((item) => item.entityId === "IRIS");
    const waveFees = fees.filter((item) => item.entityId === "GREENWAVE");
    expect(irisFees.reduce((sum, item) => sum + item.amountCents, 0)).toBe(600);
    expect(waveFees.reduce((sum, item) => sum + item.amountCents, 0)).toBe(400);
    expect(irisFees.every((item) => item.nature === "SAP")).toBe(true);
    expect(waveFees.every((item) => item.nature === "NON_SAP")).toBe(true);
  });

  it("compte tonte et haie comme une seule famille et laisse les déchets hors prorata", () => {
    const plan = proposeAllocation({
      lines: [
        line({ id: "tonte", amountCents: 3_000, nature: "SAP", family: "jardins", familySap: true }),
        line({ id: "haie", amountCents: 3_000, nature: "SAP", family: "jardins", familySap: true }),
        line({ id: "dechets", amountCents: 2_000, nature: "NON_SAP", role: "dechets" }),
        line({ id: "frais-sap", amountCents: 1_000, nature: "SAP", role: "frais" }),
        line({ id: "frais-hors", amountCents: 0, nature: "NON_SAP", role: "frais" }),
      ],
      years: pair({ caSapEncaisseCents: 1_000_000 }, { caSapEncaisseCents: 1_000_000 }),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const fees = plan.lines.filter((item) => item.role === "frais");
    expect(fees).toHaveLength(1);
    expect(fees[0]?.nature).toBe("SAP");
    expect(fees[0]?.amountCents).toBe(1_000);
    expect(plan.lines.find((item) => item.id === "dechets")?.nature).toBe("NON_SAP");
  });

  it("bloque l'émission si la part hors SAP des frais dépasse la marge", () => {
    const plan = proposeAllocation({
      lines: [
        line({ id: "interieurs", amountCents: 5_000, nature: "SAP", family: "interieurs", familySap: true }),
        line({ id: "terrasses", amountCents: 5_000, nature: "NON_SAP", family: "terrasses", familySap: false }),
        line({ id: "frais", amountCents: 20_000, nature: "SAP", role: "frais" }),
      ],
      years: pair(
        { caSapEncaisseCents: 80_000, caNonSapEncaisseCents: 20_000 },
        { caSapEncaisseCents: 7_100, caNonSapEncaisseCents: 2_900 },
      ),
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.canEmit).toBe(false);
    const blocked = plan.lines.find((item) => item.role === "frais" && item.guard === "BLOQUE");
    expect(blocked?.entityId).toBe("IRIS");
    expect(blocked?.nature).toBe("NON_SAP");
  });
});

describe("grand livre et règlement", () => {
  it("ignore une écriture déjà appliquée et bascule l'engagé vers l'encaissé", () => {
    const initial: LedgerState = { years: [], appliedIds: [] };
    const engage = applyLedger(initial, {
      id: "fac-1:engage",
      invoiceId: "fac-1",
      entityId: "IRIS",
      year: 2026,
      kind: "engage",
      sapCents: 8_000,
      nonSapCents: 2_000,
    });
    expect(engage.ok && engage.applied).toBe(true);
    if (!engage.ok) return;
    const replay = applyLedger(engage.state, {
      id: "fac-1:engage",
      invoiceId: "fac-1",
      entityId: "IRIS",
      year: 2026,
      kind: "engage",
      sapCents: 8_000,
      nonSapCents: 2_000,
    });
    expect(replay.ok && replay.applied).toBe(false);
    if (!replay.ok) return;
    expect(replay.state).toBe(engage.state);

    const iris = engage.state.years[0]!;
    expect(snapshot(iris, "pilotage").caTotalCents).toBe(10_000);
    expect(snapshot(iris, "officiel").caTotalCents).toBe(0);

    const paid = applyLedger(engage.state, {
      id: "fac-1:encaisse",
      invoiceId: "fac-1",
      entityId: "IRIS",
      year: 2026,
      kind: "encaisse",
      sapCents: 8_000,
      nonSapCents: 2_000,
    });
    expect(paid.ok && paid.applied).toBe(true);
    if (!paid.ok) return;
    const after = paid.state.years[0]!;
    expect(snapshot(after, "officiel").caNonSapCents).toBe(2_000);
    expect(snapshot(after, "pilotage").caTotalCents).toBe(10_000);
    expect(after.caSapEngageCents).toBe(0);

    const tooMuch = applyLedger(engage.state, {
      id: "fac-1:encaisse-trop",
      invoiceId: "fac-1",
      entityId: "IRIS",
      year: 2026,
      kind: "encaisse",
      sapCents: 9_000,
      nonSapCents: 0,
    });
    expect(tooMuch.ok).toBe(false);
    if (tooMuch.ok) return;
    expect(tooMuch.code).toBe("ENGAGE_INSUFFISANT");
  });

  it("n'ouvre la prestation que lorsque toutes les factures émises sont payées", () => {
    expect(settlementOf([{ status: "EN_ATTENTE", amountCents: 100 }, { status: "PAYEE", amountCents: 100 }])).toBe("PARTIEL");
    expect(settlementOf([{ status: "PAYEE", amountCents: 100 }, { status: "PAYEE", amountCents: 50 }])).toBe("COMPLET");
    expect(settlementOf([{ status: "PAYEE", amountCents: 100 }, { status: "EN_ATTENTE", amountCents: 0 }])).toBe("COMPLET");
    expect(prestationDebloquee([{ status: "EN_ATTENTE", amountCents: 100 }])).toBe(false);
    expect(prestationDebloquee([{ status: "PAYEE", amountCents: 100 }])).toBe(true);
  });
});

describe("devis existant", () => {
  const input: QuoteInput = {
    cadence: "ponctuel",
    services: ["interieurs", "terrasses"],
    interieursM2: 80,
    windows: 0,
    windowsHeight: 0,
    terrasseM2: 40,
    waste: "sur-place",
    wasteVolume: "moyen",
    km: 12,
    minutes: 20,
    includeFixedFees: true,
  };

  it("refuse le hors SAP tant que les deux entités n'ont aucun CA", () => {
    const plan = allocateQuote(priceQuote(input), pair());
    expect(plan.ok && plan.scenario).toBe("MIXTE");
    expect(plan.ok && plan.canEmit).toBe(false);
  });

  it("conserve le total des frais du simulateur", () => {
    const quote = priceQuote(input);
    const plan = allocateQuote(quote, pair({ caSapEncaisseCents: 1_000_000 }, { caSapEncaisseCents: 1_000_000 }));
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const fees = plan.lines.filter((item) => item.role === "frais").reduce((sum, item) => sum + item.amountCents, 0);
    expect(fees).toBe((quote.fixedSap + quote.fixedHors) * 100);
    expect(plan.canEmit).toBe(true);
    expect(plan.lines.filter((item) => item.role !== "frais").every((item) => item.entityId === "IRIS")).toBe(true);
  });
});
