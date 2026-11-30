import type { CarePlan, ServiceFamily } from "../types/service";

/** Repères à ajuster. Ce ne sont pas des tarifs contractuels. */
export const serviceFamilies: ServiceFamily[] = [
  {
    id: "interieurs",
    title: "Intérieurs",
    summary:
      "Ménage, cuisine, sanitaires, linge et remise en état entre deux séjours.",
    includes: ["Pièces de vie", "Cuisine et sanitaires", "Linge de lit et de toilette"],
    price: {
      label: "Repère indicatif",
      range: "160 – 480 €",
      unit: "par intervention",
      note: "Selon la surface et l'état du logement.",
    },
  },
  {
    id: "vitres",
    title: "Vitres",
    summary: "Vitres, baies et encadrements, dedans comme dehors lorsque l'accès est sûr.",
    includes: ["Fenêtres et baies", "Encadrements", "Vérandas accessibles"],
    price: {
      label: "Repère indicatif",
      range: "70 – 240 €",
      unit: "par passage",
      note: "Selon le nombre d'ouvertures et la hauteur.",
    },
  },
  {
    id: "terrasses",
    title: "Terrasses et extérieurs",
    summary: "Terrasses, balcons, allées et mobilier d'extérieur.",
    includes: ["Sols extérieurs", "Mobilier", "Abords immédiats"],
    price: {
      label: "Repère indicatif",
      range: "90 – 320 €",
      unit: "par intervention",
      note: "Selon la surface et le revêtement.",
    },
  },
  {
    id: "jardins",
    title: "Jardins et espaces verts",
    summary: "Tonte, taille légère, feuilles, contrôle d'arrosage et abords.",
    includes: ["Tonte et bordures", "Feuilles", "Taille légère"],
    price: {
      label: "Repère indicatif",
      range: "80 – 260 €",
      unit: "par passage",
      note: "Hors élagage lourd et création de jardin.",
    },
  },
  {
    id: "ouverture",
    title: "Ouverture, fermeture et contrôle",
    summary: "Ouverture de saison, fermeture, relevé visuel et court compte-rendu.",
    includes: ["Ouverture ou fermeture", "Contrôle visuel", "Compte-rendu"],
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
    priceNote: "Chiffré à partir des repères ci-dessus, puis confirmé par devis.",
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
