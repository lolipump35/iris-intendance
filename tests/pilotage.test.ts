import { describe, expect, it } from "vitest";
import { isEmail, isFrenchPhone, isPostalCode, passwordStrength } from "../src/lib/contact";
import { proposeAllocation } from "../src/lib/quota";
import { invoicePdf } from "../src/lib/invoice-pdf";
import { applyEntitySignature, buildDemoStore, demoAccounts, withoutDevSeed } from "../src/server/pilotage-store";

describe("coordonnées", () => {
  it("accepte un e-mail, un code postal et un mobile français", () => {
    expect(isEmail("camille.le.gall@iris-intendance.fr")).toBe(true);
    expect(isEmail("pas-un-mail")).toBe(false);
    expect(isPostalCode("29900")).toBe(true);
    expect(isPostalCode("2990")).toBe(false);
    expect(isFrenchPhone("06 72 18 45 03")).toBe(true);
    expect(isFrenchPhone("+33 6 72 18 45 03")).toBe(true);
    expect(isFrenchPhone("02 98 50 12 40")).toBe(true);
    expect(isFrenchPhone("08 12 34 56 78")).toBe(false);
    expect(isFrenchPhone("123")).toBe(false);
  });

  it("exige les cinq critères du mot de passe", () => {
    expect(passwordStrength("iris").ok).toBe(false);
    expect(passwordStrength("Iris-Admin-2026!").label).toBe("Très fort");
    expect(passwordStrength("Iris-Admin-2026!").ok).toBe(true);
  });
});

describe("démonstration", () => {
  const store = buildDemoStore();

  it("contient une demande non lue et des factures sur plusieurs mois", () => {
    const unread = store.dossiers.find((dossier) => dossier.status === "EN_ATTENTE_VERIFICATION");
    expect(unread?.openedAt).toBeNull();
    const months = new Set(store.dossiers.flatMap((dossier) => dossier.invoices.map((invoice) => invoice.issuedOn.slice(0, 7))));
    expect(months.size).toBeGreaterThanOrEqual(3);
    const camille = store.dossiers.filter((dossier) => dossier.email === demoAccounts.client.email);
    expect(camille.length).toBeGreaterThanOrEqual(2);
    expect(camille.some((dossier) => dossier.invoices.some((invoice) => invoice.status === "EN_ATTENTE"))).toBe(true);
    expect(camille.some((dossier) => dossier.invoices.length === 2 && dossier.invoices.every((invoice) => invoice.status === "PAYEE"))).toBe(true);
    const signed = store.dossiers.find((dossier) => dossier.id === "dos-yann-signe");
    expect(signed?.status).toBe("DEVIS_SIGNE");
    expect(signed?.invoices).toHaveLength(0);
    expect(signed?.allocation?.canEmit).toBe(true);
    expect(store.dossiers.every((dossier) => dossier.isDevSeed)).toBe(true);
    expect(store.dossiers.every((dossier) => dossier.invoices.length <= 2)).toBe(true);
    expect(withoutDevSeed(store).dossiers).toHaveLength(0);
    const camilleWaiting = store.dossiers.find((dossier) => dossier.id === "dos-camille-attente");
    const camilleQuote = store.dossiers.find((dossier) => dossier.id === "dos-camille-propose");
    expect(camilleWaiting?.status).toBe("EN_ATTENTE_VERIFICATION");
    expect(camilleQuote?.status).toBe("DEVIS_ENVOYE");
    expect(camilleQuote?.invoices).toHaveLength(0);
    expect(camilleQuote?.lines.some((line) => line.id === "interieurs" && line.detail?.includes("m²"))).toBe(true);
    expect(camille.some((dossier) => dossier.status === "EN_ATTENTE_VERIFICATION")).toBe(true);
    expect(camille.some((dossier) => dossier.status === "DEVIS_ENVOYE" && dossier.invoices.length === 0)).toBe(true);
    expect(camille.some((dossier) => dossier.invoices.length === 2 && dossier.invoices.some((invoice) => invoice.status === "EN_ATTENTE"))).toBe(true);
    expect(camille.some((dossier) => dossier.status === "TERMINE")).toBe(true);
  });

  it("peut encore absorber la demande hors SAP non lue", () => {
    const unread = store.dossiers.find((dossier) => dossier.id === "dos-solene-nouveau");
    const plan = proposeAllocation({ lines: unread?.lines ?? [], years: store.ledger.years });
    expect(plan.ok && plan.scenario).toBe("FULL_NON_SAP");
    expect(plan.ok && plan.canEmit).toBe(true);
  });

  it("compose une facture A4 avec les mentions et les champs à compléter", () => {
    const dossier = store.dossiers.find((item) => item.invoices.length > 0);
    expect(dossier).toBeTruthy();
    const text = new TextDecoder().decode(invoicePdf(dossier!, dossier!.invoices[0]!));
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("FACTURE");
    expect(text).toContain(dossier!.invoices[0]!.number);
    expect(text).toContain("293 B");
    expect(text).toContain("199 sexdecies");
    expect(text).toContain("COMPL");
    expect(text).toContain("Hors-SAP");
  });

  it("attend une signature distincte pour Iris et pour Greenwave", () => {
    const source = store.dossiers.find((dossier) => dossier.id === "dos-camille-mixte");
    const pending = { ...source!, status: "DEVIS_ENVOYE" as const, signatures: {} };
    const iris = applyEntitySignature(pending, "IRIS", "2026-12-09T10:00:00.000Z");
    expect(iris?.status).toBe("DEVIS_ENVOYE");
    expect(iris?.signatures?.IRIS).toBe("2026-12-09T10:00:00.000Z");
    const both = applyEntitySignature(iris!, "GREENWAVE", "2026-12-09T11:00:00.000Z");
    expect(both?.status).toBe("DEVIS_SIGNE");
    expect(both?.signatures?.GREENWAVE).toBe("2026-12-09T11:00:00.000Z");
  });

  it("répartit le devis SAP déjà envoyé", () => {
    const sent = store.dossiers.find((dossier) => dossier.id === "dos-marc-sap");
    expect(sent?.allocation?.canEmit).toBe(true);
    expect(sent?.allocation?.scenario).toBe("FULL_SAP");
  });
});
