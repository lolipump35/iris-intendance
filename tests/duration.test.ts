import { describe, expect, it } from "vitest";
import { estimateDuration, formatMinutes, type QuoteInput } from "../src/lib/quote";

function input(partial: Partial<QuoteInput>): QuoteInput {
  return {
    cadence: "ponctuel",
    services: [],
    interieursM2: 0,
    windows: 0,
    windowsHeight: 0,
    terrasseM2: 0,
    waste: "sur-place",
    wasteVolume: "moyen",
    km: null,
    minutes: null,
    includeFixedFees: false,
    ...partial,
  };
}

describe("durées indicatives", () => {
  it("repart le temps sur place et le temps annexe", () => {
    const interiors = estimateDuration(input({ services: ["interieurs"], interieursM2: 80 }));
    expect(interiors.onSiteMinutes).toBe(20 + 80 + 15);
    expect(formatMinutes(interiors.onSiteMinutes)).toBe("1 h 55");

    const windows = estimateDuration(input({ services: ["vitres"], windows: 12 }));
    expect(windows.onSiteMinutes).toBe(12 * 6 + 15);

    const terrace = estimateDuration(input({ services: ["terrasses"], terrasseM2: 40 }));
    expect(terrace.onSiteMinutes).toBe(Math.round(15 + 1.2 * 40) + 15);

    const lawn = estimateDuration(input({ services: ["jardins"], lawnM2: 280, lawnState: "regulier" }));
    expect(lawn.onSiteMinutes).toBe(Math.round(15 + 0.25 * 280) + 15);

    const hedge = estimateDuration(
      input({ services: ["jardins"], hedgeLengthM: 18, hedgeHeightM: 1.6, hedgeSides: 2, waste: "sur-place" }),
    );
    expect(hedge.onSiteMinutes).toBe(Math.round(18 * 1.5 * 2 * (1.6 / 1.5)) + 15);

    const visit = estimateDuration(input({ services: ["ouverture"] }));
    expect(visit.onSiteMinutes).toBe(45 + 15);
  });

  it("classe le trajet aller-retour et la déchèterie en temps annexe", () => {
    const duration = estimateDuration(
      input({
        services: ["jardins"],
        lawnM2: 100,
        waste: "evacuation",
        wasteVolume: "leger",
        km: 12,
        minutes: 20,
        includeFixedFees: true,
      }),
    );
    expect(duration.annexMinutes).toBe(40 + 30);
    expect(duration.onSiteMinutes).toBeGreaterThan(0);
  });
});
