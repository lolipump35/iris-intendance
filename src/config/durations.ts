/**
 * Hypothèses de durée, à corriger avec les temps réellement constatés sur le terrain.
 * Ce ne sont pas des mesures. Les prix restent dans `pricing.ts`.
 * Le trajet et l'évacuation réutilisent les minutes déjà calculées pour le devis.
 */
export const durations = {
  /** Sortie, chargement et rangement, une seule fois par passage. */
  gearMinutes: 15,
  interieurs: {
    setupMinutes: 20,
    perM2: 1,
  },
  vitres: {
    perWindow: 6,
    /** Supplément si la vitre est en hauteur. */
    heightExtra: 4,
  },
  terrasses: {
    setupMinutes: 15,
    perM2: 1.2,
  },
  lawn: {
    setupMinutes: 15,
    perM2: 0.25,
    /** Gazon haut : le temps de coupe n'est pas celui d'un entretien régulier. */
    overgrownFactor: 1.65,
  },
  hedge: {
    /** Minutes par mètre linéaire et par face, pour une hauteur de référence. */
    perMeterPerSide: 1.5,
    referenceHeightM: 1.5,
  },
  shrubs: {
    perShrub: 8,
    includedHeightM: 1,
    perExtraMeter: 4,
  },
  /** Ancienne surface de jardin unique, si le devis n'a pas le détail tonte / haie / arbustes. */
  legacyGarden: {
    setupMinutes: 15,
    perM2: 0.25,
  },
  ouvertureMinutes: 45,
} as const;
