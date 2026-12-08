/**
 * Estimations indicatives d'un passage, hors options (démoussage, élagage, remise en état).
 * Chaque couple [bas, haut] est en euros TTC, avant avantage fiscal.
 * Ajuster ces constantes pour affiner les tarifs.
 */
export const SAP_RATE = 0.5;

export const surfaceSteps = [
  { id: "0-50", label: "Jusqu'à 50 m²" },
  { id: "50-100", label: "De 50 à 100 m²" },
  { id: "100-200", label: "De 100 à 200 m²" },
  { id: "200-plus", label: "200 m² et plus" },
] as const;

type BandMoney = readonly [low: number, high: number];

export const serviceRates = {
  interieurs: {
    /** Ménage du logement : éligible au service à la personne lorsque les conditions fiscales sont réunies. */
    sap: true,
    surface: "Surface habitable",
    unit: "par passage",
    note: "Au-delà de 200 m², le passage se cale sur le bien réel. Il n'est pas plafonné à 200 m².",
    bands: [
      [110, 160],
      [160, 240],
      [240, 360],
      [360, 520],
    ] as const satisfies readonly BandMoney[],
  },
  vitres: {
    /** Lavage des vitres au domicile : éligible au service à la personne lorsque les conditions fiscales sont réunies. */
    sap: true,
    surface: "Surface vitrée",
    unit: "par passage",
    note: "La surface vitrée n'est pas la surface du logement. Au-delà de 200 m² vitrés, le passage est chiffré sur place.",
    bands: [
      [70, 110],
      [110, 170],
      [170, 250],
      [250, 380],
    ] as const satisfies readonly BandMoney[],
  },
  terrasses: {
    /** Lavage de terrasse et d'abords : non retenu ici comme service à la personne. */
    sap: false,
    surface: "Surface de terrasse et d'allées",
    unit: "par passage",
    note: "Un bois très encrassé ou un grand linéaire d'allées se situe vers le haut de la tranche, puis au-delà sur mesure.",
    bands: [
      [90, 140],
      [140, 210],
      [210, 320],
      [320, 480],
    ] as const satisfies readonly BandMoney[],
  },
  jardins: {
    /** Petit jardinage au domicile : éligible au service à la personne dans la limite des travaux admis. */
    sap: true,
    surface: "Surface entretenue",
    unit: "par passage",
    note: "Tonte et taille légère seulement. L'élagage et l'abattage sortent de ces montants. Au-delà de 200 m², le passage suit le terrain réel.",
    bands: [
      [80, 120],
      [120, 180],
      [180, 260],
      [260, 400],
    ] as const satisfies readonly BandMoney[],
  },
  ouverture: {
    /** Ouverture, fermeture et contrôle : gestion du bien, non éligible au service à la personne. */
    sap: false,
    surface: "Surface du logement",
    unit: "par visite",
    note: "Une grande maison ou une fermeture complète avec volets et relevés se situe vers le haut, puis au-delà sur mesure.",
    bands: [
      [90, 130],
      [130, 180],
      [180, 250],
      [250, 360],
    ] as const satisfies readonly BandMoney[],
  },
} as const;

export type ServiceRateId = keyof typeof serviceRates;

function euro(value: number) {
  return value.toLocaleString("fr-FR");
}

export function estimateFor(id: ServiceRateId) {
  const rate = serviceRates[id];
  const bands = surfaceSteps.map((step, index) => {
    const [low, high] = rate.bands[index];
    return {
      id: step.id,
      label: step.label,
      low,
      high,
      range: `${euro(low)} – ${euro(high)} €`,
    };
  });
  const low = bands[0].low;
  const high = bands[bands.length - 1].high;
  return {
    sapEligible: rate.sap,
    criterionLabel: rate.surface,
    bands,
    price: {
      label: "Estimation indicative",
      range: `${euro(low)} – ${euro(high)} €`,
      unit: rate.unit,
      note: rate.note,
    },
  };
}

export function afterSap(amount: number) {
  return Math.round(amount * (1 - SAP_RATE));
}
