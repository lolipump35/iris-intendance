import { describe, expect, it } from "vitest";
import { createCooldown, SCAN_GAP_MS } from "../src/lib/cooldown";
import {
  badgeText,
  decodeTextPayload,
  decodeUriPayload,
  googleReviewUrl,
  manualHttpUrl,
  ndefTextRecord,
  ndefUriRecord,
  tagIsLocked,
  tagKey,
  toolIdFromRecords,
  toolRecord,
  writeFailure,
} from "../src/lib/nfc-ndef";
import { handleParc } from "../src/server/parc-api";
import { adoptDisklessParc, createTool, deleteTool, listTools, reorderTools, setParcIo, slugifyToolId, updateTool } from "../src/server/parc-store";
import { issueUserCookie } from "../src/server/user-session";

function memoryParc() {
  const files = new Map<string, string>();
  (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot = "E:/iris-test";
  setParcIo({
    read: async (path) => {
      const body = files.get(path);
      if (body === undefined) throw new Error("missing");
      return body;
    },
    write: async (path, body) => {
      files.set(path, body);
    },
  });
}

describe("enregistrements NDEF", () => {
  it("encode une URL https d'avis Google", () => {
    const record = ndefUriRecord("https://search.google.com/local/writereview?placeid=abc");
    expect(record.tnf).toBe(0x01);
    expect(record.type).toEqual([0x55]);
    expect(record.payload[0]).toBe(0x04);
    expect(decodeUriPayload(record.payload)).toBe("https://search.google.com/local/writereview?placeid=abc");
  });

  it("retrouve l'identifiant d'outil et ignore une URL", () => {
    const records = [toolRecord("souffleur-stihl")];
    expect(decodeTextPayload(ndefTextRecord("iris:outil:souffleur-stihl").payload)).toBe("iris:outil:souffleur-stihl");
    expect(toolIdFromRecords(records)).toBe("souffleur-stihl");
    expect(toolIdFromRecords([ndefUriRecord("https://example.com")])).toBeNull();
    expect(toolIdFromRecords([ndefTextRecord("badge atelier")])).toBeNull();
  });

  it("prépare les autres contenus d'écriture", () => {
    expect(googleReviewUrl("ChIJabcdefgh")).toBe("https://search.google.com/local/writereview?placeid=ChIJabcdefgh");
    expect(googleReviewUrl("https://search.google.com/local/writereview?placeid=ChIJabcdefgh")).toBe(
      "https://search.google.com/local/writereview?placeid=ChIJabcdefgh",
    );
    expect(googleReviewUrl("https://example.com")).toBeNull();
    expect(manualHttpUrl("https://iris-intendance.fr/bienvenue")).toBe("https://iris-intendance.fr/bienvenue");
    expect(manualHttpUrl("javascript:alert(1)")).toBeNull();
    expect(badgeText("  Atelier  ")).toBe("Atelier");
    expect(badgeText("iris:outil:souffleur")).toBeNull();
  });

  it("distingue une puce verrouillée et une erreur d'écriture", () => {
    expect(tagIsLocked({ isWritable: false, ndefMessage: [{ tnf: 1 }] })).toBe(true);
    expect(tagIsLocked({ isWritable: false, ndefMessage: [] })).toBe(false);
    expect(tagIsLocked({ isWritable: true, ndefMessage: [{ tnf: 1 }] })).toBe(false);
    expect(writeFailure(new Error("Tag is read-only"))).toBe("locked");
    expect(writeFailure(new Error("format failed"))).toBe("incompatible");
    expect(writeFailure(new Error("timeout"))).toBe("error");
    expect(tagKey([0x0a, 255], [])).toBe("0aff");
  });
});

describe("anti-rebond", () => {
  it("ignore le même tag pendant 1,8 s puis l'accepte", () => {
    let now = 1_000;
    const gap = createCooldown(SCAN_GAP_MS, () => now);
    expect(SCAN_GAP_MS).toBe(1800);
    expect(gap.allow("aa")).toBe(true);
    now += 1799;
    expect(gap.allow("aa")).toBe(false);
    expect(gap.allow("bb")).toBe(true);
    now += 1;
    expect(gap.allow("aa")).toBe(true);
  });

  it("libère le tag après un échec pour permettre un nouvel essai", () => {
    const gap = createCooldown(1800, () => 10);
    expect(gap.allow("aa")).toBe(true);
    gap.release("aa");
    expect(gap.allow("aa")).toBe(true);
  });
});

describe("parc d'outils", () => {
  it("crée, renomme sans changer l'identifiant, réordonne et supprime", async () => {
    memoryParc();
    expect(slugifyToolId("Tondeuse électrique")).toBe("tondeuse-electrique");
    const created = await createTool({ name: "Souffleur", category: "Thermique" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.tool.id).toBe("souffleur");
    const second = await createTool({ name: "Souffleur", id: "souffleur" });
    expect(second.ok).toBe(false);
    const other = await createTool({ name: "Tondeuse" });
    expect(other.ok).toBe(true);
    if (!other.ok) return;
    const renamed = await updateTool(created.tool.id, { name: "Souffleur Stihl", category: "Thermique", notes: "Fourgon" });
    expect(renamed.ok).toBe(true);
    if (!renamed.ok) return;
    expect(renamed.tools.find((tool) => tool.name === "Souffleur Stihl")?.id).toBe("souffleur");
    const order = await reorderTools([other.tool.id, created.tool.id]);
    expect(order.ok).toBe(true);
    if (!order.ok) return;
    expect(order.tools.map((tool) => tool.id)).toEqual(["tondeuse", "souffleur"]);
    expect((await reorderTools(["souffleur"])).ok).toBe(false);
    const removed = await deleteTool("souffleur");
    expect(removed.ok).toBe(true);
    expect((await listTools()).map((tool) => tool.id)).toEqual(["tondeuse"]);
  });

  it("réserve l'API au compte administrateur", async () => {
    memoryParc();
    const anonymous = await handleParc(new Request("http://iris.test/api/admin/parc"), "/api/admin/parc");
    expect(anonymous?.status).toBe(401);

    const clientCookie = await issueUserCookie(new Request("http://iris.test/"), {
      email: "music.theory35@gmail.com",
      name: "Camille",
      subject: "music.theory35@gmail.com",
      provider: "password",
    });
    const client = await handleParc(
      new Request("http://iris.test/api/admin/parc", {
        method: "POST",
        headers: { cookie: clientCookie ?? "", "content-type": "application/json" },
        body: JSON.stringify({ name: "Scie" }),
      }),
      "/api/admin/parc",
    );
    expect(client?.status).toBe(403);
    expect(await listTools()).toEqual([]);

    const adminCookie = await issueUserCookie(new Request("http://iris.test/"), {
      email: "admin@iris-intendance.fr",
      name: "Iris",
      subject: "admin@iris-intendance.fr",
      provider: "password",
    });
    const admin = await handleParc(
      new Request("http://iris.test/api/admin/parc", {
        method: "POST",
        headers: { cookie: adminCookie ?? "", "content-type": "application/json" },
        body: JSON.stringify({ name: "Scie" }),
      }),
      "/api/admin/parc",
    );
    expect(admin?.status).toBe(200);
    expect((await listTools()).map((tool) => tool.id)).toEqual(["scie"]);
  });

  it("conserve un outil quand aucun fichier n'est disponible", async () => {
    (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot = undefined;
    setParcIo(null);
    const created = await createTool({ name: "Balai" });
    expect(created.ok).toBe(true);
    const saved = JSON.stringify({ version: 1, tools: await listTools() });
    setParcIo(null);
    await adoptDisklessParc(saved);
    expect((await listTools()).map((tool) => tool.id)).toEqual(["balai"]);
  });
});
