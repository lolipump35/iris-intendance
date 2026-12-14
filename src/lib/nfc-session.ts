import type { NdefRecord as PluginRecord, NfcTag } from "@capgo/capacitor-nfc";
import { SCAN_GAP_MS, createCooldown } from "./cooldown";
import { asRecords, tagIsLocked, tagKey, writeFailure, type NdefRecord } from "./nfc-ndef";

let generation = 0;
let halt: (() => Promise<void>) | null = null;

// Sans FLAG_READER_SKIP_NDEF_CHECK (0x80) : ce drapeau empêche la lecture NDEF d'une puce vierge ou déjà écrite.
const READER_FLAGS = 0x1 | 0x2 | 0x4 | 0x8 | 0x100;

export type NfcAvailability = "waiting" | "disabled" | "unavailable";
export type WritePhase = "waiting" | "writing" | "success" | "locked" | "incompatible" | "error" | "disabled" | "unavailable";

export interface ReadTag {
  key: string;
  records: NdefRecord[];
}

export async function stopNfc(): Promise<void> {
  generation += 1;
  const stop = halt;
  halt = null;
  if (stop) await stop();
}

async function openScanner(
  onTag: (tag: NfcTag, key: string, release: () => void) => Promise<void>,
  ready: () => void,
  fail: (state: "disabled" | "unavailable") => void,
): Promise<void> {
  const mine = ++generation;
  const previous = halt;
  halt = null;
  if (previous) await previous();
  if (mine !== generation) return;

  let native = false;
  try {
    const { Capacitor } = await import("@capacitor/core");
    native = Capacitor.isNativePlatform();
  } catch {
    native = false;
  }
  if (!native) {
    if (mine === generation) fail("unavailable");
    return;
  }

  const { CapacitorNfc } = await import("@capgo/capacitor-nfc");
  const { status } = await CapacitorNfc.getStatus();
  if (mine !== generation) return;
  if (status === "NFC_DISABLED") {
    fail("disabled");
    return;
  }
  if (status !== "NFC_OK") {
    fail("unavailable");
    return;
  }

  let closed = false;
  let busy = false;
  const gaps = createCooldown(SCAN_GAP_MS);
  const listener = await CapacitorNfc.addListener("nfcEvent", async (event) => {
    if (closed || mine !== generation || busy) return;
    const key = tagKey(event.tag?.id, asRecords(event.tag?.ndefMessage));
    if (!gaps.allow(key)) return;
    busy = true;
    try {
      await onTag(event.tag, key, () => gaps.release(key));
    } catch {
      gaps.release(key);
    } finally {
      busy = false;
    }
  });
  if (mine !== generation) {
    await listener.remove();
    return;
  }
  await CapacitorNfc.startScanning({
    androidReaderModeFlags: READER_FLAGS,
    invalidateAfterFirstRead: false,
  });
  if (mine !== generation) {
    await listener.remove();
    await CapacitorNfc.stopScanning().catch(() => {});
    return;
  }
  ready();
  halt = async () => {
    closed = true;
    await listener.remove();
    await CapacitorNfc.stopScanning().catch(() => {});
  };
}

/** Lecture seule : aucun appel à `write`. */
export function startNfcRead(onTag: (tag: ReadTag) => void, onAvailability: (state: NfcAvailability) => void): Promise<void> {
  return openScanner(
    async (tag) => {
      onTag({ key: tagKey(tag.id, asRecords(tag.ndefMessage)), records: asRecords(tag.ndefMessage) });
    },
    () => onAvailability("waiting"),
    onAvailability,
  );
}

export function startNfcWrite(records: NdefRecord[], onPhase: (phase: WritePhase) => void): Promise<void> {
  const payload = records as PluginRecord[];
  return openScanner(
    async (tag, _key, release) => {
      if (tagIsLocked(tag)) {
        onPhase("locked");
        return;
      }
      onPhase("writing");
      try {
        const { CapacitorNfc } = await import("@capgo/capacitor-nfc");
        await CapacitorNfc.write({ allowFormat: true, records: payload });
        onPhase("success");
      } catch (error) {
        release();
        onPhase(writeFailure(error));
      }
    },
    () => onPhase("waiting"),
    onPhase,
  );
}
