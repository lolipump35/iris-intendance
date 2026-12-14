import { describe, expect, it } from "vitest";
import { badgeLabel, sha256Hex, type CaptureRecord } from "../src/lib/capture";

function record(partial: Pick<CaptureRecord, "source" | "sha256"> & Partial<CaptureRecord>): CaptureRecord {
  return {
    id: "cap-1",
    takenAt: "2026-12-11T15:00:00.000Z",
    lat: 43.6,
    lng: 1.44,
    ...partial,
  };
}

describe("badge de preuve photo", () => {
  it("donne le même hash pour les mêmes octets", async () => {
    const bytes = new Uint8Array([0x61, 0x62, 0x63]);
    const first = await sha256Hex(bytes);
    const second = await sha256Hex(new Uint8Array(bytes));
    expect(first).toBe(second);
    expect(first).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await sha256Hex(new Uint8Array([0x61, 0x62, 0x64]))).not.toBe(first);
  });

  it("réserve le badge positif à une capture live avec hash", () => {
    const hash = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    expect(badgeLabel(record({ source: "camera-live", sha256: hash }))).toBe("Capturé dans l'application");
    expect(badgeLabel(record({ source: "camera-live", sha256: "" }))).toBe("Origine non vérifiée");
  });

  it("marque une autre source comme non vérifiée", () => {
    const hash = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    expect(badgeLabel(record({ source: "file", sha256: hash }))).toBe("Origine non vérifiée");
    expect(badgeLabel(record({ source: "unknown", sha256: hash }))).toBe("Origine non vérifiée");
  });
});
