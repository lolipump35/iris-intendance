import { describe, expect, it } from "vitest";
import {
  addNote,
  addressKey,
  remember,
  type PropertyMeasures,
} from "../src/lib/property-memory";

const measures: PropertyMeasures = {
  interieursM2: 80,
  windows: 12,
  windowsHeight: 2,
  terrasseM2: 20,
  lawnM2: 100,
  hedgeLengthM: 18,
  hedgeHeightM: 1.6,
  hedgeSides: 2,
  shrubCount: 4,
  shrubHeightM: 1.2,
};

describe("mémoire terrain par logement", () => {
  it("donne le même id malgré la casse et les espaces", () => {
    expect(addressKey("  12   Rue des Lilas,  33000 Bordeaux  ")).toBe(
      "12 rue des lilas, 33000 bordeaux",
    );
    expect(addressKey("12 Rue des Lilas, 33000 Bordeaux")).toBe(
      addressKey("12 rue des lilas,  33000 bordeaux"),
    );

    const stored = remember([], {
      addressLabel: "12 Rue des Lilas",
      measures,
      notes: [{ at: "2026-03-01", text: "code portail" }],
      alerts: [],
    });
    const again = remember(stored, {
      addressLabel: "12   RUE   des lilas",
      measures,
    });
    expect(again).toHaveLength(1);
    expect(again[0].id).toBe(stored[0].id);
    expect(again[0].id).toBe(addressKey("12 rue des lilas"));
  });

  it("conserve notes et alertes déjà là quand la nouvelle fiche les omet", () => {
    const stored = remember([], {
      addressLabel: "4 impasse des Pins",
      measures,
      notes: [{ at: "2026-02-10", text: "chien dans le jardin" }],
      alerts: ["portail étroit"],
    });
    const next = remember(stored, {
      addressLabel: "4 Impasse des Pins",
      measures: { ...measures, lawnM2: 140 },
    });
    expect(next).toHaveLength(1);
    expect(next[0].notes).toEqual([{ at: "2026-02-10", text: "chien dans le jardin" }]);
    expect(next[0].alerts).toEqual(["portail étroit"]);
    expect(next[0].measures.lawnM2).toBe(140);
    expect(stored[0].measures.lawnM2).toBe(100);
  });

  it("ignore une note dont le texte est vide", () => {
    const stored = remember([], {
      addressLabel: "8 allée du Parc",
      measures,
      notes: [],
      alerts: [],
    });
    expect(addNote(stored, stored[0].id, "", "2026-04-01")).toBe(stored);
    expect(addNote(stored, stored[0].id, "   \n\t  ", "2026-04-01")).toBe(stored);
    expect(stored[0].notes).toEqual([]);

    const withNote = addNote(stored, "8   ALLÉE du parc", "  haie à tailler  ", "2026-04-02");
    expect(withNote[0].notes).toEqual([{ at: "2026-04-02", text: "haie à tailler" }]);
    expect(stored[0].notes).toEqual([]);
  });
});
