/** Préfixe texte des puces d'outil. Une URL ou un texte libre ne coche rien. */
export const TOOL_PREFIX = "iris:outil:";

export interface NdefRecord {
  tnf: number;
  type: number[];
  id: number[];
  payload: number[];
}

const URI_PREFIXES = [
  "",
  "http://www.",
  "https://www.",
  "http://",
  "https://",
  "tel:",
  "mailto:",
  "ftp://anonymous:anonymous@",
  "ftp://ftp.",
  "ftps://",
  "sftp://",
  "smb://",
  "nfs://",
  "ftp://",
  "dav://",
  "news:",
  "telnet://",
  "imap:",
  "rtsp://",
  "urn:",
  "pop:",
  "sip:",
  "sips:",
  "tftp:",
  "btspp://",
  "btl2cap://",
  "btgoep://",
  "tcpobex://",
  "irdaobex://",
  "file://",
  "urn:epc:id:",
  "urn:epc:tag:",
  "urn:epc:pat:",
  "urn:epc:raw:",
  "urn:epc:",
  "urn:nfc:",
];

function encoded(value: string): number[] {
  return Array.from(new TextEncoder().encode(value));
}

function decoded(bytes: number[], encoding: string): string | null {
  try {
    return new TextDecoder(encoding).decode(Uint8Array.from(bytes));
  } catch {
    return null;
  }
}

export function ndefUriRecord(url: string): NdefRecord {
  const prefixes: [string, number][] = [
    ["https://www.", 0x02],
    ["http://www.", 0x01],
    ["https://", 0x04],
    ["http://", 0x03],
  ];
  const hit = prefixes.find(([prefix]) => url.startsWith(prefix));
  const rest = hit ? url.slice(hit[0].length) : url;
  return {
    tnf: 0x01,
    type: [0x55],
    id: [],
    payload: [hit?.[1] ?? 0x00, ...encoded(rest)],
  };
}

export function ndefTextRecord(text: string, lang = "fr"): NdefRecord {
  const language = encoded(lang).slice(0, 63);
  return {
    tnf: 0x01,
    type: [0x54],
    id: [],
    payload: [language.length & 0x3f, ...language, ...encoded(text)],
  };
}

export function toolRecord(toolId: string): NdefRecord {
  return ndefTextRecord(`${TOOL_PREFIX}${toolId}`);
}

export function decodeTextPayload(payload: number[]): string | null {
  if (payload.length === 0) return null;
  const status = payload[0] ?? 0;
  const langLength = status & 0x3f;
  const start = 1 + langLength;
  if (start > payload.length) return null;
  const utf16 = (status & 0x80) !== 0;
  return decoded(payload.slice(start), utf16 ? "utf-16be" : "utf-8");
}

export function decodeUriPayload(payload: number[]): string | null {
  if (payload.length === 0) return null;
  const code = payload[0] ?? 0;
  const rest = decoded(payload.slice(1), "utf-8");
  if (rest === null) return null;
  return (URI_PREFIXES[code] ?? "") + rest;
}

function isWellKnown(record: NdefRecord, type: number): boolean {
  return record.tnf === 0x01 && record.type.length === 1 && record.type[0] === type;
}

export function asRecords(message: unknown): NdefRecord[] {
  if (!Array.isArray(message)) return [];
  const records: NdefRecord[] = [];
  for (const item of message) {
    if (!item || typeof item !== "object") continue;
    const record = item as { tnf?: unknown; type?: unknown; id?: unknown; payload?: unknown };
    if (typeof record.tnf !== "number" || !Array.isArray(record.payload)) continue;
    records.push({
      tnf: record.tnf,
      type: Array.isArray(record.type) ? record.type.map((byte) => Number(byte) & 0xff) : [],
      id: Array.isArray(record.id) ? record.id.map((byte) => Number(byte) & 0xff) : [],
      payload: record.payload.map((byte) => Number(byte) & 0xff),
    });
  }
  return records;
}

export function tagKey(id: ArrayLike<number> | undefined, records: NdefRecord[]): string {
  if (id && id.length > 0) {
    return Array.from(id, (byte) => (Number(byte) & 0xff).toString(16).padStart(2, "0")).join("");
  }
  const payload = records.map((record) => record.payload.join(".")).join("/");
  return payload || "sans-id";
}

export function tagIsLocked(tag: { isWritable?: boolean | null; ndefMessage?: unknown[] | null }): boolean {
  return tag.isWritable === false && (tag.ndefMessage?.length ?? 0) > 0;
}

export function toolIdFromRecords(records: NdefRecord[]): string | null {
  for (const record of records) {
    if (!isWellKnown(record, 0x54)) continue;
    const text = decodeTextPayload(record.payload);
    if (!text?.startsWith(TOOL_PREFIX)) continue;
    const id = text.slice(TOOL_PREFIX.length).trim();
    if (id) return id;
  }
  return null;
}

export function googleReviewUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:") return null;
      if (url.origin !== "https://search.google.com" || url.pathname !== "/local/writereview") return null;
      const placeId = url.searchParams.get("placeid")?.trim() ?? "";
      if (!/^[A-Za-z0-9_-]{6,}$/.test(placeId)) return null;
      return `https://search.google.com/local/writereview?placeid=${placeId}`;
    } catch {
      return null;
    }
  }
  if (!/^[A-Za-z0-9_-]{6,}$/.test(value)) return null;
  return `https://search.google.com/local/writereview?placeid=${value}`;
}

export function manualHttpUrl(input: string): string | null {
  const value = input.trim();
  if (!value || value.length > 500) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function badgeText(input: string): string | null {
  const value = input.replace(/\s+/g, " ").trim();
  if (!value || value.length > 180) return null;
  if (value.startsWith(TOOL_PREFIX)) return null;
  return value;
}

export type WriteFailure = "locked" | "incompatible" | "error";

export function writeFailure(error: unknown): WriteFailure {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/read-?only|locked|protected|verrou/i.test(message)) return "locked";
  if (/format|incompatible|unsupported|not supported/i.test(message)) return "incompatible";
  return "error";
}
