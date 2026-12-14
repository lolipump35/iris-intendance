/** Seule `camera-live` peut porter le libellé positif du badge. */
export type CaptureSource = "camera-live" | "file" | "unknown";

export type CaptureRecord = {
  id: string;
  /** Empreinte SHA-256 en hexadécimal, ou chaîne vide si elle manque. */
  sha256: string;
  /** Instant de prise de vue, au format ISO 8601. */
  takenAt: string;
  lat: number | null;
  lng: number | null;
  source: CaptureSource;
};

const POSITIVE_BADGE = "Capturé dans l'application";
const UNVERIFIED_BADGE = "Origine non vérifiée";

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

/** SHA-256 hex. `crypto.subtle` quand il est disponible, sinon `node:crypto`. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const digest = await subtle.digest("SHA-256", bytesToArrayBuffer(bytes));
    return toHex(digest);
  }
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Libellé du badge. Une capture live avec empreinte indique seulement
 * qu'elle a été prise dans l'application. Toute autre origine reste non vérifiée.
 */
export function badgeLabel(record: CaptureRecord): typeof POSITIVE_BADGE | typeof UNVERIFIED_BADGE {
  if (record.source === "camera-live" && record.sha256.length > 0) {
    return POSITIVE_BADGE;
  }
  return UNVERIFIED_BADGE;
}
