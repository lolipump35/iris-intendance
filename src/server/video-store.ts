import stored from "../data/arrival-video.json";
import { cleanPlaybackId, cleanPosterUrl, type ArrivalVideoSettings } from "../lib/arrival-video";

let current: ArrivalVideoSettings = {
  playbackId: cleanPlaybackId(stored.playbackId) ?? "",
  poster: cleanPosterUrl(stored.poster) ?? "",
};

type VideoIo = {
  read: (path: string) => Promise<string>;
  write: (path: string, body: string) => Promise<void>;
};

let io: VideoIo | null = null;

/** Branché par le serveur Node. Le Worker n'a pas de disque et reste en mémoire. */
export function setArrivalVideoIo(next: VideoIo): void {
  io = next;
}

function sourceFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/src/data/arrival-video.json`;
}

export function readArrivalVideo(): ArrivalVideoSettings {
  return { ...current };
}

export async function loadArrivalVideoFromDisk(): Promise<void> {
  const path = sourceFile();
  if (!path || !io) return;
  try {
    const raw = JSON.parse(await io.read(path)) as Partial<ArrivalVideoSettings>;
    const playbackId = cleanPlaybackId(raw.playbackId ?? "");
    const poster = cleanPosterUrl(raw.poster ?? "");
    if (playbackId === null || poster === null) return;
    current = { playbackId, poster };
  } catch {
    /* Le fichier embarqué reste la valeur de repli. */
  }
}

export async function writeArrivalVideo(next: ArrivalVideoSettings): Promise<{ persisted: boolean }> {
  current = { ...next };
  const path = sourceFile();
  if (!path || !io) return { persisted: false };
  try {
    await io.write(path, `${JSON.stringify(current, null, 2)}\n`);
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}
