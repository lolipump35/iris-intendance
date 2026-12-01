import stored from "../data/service-visuals.json";
import { cleanPosterUrl } from "../lib/arrival-video";

export interface ImageSettings {
  src: string;
  alt: string;
  x: number;
  y: number;
  scale: number;
}

type ImageIo = {
  read: (path: string) => Promise<string>;
  write: (path: string, body: string) => Promise<void>;
};

let current: Record<string, ImageSettings> = {};
let io: ImageIo | null = null;
let writeBytes: ((relative: string, data: Uint8Array) => Promise<void>) | null = null;

for (const [id, value] of Object.entries(stored as Record<string, Partial<ImageSettings>>)) {
  const next = normalizeImage(id, value);
  if (next) current[id] = next;
}

export function setImageIo(next: ImageIo): void {
  io = next;
}

export function setPublicFileWriter(next: (relative: string, data: Uint8Array) => Promise<void>): void {
  writeBytes = next;
}

function sourceFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/src/data/service-visuals.json`;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function normalizeImage(id: string, value: Partial<ImageSettings>): ImageSettings | null {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  const src = cleanPosterUrl(value.src ?? "");
  if (src === null) return null;
  const alt = String(value.alt ?? "").trim().slice(0, 180);
  return {
    src,
    alt,
    x: clamp(value.x, 0, 100, 50),
    y: clamp(value.y, 0, 100, 50),
    scale: clamp(value.scale, 1, 3, 1),
  };
}

export function readImages(): Record<string, ImageSettings> {
  return structuredClone(current);
}

export async function loadImagesFromDisk(): Promise<void> {
  const path = sourceFile();
  if (!path || !io) return;
  try {
    const parsed = JSON.parse(await io.read(path)) as Record<string, Partial<ImageSettings>>;
    const next: Record<string, ImageSettings> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const image = normalizeImage(id, value);
      if (image) next[id] = image;
    }
    current = next;
  } catch {
    /* Le fichier embarqué reste la valeur de repli. */
  }
}

export async function writeImage(id: string, value: ImageSettings): Promise<{ persisted: boolean }> {
  current = { ...current, [id]: value };
  const path = sourceFile();
  if (!path || !io) return { persisted: false };
  try {
    await io.write(path, `${JSON.stringify(current, null, 2)}\n`);
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}

export async function saveUploadedImage(dataUrl: string): Promise<string | null> {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match || !writeBytes) return null;
  const bytes = Uint8Array.from(atob(match[2].replace(/\s/g, "")), (char) => char.charCodeAt(0));
  if (bytes.byteLength === 0 || bytes.byteLength > 4_000_000) return null;
  const extension = match[1] === "jpeg" ? "jpg" : match[1];
  const name = `medias/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  await writeBytes(`public/${name}`, bytes);
  return `/${name}`;
}
