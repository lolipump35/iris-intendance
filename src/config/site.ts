/**
 * Identité, URL publique et coordonnées.
 * `PUBLIC_SITE_URL` (voir .env.example) remplace `url` au build et en production.
 */
export const site = {
  name: "Iris",
  tagline: "Intendance des résidents secondaires",
  description:
    "Iris veille sur les résidences secondaires : intérieurs, vitres, terrasses, jardins, ouvertures et fermetures. Toute estimation en ligne est indicative et non contractuelle.",
  url: import.meta.env.PUBLIC_SITE_URL || "https://iris-intendance.fr",
  locale: "fr-FR",
  email: "bonjour@example.com",
  phoneDisplay: "",
  phoneHref: "",
} as const;

export function absoluteUrl(path: string) {
  return new URL(path, site.url).href;
}

export const disclaimerLead = "Estimation indicative, non contractuelle.";

export const disclaimerBody =
  "Le montant est affiné selon le logement, son état et les besoins réels, puis confirmé par un devis avant intervention.";
