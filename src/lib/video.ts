import type { VideoItem } from "../types/media";

const youtubeId = /^[a-zA-Z0-9_-]{6,64}$/;
const vimeoId = /^\d{6,12}$/;

/** Retourne l'URL du lecteur, ou null si la vidéo n'est pas activée. */
export function videoEmbedUrl(item: VideoItem): string | null {
  if (!item.enabled) return null;
  const { source } = item;

  if (source.provider === "youtube") {
    if (!youtubeId.test(source.id)) return null;
    return `https://www.youtube-nocookie.com/embed/${source.id}?rel=0`;
  }

  if (source.provider === "vimeo") {
    if (!vimeoId.test(source.id)) return null;
    return `https://player.vimeo.com/video/${source.id}`;
  }

  try {
    const url = new URL(source.url);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}
