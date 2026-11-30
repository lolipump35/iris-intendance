export interface VideoItem {
  id: string;
  title: string;
  caption: string;
  /** Passez à true et renseignez la source pour afficher le lecteur. */
  enabled: boolean;
  source:
    | { provider: "youtube" | "vimeo"; id: string }
    | { provider: "external"; url: string };
}
