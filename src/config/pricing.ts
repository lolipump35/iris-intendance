/**
 * Tarifs indicatifs du simulateur de devis.
 * Tous les montants sont en euros TTC, avant avantage fiscal.
 * Ajuster ces constantes : le calcul les lit telles quelles.
 */
export const pricing = {
  originLabel: "Concarneau",
  /** Adresse envoyée à Distance Matrix comme point de départ. */
  originAddress: "Concarneau, France",

  /** Part du montant éligible restant à charge après l'avantage SAP. 0,5 = crédit de 50 %. */
  sapRate: 0.5,

  /**
   * Nombre de passages retenus pour l'accompagnement annuel :
   * un au printemps, un à l'automne. L'été et l'hiver ne sont pas comptés.
   */
  annualPassages: 2,
  /** Remise du suivi annuel, uniquement sur le premier passage. */
  firstPassageDiscount: 0.1,

  /** Coefficient du pack. 1 = même somme que les prestations séparées. */
  packFactor: 1,

  services: {
    interieurs: {
      title: "Intérieurs",
      /** Éligible au service à la personne lorsque les conditions fiscales sont réunies. */
      sap: true,
      /** Mise en route d'un passage, puis prix au m² habitable. */
      base: 70,
      perUnit: 1.5,
      unitLabel: "m²",
      min: 20,
      max: 600,
      step: 5,
      fallback: 80,
      presets: [40, 80, 140, 250],
    },
    vitres: {
      title: "Vitres",
      sap: true,
      /** Une vitre = une surface vitrée entière, intérieur et extérieur. */
      base: 40,
      perUnit: 11,
      /** Majoration par vitre difficile d'accès ou en hauteur (temps et matériel). */
      heightExtra: 8,
      unitLabel: "vitre",
      min: 1,
      max: 60,
      step: 1,
      fallback: 10,
      presets: [6, 12, 20, 30],
    },
    terrasses: {
      title: "Terrasses extérieures",
      /** Lavage de terrasse : non retenu comme service à la personne. */
      sap: false,
      base: 55,
      perUnit: 1.55,
      unitLabel: "m²",
      min: 10,
      max: 500,
      step: 5,
      fallback: 40,
      presets: [20, 40, 80, 150],
    },
    jardins: {
      title: "Jardins et espaces verts",
      /** Petit jardinage au domicile : éligible dans la limite des travaux admis. */
      sap: true,
      /**
       * Ancien repère au m², conservé si un devis n'envoie que `jardinM2`.
       * Le tunnel détaille tonte, haie et arbustes ci-dessous.
       */
      base: 45,
      perUnit: 1.05,
      unitLabel: "m²",
      min: 0,
      max: 2000,
      step: 10,
      fallback: 0,
      presets: [80, 150, 300, 600],
      lawn: {
        /** Forfait de mise en route, uniquement si une surface est saisie. */
        base: 30,
        perM2: 0.9,
        /** Gazon haut : le temps de coupe n'est pas celui d'un entretien régulier. */
        overgrownFactor: 1.65,
      },
      hedge: {
        /** Euros par mètre linéaire, avant la hauteur et le nombre de côtés. */
        perMeter: 3,
        /** Supplément par mètre de hauteur, pour chaque mètre linéaire. */
        perMeterOfHeight: 2,
      },
      shrubs: {
        perShrub: 12,
        /** Hauteur comprise dans le prix d'un arbuste. Au-delà, supplément au mètre. */
        includedHeight: 1,
        perExtraMeter: 6,
      },
    },
    ouverture: {
      title: "Visite de contrôle",
      /** Visite de contrôle : non éligible au service à la personne. Le forfait est `base`. */
      sap: false,
      base: 120,
      perUnit: 0,
      unitLabel: "visite",
      min: 1,
      max: 40,
      step: 1,
      fallback: 6,
      presets: [4, 8, 12, 20],
    },
  },

  /**
   * Évacuation des déchets verts, uniquement si le client ne les garde pas sur place.
   * Trois parts : dépôt en déchèterie, temps de manutention et de trajet, usure du matériel.
   */
  waste: {
    laborPerHour: 34,
    /** Aller-retour local vers la déchèterie du bassin de Concarneau, distinct du trajet client. */
    tipRoundTripKm: 12,
    volumes: {
      leger: {
        label: "Tonte légère",
        /** Dépôt / traitement, petit volume. */
        deposit: 8,
        /** Chargement, route vers la déchèterie, déchargement. */
        minutes: 30,
        /** Usure tondeuse, souffleur, bac. */
        wear: 6,
      },
      moyen: {
        label: "Volume moyen",
        deposit: 18,
        minutes: 50,
        wear: 12,
      },
      important: {
        label: "Taille et branchages",
        deposit: 36,
        minutes: 80,
        /** Usure taille-haie, débroussailleuse, remorque. */
        wear: 22,
      },
    },
  },

  /**
   * Déplacement aller-retour depuis Concarneau.
   * perKm couvre carburant et usure du véhicule sur la route.
   * perHour couvre le temps de conduite.
   */
  travel: {
    perKm: 0.55,
    perHour: 28,
    minimum: 12,
    /** Vitesse retenue quand seule la distance est connue. */
    assumedKmh: 48,
    /** Ordre de grandeur si la commune n'est pas reconnue et que Google ne répond pas. */
    unknownKm: 35,
  },

  /**
   * Sortie du véhicule utilitaire et usure du matériel emporté.
   * La base part à chaque passage ; chaque prestation ajoute son matériel.
   */
  vehicle: {
    base: 30,
    byService: {
      interieurs: 4,
      vitres: 5,
      terrasses: 8,
      jardins: 14,
      ouverture: 3,
    },
    /** Échelles si des vitres sont en hauteur. */
    heightAccess: 12,
  },
} as const;

export type ServiceId = keyof typeof pricing.services;
export type WasteVolume = keyof typeof pricing.waste.volumes;

export const serviceIds = Object.keys(pricing.services) as ServiceId[];
