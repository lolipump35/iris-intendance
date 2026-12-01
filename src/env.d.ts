/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SITE_URL?: string;
}

interface Window {
  __irisApplyArrivalVideo?: (next: { playbackId: string; poster: string }) => void | Promise<void>;
  __irisMediaEditor?: () => void;
}

declare namespace astroHTML.JSX {
  interface IntrinsicElements {
    "mux-player": astroHTML.JSX.HTMLAttributes & {
      "playback-id"?: string;
      "stream-type"?: "on-demand" | "live" | "ll-live";
      "thumbnail-time"?: string | number;
      poster?: string;
      "metadata-video-title"?: string;
      "accent-color"?: string;
      playsinline?: boolean;
    };
  }
}
