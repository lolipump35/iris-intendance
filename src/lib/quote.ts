import { durations } from "../config/durations";
import { pricing, type ServiceId, type WasteVolume } from "../config/pricing";
import { annualSlots, type PassageSlot } from "./schedule";

export type Cadence = "ponctuel" | "annuel";
export type WasteMode = "sur-place" | "compost" | "evacuation";
export type LawnState = "regulier" | "haut";

export interface QuoteInput {
  cadence: Cadence;
  services: ServiceId[];
  interieursM2: number;
  windows: number;
  windowsHeight: number;
  terrasseM2: number;
  /** Ancien champ unique. Ignoré dès qu'une mesure détaillée de jardin est envoyée. */
  jardinM2?: number;
  lawnM2?: number;
  lawnState?: LawnState;
  hedgeLengthM?: number;
  hedgeHeightM?: number;
  hedgeSides?: 1 | 2;
  shrubCount?: number;
  shrubHeightM?: number;
  waste: WasteMode;
  wasteVolume: WasteVolume;
  /** Aller simple depuis Concarneau. Null tant que l'adresse n'est pas lue. */
  km: number | null;
  minutes: number | null;
  /**
   * false : pas de déplacement ni de sortie véhicule.
   * Absent ou true : ces frais fixes sont ajoutés, puis répartis au prorata SAP / hors SAP.
   */
  includeFixedFees?: boolean;
}

export interface QuoteLine {
  id: string;
  label: string;
  detail: string;
  amount: number;
  sap: boolean;
}

export interface QuoteTotals {
  lines: QuoteLine[];
  passages: number;
  perPassage: number;
  eligible: number;
  other: number;
  perPassageRest: number;
  year: number;
  yearRest: number;
  /** Prestations cochées, hors évacuation et hors frais fixes. */
  serviceCount: number;
  sapServiceCount: number;
  horsServiceCount: number;
  fixedFees: number;
  fixedSap: number;
  fixedHors: number;
}

function euro(value: number) {
  return Math.round(value);
}

const ids: ServiceId[] = ["interieurs", "vitres", "terrasses", "jardins", "ouverture"];

function quantity(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function priceQuote(input: QuoteInput): QuoteTotals {
  const lines: QuoteLine[] = [];
  const chosen = new Set(input.services);
  const withFees = input.includeFixedFees !== false;

  if (chosen.has("interieurs")) {
    const rate = pricing.services.interieurs;
    const m2 = quantity(input.interieursM2, rate.min, rate.max);
    lines.push({
      id: "interieurs",
      label: rate.title,
      detail: `${m2.toLocaleString("fr-FR")} m² habitables`,
      amount: euro(rate.base + m2 * rate.perUnit),
      sap: rate.sap,
    });
  }

  if (chosen.has("vitres")) {
    const rate = pricing.services.vitres;
    const windows = quantity(input.windows, rate.min, rate.max);
    const height = quantity(input.windowsHeight, 0, windows);
    const standard = windows - height;
    lines.push({
      id: "vitres",
      label: rate.title,
      detail:
        height > 0
          ? `${windows.toLocaleString("fr-FR")} vitres, dont ${height.toLocaleString("fr-FR")} en hauteur`
          : `${windows.toLocaleString("fr-FR")} vitres, intérieur et extérieur`,
      amount: euro(rate.base + standard * rate.perUnit + height * (rate.perUnit + rate.heightExtra)),
      sap: rate.sap,
    });
  }

  if (chosen.has("terrasses")) {
    const rate = pricing.services.terrasses;
    const m2 = quantity(input.terrasseM2, rate.min, rate.max);
    lines.push({
      id: "terrasses",
      label: rate.title,
      detail: `${m2.toLocaleString("fr-FR")} m²`,
      amount: euro(rate.base + m2 * rate.perUnit),
      sap: rate.sap,
    });
  }

  if (chosen.has("jardins")) {
    const rate = pricing.services.jardins;
    const lawnM2 = Math.max(0, input.lawnM2 ?? 0);
    const hedgeLength = Math.max(0, input.hedgeLengthM ?? 0);
    const hedgeHeight = Math.max(0, input.hedgeHeightM ?? 0);
    const shrubs = Math.max(0, input.shrubCount ?? 0);
    const detailed = lawnM2 > 0 || (hedgeLength > 0 && hedgeHeight > 0) || shrubs > 0;

    if (!detailed && (input.jardinM2 ?? 0) > 0) {
      const m2 = quantity(input.jardinM2 ?? 0, 20, rate.max);
      lines.push({
        id: "jardins",
        label: rate.title,
        detail: `${m2.toLocaleString("fr-FR")} m² entretenus`,
        amount: euro(rate.base + m2 * rate.perUnit),
        sap: rate.sap,
      });
    }

    if (lawnM2 > 0) {
      const variable = lawnM2 * rate.lawn.perM2;
      const scaled = input.lawnState === "haut" ? variable * rate.lawn.overgrownFactor : variable;
      lines.push({
        id: "tonte",
        label: "Tonte du gazon",
        detail:
          input.lawnState === "haut"
            ? `${lawnM2.toLocaleString("fr-FR")} m² · gazon haut, non entretenu depuis longtemps`
            : `${lawnM2.toLocaleString("fr-FR")} m² · entretien régulier`,
        amount: euro(rate.lawn.base + scaled),
        sap: rate.sap,
      });
    }

    if (hedgeLength > 0 && hedgeHeight > 0) {
      const sides = input.hedgeSides === 2 ? 2 : 1;
      const perMeter = rate.hedge.perMeter + hedgeHeight * rate.hedge.perMeterOfHeight;
      lines.push({
        id: "haie",
        label: "Taille de la haie",
        detail: `${hedgeLength.toLocaleString("fr-FR")} m × ${hedgeHeight.toLocaleString("fr-FR")} m · ${sides === 2 ? "deux côtés" : "un côté"}`,
        amount: euro(hedgeLength * perMeter * sides),
        sap: rate.sap,
      });
    }

    if (shrubs > 0) {
      const height = Math.max(0, input.shrubHeightM ?? 0);
      const extra = Math.max(0, height - rate.shrubs.includedHeight) * rate.shrubs.perExtraMeter;
      lines.push({
        id: "arbustes",
        label: "Petits arbustes",
        detail: `${shrubs.toLocaleString("fr-FR")} arbuste${shrubs > 1 ? "s" : ""} · ${height.toLocaleString("fr-FR")} m de haut`,
        amount: euro(shrubs * (rate.shrubs.perShrub + extra)),
        sap: rate.sap,
      });
    }

    if (input.waste === "evacuation" && (detailed || (input.jardinM2 ?? 0) > 0)) {
      const volume = pricing.waste.volumes[input.wasteVolume] ?? pricing.waste.volumes.moyen;
      const labor = (volume.minutes / 60) * pricing.waste.laborPerHour;
      const tip = pricing.waste.tipRoundTripKm * pricing.travel.perKm;
      lines.push({
        id: "dechets",
        label: "Évacuation des déchets verts",
        detail: `${volume.label} · dépôt, manutention et trajet déchèterie. Entièrement hors SAP.`,
        amount: euro(volume.deposit + labor + volume.wear + tip),
        sap: false,
      });
    }
  }

  if (chosen.has("ouverture")) {
    const rate = pricing.services.ouverture;
    lines.push({
      id: "ouverture",
      label: rate.title,
      detail: "Contrôle du terrain et du logement",
      amount: euro(rate.base),
      sap: rate.sap,
    });
  }

  const packFactor = Number(pricing.packFactor);
  if (packFactor !== 1 && chosen.size === 5) {
    for (const line of lines) {
      if (line.id !== "dechets") line.amount = euro(line.amount * packFactor);
    }
  }

  const serviceCount = ids.filter((id) => chosen.has(id)).length;
  const sapServiceCount = ids.filter((id) => chosen.has(id) && pricing.services[id].sap).length;
  const horsServiceCount = serviceCount - sapServiceCount;
  let fixedFees = 0;
  let fixedSap = 0;
  let fixedHors = 0;

  if (withFees && serviceCount > 0) {
    let pool = 0;
    if (input.km != null) {
      const minutes = input.minutes ?? (input.km / pricing.travel.assumedKmh) * 60;
      const roundKm = input.km * 2;
      const hours = (minutes * 2) / 60;
      pool += Math.max(pricing.travel.minimum, roundKm * pricing.travel.perKm + hours * pricing.travel.perHour);
    }
    pool += pricing.vehicle.base;
    for (const id of chosen) pool += pricing.vehicle.byService[id];
    if (chosen.has("vitres") && input.windowsHeight > 0) pool += pricing.vehicle.heightAccess;

    const rounded = euro(pool);
    fixedFees = rounded;
    fixedSap = Math.round((rounded * sapServiceCount) / serviceCount);
    fixedHors = rounded - fixedSap;
    const share =
      serviceCount === 0
        ? ""
        : `${sapServiceCount} prestation${sapServiceCount > 1 ? "s" : ""} SAP sur ${serviceCount}`;

    if (fixedSap > 0) {
      lines.push({
        id: "frais-sap",
        label: "Frais fixes — part SAP",
        detail: `Déplacement, véhicule et matériel · ${share}, soit ${Math.round((sapServiceCount / serviceCount) * 100)} %`,
        amount: fixedSap,
        sap: true,
      });
    }
    if (fixedHors > 0) {
      lines.push({
        id: "frais-hors",
        label: "Frais fixes — part hors SAP",
        detail: `Déplacement, véhicule et matériel · ${horsServiceCount} prestation${horsServiceCount > 1 ? "s" : ""} hors SAP sur ${serviceCount}, soit ${Math.round((horsServiceCount / serviceCount) * 100)} %`,
        amount: fixedHors,
        sap: false,
      });
    }
  }

  const eligible = lines.filter((line) => line.sap).reduce((sum, line) => sum + line.amount, 0);
  const other = lines.filter((line) => !line.sap).reduce((sum, line) => sum + line.amount, 0);
  const perPassage = eligible + other;
  const perPassageRest = euro(eligible * pricing.sapRate + other);
  const passages = input.cadence === "annuel" ? pricing.annualPassages : 1;

  return {
    lines,
    passages,
    perPassage,
    eligible,
    other,
    perPassageRest,
    year: perPassage * passages,
    yearRest: perPassageRest * passages,
    serviceCount,
    sapServiceCount,
    horsServiceCount,
    fixedFees,
    fixedSap,
    fixedHors,
  };
}

export interface DurationEstimate {
  /** Exécution sur le terrain, matériel compris. */
  onSiteMinutes: number;
  /** Trajet aller-retour et évacuation des déchets. */
  annexMinutes: number;
}

function roundMinutes(value: number) {
  return Math.max(0, Math.round(value));
}

/** Durée indicative d'un passage. Les temps de travail sont des hypothèses, le trajet et les déchets reprennent les minutes déjà chiffrées. */
export function estimateDuration(input: QuoteInput): DurationEstimate {
  const chosen = new Set(input.services);
  let onSite = 0;

  if (chosen.has("interieurs")) {
    const rate = pricing.services.interieurs;
    const m2 = quantity(input.interieursM2, rate.min, rate.max);
    onSite += roundMinutes(durations.interieurs.setupMinutes + m2 * durations.interieurs.perM2);
  }

  if (chosen.has("vitres")) {
    const rate = pricing.services.vitres;
    const windows = quantity(input.windows, rate.min, rate.max);
    const height = quantity(input.windowsHeight, 0, windows);
    onSite += roundMinutes(windows * durations.vitres.perWindow + height * durations.vitres.heightExtra);
  }

  if (chosen.has("terrasses")) {
    const rate = pricing.services.terrasses;
    const m2 = quantity(input.terrasseM2, rate.min, rate.max);
    onSite += roundMinutes(durations.terrasses.setupMinutes + m2 * durations.terrasses.perM2);
  }

  if (chosen.has("jardins")) {
    const rate = pricing.services.jardins;
    const lawnM2 = Math.max(0, input.lawnM2 ?? 0);
    const hedgeLength = Math.max(0, input.hedgeLengthM ?? 0);
    const hedgeHeight = Math.max(0, input.hedgeHeightM ?? 0);
    const shrubs = Math.max(0, input.shrubCount ?? 0);
    const detailed = lawnM2 > 0 || (hedgeLength > 0 && hedgeHeight > 0) || shrubs > 0;

    if (!detailed && (input.jardinM2 ?? 0) > 0) {
      const m2 = quantity(input.jardinM2 ?? 0, 20, rate.max);
      onSite += roundMinutes(durations.legacyGarden.setupMinutes + m2 * durations.legacyGarden.perM2);
    }

    if (lawnM2 > 0) {
      const variable = lawnM2 * durations.lawn.perM2;
      const scaled = input.lawnState === "haut" ? variable * durations.lawn.overgrownFactor : variable;
      onSite += roundMinutes(durations.lawn.setupMinutes + scaled);
    }

    if (hedgeLength > 0 && hedgeHeight > 0) {
      const sides = input.hedgeSides === 2 ? 2 : 1;
      const heightFactor = hedgeHeight / durations.hedge.referenceHeightM;
      onSite += roundMinutes(hedgeLength * durations.hedge.perMeterPerSide * sides * heightFactor);
    }

    if (shrubs > 0) {
      const extra = Math.max(0, (input.shrubHeightM ?? 0) - durations.shrubs.includedHeightM);
      onSite += roundMinutes(shrubs * (durations.shrubs.perShrub + extra * durations.shrubs.perExtraMeter));
    }
  }

  if (chosen.has("ouverture")) onSite += durations.ouvertureMinutes;
  if (chosen.size > 0) onSite += durations.gearMinutes;

  let annex = 0;
  const withFees = input.includeFixedFees !== false;
  if (withFees && input.km != null && chosen.size > 0) {
    const oneWay = input.minutes ?? (input.km / pricing.travel.assumedKmh) * 60;
    annex += roundMinutes(oneWay * 2);
  }
  const gardenWork =
    chosen.has("jardins") &&
    ((input.lawnM2 ?? 0) > 0 ||
      ((input.hedgeLengthM ?? 0) > 0 && (input.hedgeHeightM ?? 0) > 0) ||
      (input.shrubCount ?? 0) > 0 ||
      (input.jardinM2 ?? 0) > 0);
  if (gardenWork && input.waste === "evacuation") {
    annex += pricing.waste.volumes[input.wasteVolume]?.minutes ?? pricing.waste.volumes.moyen.minutes;
  }

  return { onSiteMinutes: onSite, annexMinutes: annex };
}

export function formatMinutes(total: number) {
  const minutes = Math.max(0, Math.round(total));
  if (minutes < 60) return `${minutes.toLocaleString("fr-FR")} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return `${hours.toLocaleString("fr-FR")} h`;
  return `${hours.toLocaleString("fr-FR")} h ${String(rest).padStart(2, "0")}`;
}

export function formatEuro(amount: number) {
  return `${amount.toLocaleString("fr-FR")} €`;
}

/** Reprend un devis en appliquant un coefficient à chaque ligne, puis recalcule l'avantage SAP. */
export function scaleQuote(quote: QuoteTotals, factor: number): QuoteTotals {
  if (factor === 1) return quote;
  const lines = quote.lines.map((line) => ({ ...line, amount: euro(line.amount * factor) }));
  const eligible = lines.filter((line) => line.sap).reduce((sum, line) => sum + line.amount, 0);
  const other = lines.filter((line) => !line.sap).reduce((sum, line) => sum + line.amount, 0);
  const perPassage = eligible + other;
  const perPassageRest = euro(eligible * pricing.sapRate + other);
  const fixedSap = lines.find((line) => line.id === "frais-sap")?.amount ?? 0;
  const fixedHors = lines.find((line) => line.id === "frais-hors")?.amount ?? 0;
  return {
    ...quote,
    lines,
    passages: 1,
    perPassage,
    eligible,
    other,
    perPassageRest,
    year: perPassage,
    yearRest: perPassageRest,
    fixedFees: fixedSap + fixedHors,
    fixedSap,
    fixedHors,
  };
}

export function taxCredit(quote: QuoteTotals) {
  return Math.max(0, quote.perPassage - quote.perPassageRest);
}

export interface PlannedPassage extends PassageSlot {
  discount: number;
  quote: QuoteTotals;
}

export interface QuotePlan {
  cadence: Cadence;
  passages: PlannedPassage[];
  /** Somme à régler après avantage fiscal. */
  toPay: number;
  /** Somme récupérable à la déclaration, sur la part SAP. */
  recovered: number;
}

/** Un passage au tarif plein, ou deux passages dont le premier est remisé. */
export function planQuotes(input: QuoteInput, today = new Date()): QuotePlan {
  const unit = priceQuote({ ...input, cadence: "ponctuel" });
  if (input.cadence !== "annuel") {
    return {
      cadence: "ponctuel",
      passages: [{ title: "Ce passage", when: "À la date convenue", discount: 0, quote: unit }],
      toPay: unit.perPassageRest,
      recovered: taxCredit(unit),
    };
  }
  const [first, second] = annualSlots(today);
  const discounted = scaleQuote(unit, 1 - pricing.firstPassageDiscount);
  const passages: PlannedPassage[] = [
    { ...first, discount: pricing.firstPassageDiscount, quote: discounted },
    { ...second, discount: 0, quote: unit },
  ];
  return {
    cadence: "annuel",
    passages,
    toPay: passages.reduce((sum, passage) => sum + passage.quote.perPassageRest, 0),
    recovered: passages.reduce((sum, passage) => sum + taxCredit(passage.quote), 0),
  };
}
