import type { CarePlan, ServiceFamily } from "../types/service";

/** Repères à ajuster. Ce ne sont pas des tarifs contractuels. */
export const serviceFamilies: ServiceFamily[] = [
  {
    id: "interieurs",
    slug: "entretien-interieurs",
    title: "Intérieurs",
    seoTitle: "Entretien des intérieurs",
    seoDescription:
      "Entretien des surfaces d'une résidence secondaire : lavage des sols, aspiration et dépoussiérage, de 160 à 480 € selon la surface habitable, avant devis.",
    summary:
      "Entretien des surfaces : lavage des sols, aspiration et dépoussiérage des pièces de vie.",
    lead:
      "Le passage intérieur s'occupe des surfaces : sols lavés, sols aspirés et poussière retirée. La fourchette suit la surface habitable, puis l'état constaté sur place.",
    includes: ["Lavage des sols", "Aspiration", "Dépoussiérage"],
    visual: {
      src: "",
      alt: "Pièce de vie d'une résidence, sols et surfaces entretenus",
    },
    criterionLabel: "Surface habitable",
    bands: [
      { id: "jusqua-45", label: "Jusqu'à 45 m²", range: "160 – 230 €", low: 160, high: 230 },
      { id: "46-80", label: "De 46 à 80 m²", range: "210 – 320 €", low: 210, high: 320 },
      { id: "81-120", label: "De 81 à 120 m²", range: "290 – 400 €", low: 290, high: 400 },
      { id: "plus-120", label: "Plus de 120 m²", range: "360 – 480 €", low: 360, high: 480 },
    ],
    sections: [
      {
        heading: "Ce qui fait varier la fourchette",
        paragraphs: [
          "À surface égale, un sol très encrassé ou une poussière accumulée après une longue fermeture demandent plus de temps qu'un entretien courant.",
          "La tranche indique un ordre de grandeur pour l'entretien des surfaces. Une reprise après travaux ou un dégât sort de cette fourchette et se chiffre à part.",
        ],
      },
    ],
    price: {
      label: "Repère indicatif",
      range: "160 – 480 €",
      unit: "par intervention",
      note: "Selon la surface habitable et l'état du logement.",
    },
  },
  {
    id: "vitres",
    slug: "vitres",
    title: "Vitres",
    seoTitle: "Nettoyage des vitres",
    seoDescription:
      "Vitres et baies d'une résidence secondaire : fourchette indicative de 70 à 240 € selon la surface vitrée, avant devis.",
    summary: "Vitres, baies et encadrements, dedans comme dehors lorsque l'accès est sûr.",
    lead:
      "Le passage lave les vitrages accessibles sans risque, les baies et leurs encadrements. La fourchette suit la surface vitrée estimée, pas la surface du logement.",
    includes: ["Fenêtres et baies", "Encadrements", "Vérandas accessibles"],
    visual: {
      src: "",
      alt: "Baies vitrées d'une résidence secondaire",
    },
    criterionLabel: "Surface vitrée",
    bands: [
      { id: "jusqua-15", label: "Jusqu'à 15 m²", range: "70 – 110 €", low: 70, high: 110 },
      { id: "16-30", label: "De 16 à 30 m²", range: "100 – 160 €", low: 100, high: 160 },
      { id: "31-50", label: "De 31 à 50 m²", range: "150 – 210 €", low: 150, high: 210 },
      { id: "plus-50", label: "Plus de 50 m²", range: "190 – 240 €", low: 190, high: 240 },
    ],
    sections: [
      {
        heading: "Ce qui fait varier la fourchette",
        paragraphs: [
          "La hauteur, les petits bois et un accès qui demande une nacelle ou un second passage ne tiennent pas dans la même tranche qu'une baie de plain-pied.",
          "Seuls les vitrages accessibles en sécurité sont inclus. Un châssis hors d'atteinte est signalé, pas improvisé.",
        ],
      },
    ],
    price: {
      label: "Repère indicatif",
      range: "70 – 240 €",
      unit: "par passage",
      note: "Selon la surface vitrée, le nombre d'ouvertures et la hauteur.",
    },
  },
  {
    id: "terrasses",
    slug: "terrasses-et-exterieurs",
    title: "Terrasses et extérieurs",
    seoTitle: "Entretien des terrasses et extérieurs",
    seoDescription:
      "Terrasses, balcons et abords : fourchette indicative de 90 à 320 € selon la surface extérieure, avant devis.",
    summary: "Terrasses, balcons, allées et mobilier d'extérieur.",
    lead:
      "Le passage dégage les sols extérieurs, le mobilier et les abords immédiats de la maison. La fourchette suit la surface de terrasse et d'allées concernées.",
    includes: ["Sols extérieurs", "Mobilier", "Abords immédiats"],
    visual: {
      src: "",
      alt: "Terrasse et abords d'une résidence secondaire",
    },
    criterionLabel: "Surface de terrasse et d'allées",
    bands: [
      { id: "jusqua-20", label: "Jusqu'à 20 m²", range: "90 – 150 €", low: 90, high: 150 },
      { id: "21-40", label: "De 21 à 40 m²", range: "140 – 220 €", low: 140, high: 220 },
      { id: "41-70", label: "De 41 à 70 m²", range: "200 – 280 €", low: 200, high: 280 },
      { id: "plus-70", label: "Plus de 70 m²", range: "250 – 320 €", low: 250, high: 320 },
    ],
    sections: [
      {
        heading: "Ce qui fait varier la fourchette",
        paragraphs: [
          "Un bois à dégriser, une pierre très encrassée ou un mobilier nombreux prennent plus de temps qu'un balayage et un lavage d'entretien.",
          "Le démoussage lourd, le traitement de toiture et le nettoyage haute pression d'une façade ne font pas partie de cette fourchette.",
        ],
      },
    ],
    price: {
      label: "Repère indicatif",
      range: "90 – 320 €",
      unit: "par intervention",
      note: "Selon la surface extérieure et le revêtement.",
    },
  },
  {
    id: "jardins",
    slug: "jardins-et-espaces-verts",
    title: "Jardins et espaces verts",
    seoTitle: "Entretien des jardins",
    seoDescription:
      "Tonte et entretien courant d'un jardin de résidence secondaire : fourchette indicative de 80 à 260 € selon la surface, avant devis.",
    summary: "Tonte, taille légère, feuilles, contrôle d'arrosage et abords.",
    lead:
      "Le passage garde le jardin tenable entre deux séjours : tonte, bordures, feuilles et taille légère. La fourchette suit la surface enherbée et plantée, hors bois et friches.",
    includes: ["Tonte et bordures", "Feuilles", "Taille légère"],
    visual: {
      src: "",
      alt: "Jardin entretenu d'une résidence secondaire",
    },
    criterionLabel: "Surface du jardin entretenu",
    bands: [
      { id: "jusqua-200", label: "Jusqu'à 200 m²", range: "80 – 130 €", low: 80, high: 130 },
      { id: "201-500", label: "De 201 à 500 m²", range: "120 – 190 €", low: 120, high: 190 },
      { id: "501-1000", label: "De 501 à 1 000 m²", range: "170 – 230 €", low: 170, high: 230 },
      { id: "plus-1000", label: "Plus de 1 000 m²", range: "210 – 260 €", low: 210, high: 260 },
    ],
    sections: [
      {
        heading: "Ce qui fait varier la fourchette",
        paragraphs: [
          "Une pelouse haute après plusieurs semaines, un terrain en pente ou une haie à reprendre font glisser le passage vers le haut de la tranche.",
          "L'élagage, l'abattage, la création de massifs et l'évacuation de déchets verts en volume sortent de ce repère.",
        ],
      },
    ],
    price: {
      label: "Repère indicatif",
      range: "80 – 260 €",
      unit: "par passage",
      note: "Hors élagage lourd et création de jardin.",
    },
  },
  {
    id: "ouverture",
    slug: "ouverture-fermeture-controle",
    title: "Ouverture, fermeture et contrôle",
    seoTitle: "Ouverture, fermeture et contrôle",
    seoDescription:
      "Ouverture ou fermeture de saison et contrôle visuel : fourchette indicative de 90 à 210 € selon la surface du logement, avant devis.",
    summary: "Ouverture de saison, fermeture, relevé visuel et court compte-rendu.",
    lead:
      "La visite ouvre ou ferme la maison, contrôle l'eau, l'électricité et les accès, puis laisse un court compte-rendu. La fourchette suit la surface du logement parcouru.",
    includes: ["Ouverture ou fermeture", "Contrôle visuel", "Compte-rendu"],
    visual: {
      src: "",
      alt: "Accès d'une résidence secondaire lors d'une ouverture de saison",
    },
    criterionLabel: "Surface du logement",
    bands: [
      { id: "jusqua-60", label: "Jusqu'à 60 m²", range: "90 – 130 €", low: 90, high: 130 },
      { id: "61-110", label: "De 61 à 110 m²", range: "120 – 170 €", low: 120, high: 170 },
      { id: "plus-110", label: "Plus de 110 m²", range: "155 – 210 €", low: 155, high: 210 },
    ],
    sections: [
      {
        heading: "Ce qui fait varier la fourchette",
        paragraphs: [
          "Une fermeture complète, avec volets, eau et inventaire des accès, prend plus de temps qu'un contrôle visuel entre deux séjours.",
          "Toute remise en état constatée pendant la visite est décrite, puis chiffrée à part si vous souhaitez qu'elle soit faite.",
        ],
      },
    ],
    price: {
      label: "Repère indicatif",
      range: "90 – 210 €",
      unit: "par visite",
      note: "Un travail qui dépasse le contrôle fait l'objet d'un devis.",
    },
  },
];

export const carePlans: CarePlan[] = [
  {
    id: "ponctuel",
    title: "Passage ponctuel",
    horizon: "Sans engagement",
    summary: "Une intervention ciblée, quand la maison en a besoin.",
    points: [
      "Remise en état avant un séjour",
      "Grand nettoyage, vitres ou jardin isolé",
      "Date choisie ensemble",
    ],
    priceNote: "Chiffré à partir de la fourchette de la prestation, puis confirmé par devis.",
  },
  {
    id: "annuel",
    title: "Accompagnement annuel",
    horizon: "12 mois",
    summary: "Des visites prévues sur l'année, au rythme de vos séjours.",
    points: [
      "Calendrier convenu à l'avance",
      "Même interlocuteur d'une visite à l'autre",
      "Ajustements possibles en cours d'année",
    ],
    priceNote: "Forfait étudié selon le nombre de passages. Rien n'est dû avant le devis.",
  },
  {
    id: "bisannuel",
    title: "Formule deux saisons",
    horizon: "24 mois",
    summary: "Le même suivi, avec une visibilité sur deux ans.",
    points: [
      "Rythme stable sur deux saisons",
      "Ouvertures et fermetures incluses dans le plan",
      "Priorité de planification",
    ],
    priceNote: "Montant indicatif revu si le logement ou le rythme change.",
  },
];

export function servicePath(service: Pick<ServiceFamily, "slug">) {
  return `/prestations/${service.slug}`;
}

export function serviceBySlug(slug: string) {
  return serviceFamilies.find((service) => service.slug === slug);
}
