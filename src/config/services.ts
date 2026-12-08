import { estimateFor } from "./estimates";
import type { CarePlan, ServiceFamily } from "../types/service";

/** Repères à ajuster. Ce ne sont pas des tarifs contractuels. */
export const serviceFamilies: ServiceFamily[] = [
  {
    id: "interieurs",
    slug: "entretien-interieurs",
    title: "Intérieurs",
    seoTitle: "Entretien des intérieurs",
    seoDescription:
      "Entretien des surfaces d'une résidence secondaire : sols, aspiration et dépoussiérage, estimé selon la surface habitable.",
    summary:
      "Sols lavés, pièces aspirées et poussière retirée, pour retrouver la maison prête.",
    lead:
      "Le passage intérieur remet les pièces de vie en ordre de surface : le sol est lavé, les tapis et recoins sont aspirés, la poussière est retirée des meubles et plinthes. On ne refait pas le linge, la cuisine ni le repassage.",
    includes: ["Lavage des sols", "Aspiration", "Dépoussiérage"],
    moments: [
      { title: "Les sols", text: "Lavage des surfaces dures et aspiration des tapis, paillassons et recoins." },
      { title: "La poussière", text: "Meubles, plinthes, rebords et objets laissés en place, sans ranger les affaires personnelles." },
      { title: "Ce qui reste dehors", text: "Linge, vaisselle du quotidien et intérieur des placards ne font pas partie du passage." },
    ],
    visual: {
      src: "",
      alt: "Pièce de vie d'une résidence, sols et surfaces entretenus",
    },
    ...estimateFor("interieurs"),
    sections: [
      {
        heading: "Ce qui change le temps du passage",
        paragraphs: [
          "À surface égale, un sol très encrassé ou une poussière accumulée après une longue fermeture demandent plus de temps qu'un entretien courant.",
          "La tranche indique un ordre de grandeur pour l'entretien des surfaces. Une reprise après travaux ou un dégât se chiffre à part.",
        ],
      },
    ],
  },
  {
    id: "vitres",
    slug: "vitres",
    title: "Vitres",
    seoTitle: "Nettoyage des vitres",
    seoDescription:
      "Vitres et baies d'une résidence secondaire, lavées dedans et dehors lorsque l'accès est sûr, selon la surface vitrée.",
    summary: "Vitres, baies et encadrements, dedans comme dehors lorsque l'accès est sûr.",
    lead:
      "Le passage rend les vitrages lisibles : faces intérieures, faces extérieures accessibles, encadrements et rails. On s'arrête là où l'accès n'est plus sûr, et on le signale.",
    includes: ["Fenêtres et baies", "Encadrements", "Vérandas accessibles"],
    moments: [
      { title: "Dedans", text: "Faces intérieures, petits bois accessibles et traces de saison." },
      { title: "Dehors", text: "Faces extérieures et encadrements quand on peut les atteindre sans risque." },
      { title: "Ce qui est signalé", text: "Un châssis trop haut ou une véranda inaccessible est noté, pas improvisé." },
    ],
    visual: {
      src: "",
      alt: "Baies vitrées d'une résidence secondaire",
    },
    ...estimateFor("vitres"),
    sections: [
      {
        heading: "Ce qui change le temps du passage",
        paragraphs: [
          "La hauteur, les petits bois et un accès qui demande une nacelle ou un second passage ne tiennent pas dans la même tranche qu'une baie de plain-pied.",
          "Seuls les vitrages accessibles en sécurité sont inclus. Un châssis hors d'atteinte est signalé, pas improvisé.",
        ],
      },
    ],
  },
  {
    id: "terrasses",
    slug: "terrasses-et-exterieurs",
    title: "Terrasses extérieures",
    seoTitle: "Entretien des terrasses extérieures",
    seoDescription:
      "Terrasses, balcons et allées d'une résidence secondaire, lavés et dégagés selon la surface extérieure.",
    summary: "Terrasses, balcons, allées et mobilier d'extérieur remis en ordre.",
    lead:
      "Le passage dégage la terrasse et les abords immédiats : feuilles, sable, mobilier essuyé, sol lavé. Le bois très gris ou une façade entière ne sont pas compris.",
    includes: ["Sols extérieurs", "Mobilier", "Abords immédiats"],
    moments: [
      { title: "Le sol", text: "Balayage puis lavage de la terrasse, du balcon et des allées concernées." },
      { title: "Le mobilier", text: "Table, chaises et coussins laissés sur place sont dépoussiérés ou essuyés." },
      { title: "Les limites", text: "Démoussage lourd, toiture et façade haute pression se chiffrent à part." },
    ],
    visual: {
      src: "",
      alt: "Terrasse et abords d'une résidence secondaire",
    },
    ...estimateFor("terrasses"),
    sections: [
      {
        heading: "Ce qui change le temps du passage",
        paragraphs: [
          "Un bois à dégriser, une pierre très encrassée ou un mobilier nombreux prennent plus de temps qu'un balayage et un lavage d'entretien.",
          "Le démoussage lourd, le traitement de toiture et le nettoyage haute pression d'une façade ne font pas partie de ce passage.",
        ],
      },
    ],
  },
  {
    id: "jardins",
    slug: "jardins-et-espaces-verts",
    title: "Jardins et espaces verts",
    seoTitle: "Entretien des jardins",
    seoDescription:
      "Tonte, feuilles et taille légère d'un jardin de résidence secondaire, selon la surface entretenue.",
    summary: "Tonte, taille légère, feuilles et abords, pour un jardin tenable au retour.",
    lead:
      "Le passage garde le jardin praticable entre deux séjours : pelouse, bordures, feuilles et petite taille. Les bois, friches et arbres à élaguer restent en dehors.",
    includes: ["Tonte et bordures", "Feuilles", "Taille légère"],
    moments: [
      { title: "La pelouse", text: "Tonte et finition des bordures sur la surface enherbée convenue." },
      { title: "Les feuilles", text: "Ramassage des feuilles et dégagement des abords immédiats de la maison." },
      { title: "La taille légère", text: "Haies basses et arbustes accessibles. L'élagage et l'abattage sont un autre chantier." },
    ],
    visual: {
      src: "",
      alt: "Jardin entretenu d'une résidence secondaire",
    },
    ...estimateFor("jardins"),
    sections: [
      {
        heading: "Ce qui change le temps du passage",
        paragraphs: [
          "Une pelouse haute après plusieurs semaines, un terrain en pente ou une haie à reprendre font glisser le passage vers le haut de la tranche.",
          "L'élagage, l'abattage, la création de massifs et l'évacuation de déchets verts en volume sortent de ce repère.",
        ],
      },
    ],
  },
  {
    id: "ouverture",
    slug: "ouverture-fermeture-controle",
    title: "Visite de contrôle",
    seoTitle: "Visite de contrôle",
    seoDescription:
      "Contrôle de l'état général du terrain et de l'intérieur d'une résidence secondaire, avec aération et repérage de ce qu'il faudrait remettre en état.",
    summary: "Un regard sur le terrain et l'intérieur, utile lorsque vous ne venez pas régulièrement.",
    lead:
      "La visite contrôle l'état général du terrain et du logement : aération, vérification que tout va bien, et repérage de ce qu'il faudrait remettre en état. Rien n'est réparé pendant ce passage.",
    includes: ["Terrain et intérieur", "Aération", "Repérage"],
    moments: [
      { title: "Le tour du bien", text: "Abords, accès et pièces : un regard d'ensemble, sans travaux." },
      { title: "L'aération", text: "La maison est ouverte le temps du contrôle, puis refermée." },
      { title: "Ce qui est noté", text: "Ce qui va bien, et ce qui demanderait un passage à part." },
    ],
    visual: {
      src: "",
      alt: "Accès d'une résidence secondaire lors d'une ouverture de saison",
    },
    ...estimateFor("ouverture"),
    sections: [
      {
        heading: "Ce qui change le temps du passage",
        paragraphs: [
          "Une fermeture complète, avec volets, eau et inventaire des accès, prend plus de temps qu'un contrôle visuel entre deux séjours.",
          "Toute remise en état constatée pendant la visite est décrite, puis chiffrée à part si vous souhaitez qu'elle soit faite.",
        ],
      },
    ],
  },
];

export const carePlans: CarePlan[] = [
  {
    id: "ponctuel",
    title: "Ponctuelle",
    horizon: "Un passage",
    summary: "Une intervention choisie, quand la maison en a besoin, sans engagement sur l'année.",
    points: [
      "Avant un séjour ou après une longue fermeture",
      "Intérieur, vitres, terrasse ou jardin, selon le besoin",
      "La date se cale avec vous",
    ],
    priceNote: "",
  },
  {
    id: "annuel",
    title: "Accompagnement annuel",
    horizon: "L'année",
    summary: "Les passages sont prévus surtout au printemps et à l'automne.",
    points: [
      "Printemps et automne : les interventions principales",
      "Été et hiver : pas de passage prévu, la maison reste au repos",
      "Le même suivi d'une saison à l'autre",
    ],
    priceNote: "L'été et l'hiver ne sont pas des saisons d'intervention, sauf accord écrit pour un passage exceptionnel.",
  },
];

export function servicePath(service: Pick<ServiceFamily, "slug">) {
  return `/prestations/${service.slug}`;
}

export function serviceBySlug(slug: string) {
  return serviceFamilies.find((service) => service.slug === slug);
}
