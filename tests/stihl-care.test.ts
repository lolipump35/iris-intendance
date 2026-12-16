import { describe, expect, it } from "vitest";
import { listStihlTools } from "../src/data/stihl-tools";

describe("fiches d'entretien", () => {
  it("couvre chaque outil du parc, y compris batteries, chargeur et RA 110", () => {
    const tools = listStihlTools();
    const slugs = tools.map((tool) => tool.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "stihl-bga-110",
        "stihl-fsa-120",
        "stihl-hla-86",
        "stihl-rma-443-pv",
        "stihl-re-150-plus",
        "stihl-ap",
        "stihl-al-501",
        "stihl-ra-110",
      ]),
    );
    for (const tool of tools) {
      expect(tool.care.steps.length).toBeGreaterThanOrEqual(3);
      expect(tool.care.dos.length).toBeGreaterThan(0);
      expect(tool.care.donts.length).toBeGreaterThan(0);
      expect(tool.care.cadence.length).toBeGreaterThan(0);
      expect(tool.care.notes.length).toBeGreaterThan(0);
    }
  });
});
