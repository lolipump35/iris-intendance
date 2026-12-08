import stored from "../data/arrival-video.json";
import type { VideoItem } from "../types/media";

/**
 * Vidéos de la page d'accueil.
 * YouTube ou Vimeo : `enabled: true` et l'identifiant.
 * Fichier ou flux externe : `{ provider: "external", url: "https://..." }`.
 *
 * Exemple :
 * { id: "film", title: "Le geste Iris", caption: "Un passage type.", enabled: true,
 *   source: { provider: "youtube", id: "xxxxxxxxxxx" } }
 */
export const videos: VideoItem[] = [
  {
    id: "presentation",
    title: "Iris, en images",
    caption: "L'activité, les lieux et la façon dont un passage se prépare.",
    enabled: false,
    source: { provider: "youtube", id: "" },
  },
  {
    id: "savoir-faire",
    title: "Un passage type",
    caption: "De l'arrivée dans la résidence jusqu'à la maison prête à vous accueillir.",
    enabled: false,
    source: { provider: "vimeo", id: "" },
  },
];

/**
 * Vidéo publique en tête de la page d'accueil.
 * `playbackId` et `poster` viennent de `src/data/arrival-video.json`.
 * L'administrateur les modifie depuis le mode édition. Aucun jeton Mux n'est requis.
 */
export const arrivalVideo = {
  playbackId: stored.playbackId,
  poster: stored.poster,
  title: "Votre propriété prête pour chacun de vos séjours.",
  caption: "Intérieur et extérieur prêts à votre arrivée en toute sérénité.",
  posterTime: undefined as number | undefined,
};
