import { communesFromConcarneau } from "../../config/communes";
import { pricing, type ServiceId, type WasteVolume } from "../../config/pricing";
import { isEmail, isFrenchPhone, isPostalCode, passwordStrength } from "../../lib/contact";
import { estimateDuration, formatEuro, formatMinutes, planQuotes, priceQuote, taxCredit, type Cadence, type DurationEstimate, type LawnState, type QuoteInput, type QuoteLine, type QuoteTotals, type WasteMode } from "../../lib/quote";

const pendingQuoteKey = "iris-devis-pending";
const ids: ServiceId[] = ["interieurs", "vitres", "terrasses", "jardins", "ouverture"];
const labels: Record<number, string> = {
  1: "Prestations",
  2: "Mesures",
  3: "Estimation",
  4: "Coordonnées",
  5: "Récapitulatif",
  6: "Compte",
};

function money(amount: number) {
  return formatEuro(amount);
}

function readNumber(form: HTMLFormElement, name: string) {
  const field = form.elements.namedItem(name);
  const value = field instanceof HTMLInputElement || field instanceof HTMLSelectElement ? Number(field.value) : 0;
  return Number.isFinite(value) ? value : 0;
}

function selectedServices(root: HTMLElement): ServiceId[] {
  return ids.filter((id) => root.querySelector<HTMLButtonElement>(`[data-service="${id}"]`)?.getAttribute("aria-pressed") === "true");
}

function syncPair(form: HTMLFormElement, name: string, value: number) {
  const safe = Math.max(0, value);
  form.querySelectorAll<HTMLInputElement>(`[data-pair="${name}"]`).forEach((field) => {
    const min = Number(field.min || 0);
    const max = Number(field.max || safe);
    const next = Math.min(Number.isFinite(max) && field.max !== "" ? max : safe, Math.max(min, safe));
    field.value = String(next);
  });
}

function clampHeight(form: HTMLFormElement) {
  const windows = Math.max(0, readNumber(form, "windows"));
  form.querySelectorAll<HTMLInputElement>('[data-pair="windowsHeight"]').forEach((field) => {
    field.max = String(windows);
  });
  const height = Math.min(readNumber(form, "windowsHeight"), windows);
  syncPair(form, "windowsHeight", height);
  return height;
}

function setService(root: HTMLFormElement, id: ServiceId, on: boolean) {
  const button = root.querySelector<HTMLButtonElement>(`[data-service="${id}"]`);
  if (!button) return;
  button.setAttribute("aria-pressed", on ? "true" : "false");
}

function syncPack(root: HTMLFormElement) {
  const pack = root.querySelector<HTMLButtonElement>("[data-pack]");
  if (!pack) return;
  const all = ids.every((id) => root.querySelector<HTMLButtonElement>(`[data-service="${id}"]`)?.getAttribute("aria-pressed") === "true");
  pack.setAttribute("aria-pressed", all ? "true" : "false");
}

function prepareMeasures(root: HTMLFormElement) {
  const chosen = selectedServices(root);
  root.querySelectorAll<HTMLElement>("[data-criteria-for]").forEach((item) => {
    const id = item.dataset.criteriaFor ?? "";
    item.hidden = id !== "commune" && !chosen.includes(id as ServiceId);
  });
  root.querySelectorAll<HTMLElement>("[data-config]").forEach((card) => {
    const id = card.dataset.config as ServiceId;
    const on = chosen.includes(id);
    card.hidden = !on;
    if (!on || card.dataset.ready === "true") return;
    card.dataset.ready = "true";
    const fallback = pricing.services[id].fallback;
    if (id === "interieurs") syncPair(root, "interieursM2", fallback);
    if (id === "vitres") syncPair(root, "windows", fallback);
    if (id === "terrasses") syncPair(root, "terrasseM2", fallback);
  });
}

function gardenReady(root: HTMLFormElement) {
  if (!selectedServices(root).includes("jardins")) return true;
  const lawn = readNumber(root, "lawnM2") > 0;
  const hedge = readNumber(root, "hedgeLengthM") > 0 && readNumber(root, "hedgeHeightM") > 0;
  const shrubs = readNumber(root, "shrubCount") > 0;
  return lawn || hedge || shrubs;
}

function measureGaps(root: HTMLFormElement) {
  const messages: string[] = [];
  const fields: string[] = [];
  const blocks: string[] = [];
  const chosen = selectedServices(root);
  if (chosen.includes("interieurs") && readNumber(root, "interieursM2") <= 0) {
    messages.push("Intérieurs : indiquez la surface habitable, en m².");
    fields.push("interieursM2");
  }
  if (chosen.includes("vitres") && readNumber(root, "windows") <= 0) {
    messages.push("Vitres : indiquez le nombre de vitres. Une vitre correspond à une surface entière.");
    fields.push("windows");
  }
  if (chosen.includes("terrasses") && readNumber(root, "terrasseM2") <= 0) {
    messages.push("Terrasses : indiquez la surface, en m².");
    fields.push("terrasseM2");
  }
  if (chosen.includes("jardins") && !gardenReady(root)) {
    const length = readNumber(root, "hedgeLengthM");
    const height = readNumber(root, "hedgeHeightM");
    if (length > 0 && height <= 0) {
      messages.push("Taille de la haie : la longueur est indiquée, il manque la hauteur, en mètres.");
      fields.push("hedgeHeightM");
      blocks.push("hedge");
    } else if (height > 0 && length <= 0) {
      messages.push("Taille de la haie : la hauteur est indiquée, il manque la longueur, en mètres.");
      fields.push("hedgeLengthM");
      blocks.push("hedge");
    } else {
      messages.push("Jardins : indiquez au moins une mesure. La surface à tondre en m², ou la longueur et la hauteur de la haie, ou le nombre d'arbustes.");
      fields.push("lawnM2", "hedgeLengthM", "hedgeHeightM", "shrubCount");
      blocks.push("lawn", "hedge", "shrubs");
    }
  }
  return { messages, fields, blocks };
}

function paintMeasures(root: HTMLFormElement) {
  const panel = root.querySelector<HTMLElement>('[data-panel="2"]');
  panel?.querySelectorAll<HTMLElement>(".is-missing").forEach((node) => {
    node.classList.remove("is-missing");
    node.removeAttribute("aria-invalid");
  });
  const note = root.querySelector<HTMLElement>("[data-measure-note]");
  const gaps = measureGaps(root);
  if (root.dataset.measuresChecked !== "1") {
    if (note) note.textContent = "";
    return gaps.messages.length === 0;
  }
  for (const name of gaps.fields) {
    root.querySelectorAll<HTMLElement>(`[name="${name}"], [data-pair="${name}"]`).forEach((node) => {
      node.classList.add("is-missing");
      node.setAttribute("aria-invalid", "true");
    });
  }
  for (const block of gaps.blocks) {
    root.querySelector<HTMLElement>(`[data-need="${block}"]`)?.classList.add("is-missing");
  }
  if (note) note.textContent = gaps.messages.join(" ");
  return gaps.messages.length === 0;
}

function lineRow(line: QuoteLine) {
  const row = document.createElement("div");
  row.className = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-line/80 py-3";
  const copy = document.createElement("div");
  const title = document.createElement("p");
  title.className = "flex flex-wrap items-center gap-2 text-sm font-medium text-ink";
  title.textContent = line.label;
  if (line.sap) {
    const badge = document.createElement("span");
    badge.className = "sap-badge";
    badge.textContent = "SAP −50 %";
    title.append(badge);
  }
  const detail = document.createElement("p");
  detail.className = "mt-0.5 text-xs leading-relaxed text-mute";
  detail.textContent = line.sap ? `${line.detail} · éligible à l'avantage de 50 %` : line.detail;
  copy.append(title, detail);
  const amount = document.createElement("p");
  amount.className = "quote-figure text-sm font-medium text-ink";
  amount.textContent = money(line.amount);
  row.append(copy, amount);
  return row;
}

function group(title: string, rows: QuoteLine[]) {
  if (rows.length === 0) return [];
  const heading = document.createElement("p");
  heading.className = "pt-4 text-xs font-medium tracking-[0.14em] text-brass uppercase";
  heading.textContent = title;
  return [heading, ...rows.map(lineRow)];
}

function prorataText(quote: QuoteTotals, revealed: boolean) {
  if (!revealed) {
    return "Les chiffres se dévoilent avec la commune. Déplacement, sortie du véhicule et matériel seront alors répartis au prorata : la part des prestations SAP ouvre droit à l'avantage de 50 %, la part hors SAP reste due en entier.";
  }
  const { serviceCount, sapServiceCount, horsServiceCount } = quote;
  if (serviceCount === 0) return "";
  const pct = Math.round((sapServiceCount / serviceCount) * 100);
  const horsPct = 100 - pct;
  if (sapServiceCount === 0) {
    return "Aucune prestation retenue n'est éligible au SAP. Déplacement, véhicule et matériel restent donc entièrement hors avantage.";
  }
  if (horsServiceCount === 0) {
    return `Les ${serviceCount} prestation${serviceCount > 1 ? "s" : ""} retenue${serviceCount > 1 ? "s sont" : " est"} éligible${serviceCount > 1 ? "s" : ""} au SAP. Déplacement, véhicule et matériel entrent donc en entier dans la part SAP, et l'avantage de 50 % s'y applique. L'évacuation des déchets verts, si elle est retenue, reste entièrement hors SAP.`;
  }
  return `Déplacement, véhicule et matériel sont communs au passage. Sur ${serviceCount} prestations, ${sapServiceCount} ${sapServiceCount > 1 ? "sont" : "est"} au SAP et ${horsServiceCount} hors SAP : ${pct} % de ces frais entrent dans la part SAP (avantage de 50 % uniquement sur cette part) et ${horsPct} % restent hors SAP. L'évacuation des déchets verts, si elle est retenue, n'est pas diluée : elle reste entièrement hors SAP.`;
}

function readInput(root: HTMLFormElement) {
  const revealed = root.dataset.place === "1";
  const waste = (root.querySelector<HTMLInputElement>('input[name="waste"]:checked')?.value ?? "evacuation") as WasteMode;
  const lawnState = (root.querySelector<HTMLInputElement>('input[name="lawnState"]:checked')?.value ?? "regulier") as LawnState;
  const sides = root.querySelector<HTMLInputElement>('input[name="hedgeSides"]:checked')?.value === "2" ? 2 : 1;
  return {
    cadence: (root.querySelector<HTMLInputElement>('input[name="cadence"]:checked')?.value ?? "ponctuel") as Cadence,
    services: selectedServices(root),
    interieursM2: readNumber(root, "interieursM2"),
    windows: readNumber(root, "windows"),
    windowsHeight: clampHeight(root),
    terrasseM2: readNumber(root, "terrasseM2"),
    lawnM2: readNumber(root, "lawnM2"),
    lawnState,
    hedgeLengthM: readNumber(root, "hedgeLengthM"),
    hedgeHeightM: readNumber(root, "hedgeHeightM"),
    hedgeSides: sides,
    shrubCount: readNumber(root, "shrubCount"),
    shrubHeightM: readNumber(root, "shrubHeightM"),
    waste,
    wasteVolume: (root.querySelector<HTMLSelectElement>('[name="wasteVolume"]')?.value ?? "moyen") as WasteVolume,
    km: revealed && root.dataset.km ? Number(root.dataset.km) : null,
    minutes: revealed && root.dataset.minutes ? Number(root.dataset.minutes) : null,
    includeFixedFees: revealed,
  };
}

function renderQuote(root: HTMLFormElement) {
  const scope = root.querySelector<HTMLElement>('[data-quote="estimate"]');
  const body = scope?.querySelector<HTMLElement>("[data-quote-body]");
  if (!scope || !body) return;
  const revealed = root.dataset.place === "1";
  const quote = priceQuote({ ...readInput(root), cadence: "ponctuel" });
  root.querySelectorAll<HTMLElement>("[data-prorata]").forEach((node) => {
    node.textContent = prorataText(quote, revealed);
  });
  const sapLines = quote.lines.filter((line) => line.sap);
  const horsLines = quote.lines.filter((line) => !line.sap);
  body.replaceChildren(...group("Service à la personne", sapLines), ...group("Hors SAP", horsLines));
  if (revealed && root.dataset.distanceNote) {
    const note = document.createElement("p");
    note.className = "pt-3 text-xs leading-relaxed text-mute";
    note.textContent = root.dataset.distanceNote;
    body.append(note);
  }
  const total = scope.querySelector<HTMLElement>("[data-quote-total]");
  const rest = scope.querySelector<HTMLElement>("[data-quote-rest]");
  const credit = scope.querySelector<HTMLElement>("[data-quote-credit]");
  const onSite = scope.querySelector<HTMLElement>("[data-quote-onsite]");
  const annex = scope.querySelector<HTMLElement>("[data-quote-annex]");
  const duration = estimateDuration({ ...readInput(root), cadence: "ponctuel" });
  if (total) total.textContent = money(quote.perPassage);
  if (rest) rest.textContent = money(quote.perPassageRest);
  if (credit) credit.textContent = money(taxCredit(quote));
  if (onSite) onSite.textContent = formatMinutes(duration.onSiteMinutes);
  if (annex) annex.textContent = formatMinutes(duration.annexMinutes);
}

function moneyRow(label: string, hint: string, amount: string, kind: "ref" | "pay" | "back") {
  const row = document.createElement("div");
  row.className = `quote-money quote-money-${kind}`;
  const name = document.createElement("p");
  name.textContent = label;
  const figure = document.createElement("p");
  const durationRow = hint.includes("Hypothèse") || hint.startsWith("Trajet");
  figure.className = durationRow ? "quote-figure quote-duration" : "quote-figure";
  figure.textContent = amount;
  row.append(name, figure);
  if (hint) {
    const note = document.createElement("p");
    note.className = "quote-money-hint";
    note.textContent = hint;
    row.append(note);
  }
  return row;
}

function passageCard(title: string, when: string, discount: number, quote: QuoteTotals, duration: DurationEstimate, detailed: boolean) {
  const card = document.createElement("article");
  card.className = "overflow-hidden rounded-[1.5rem] bg-paper ring-1 ring-line";
  const head = document.createElement("div");
  head.className = "px-5 pt-5 sm:px-7";
  const name = document.createElement("h2");
  name.className = "font-serif text-2xl text-ink";
  name.textContent = title;
  const time = document.createElement("p");
  time.className = "mt-1 text-sm leading-relaxed text-mute";
  time.textContent = when;
  head.append(name, time);
  if (discount > 0) {
    const ribbon = document.createElement("p");
    ribbon.className = "choice-ribbon mt-3";
    ribbon.textContent = "−10 % sur ce passage";
    head.append(ribbon);
  }
  card.append(head);
  if (detailed) {
    const body = document.createElement("div");
    body.className = "px-5 sm:px-7";
    const sapLines = quote.lines.filter((line) => line.sap);
    const horsLines = quote.lines.filter((line) => !line.sap);
    body.append(...group("Service à la personne", sapLines), ...group("Hors SAP", horsLines));
    card.append(body);
  }
  const foot = document.createElement("div");
  foot.className = "space-y-2 px-5 py-5 sm:px-7";
  foot.append(
    moneyRow("Montant indicatif", "", money(quote.perPassage), "ref"),
    moneyRow("À régler", "Après avantage fiscal, pour ce passage.", money(quote.perPassageRest), "pay"),
    moneyRow("Avantage fiscal récupérable", "50 % de la part SAP, à déclarer.", money(taxCredit(quote)), "back"),
    moneyRow("Temps sur place", "Exécution et matériel. Hypothèse à ajuster selon le terrain.", formatMinutes(duration.onSiteMinutes), "ref"),
    moneyRow("Temps annexe", "Trajet aller-retour et, s'il est retenu, passage en déchèterie.", formatMinutes(duration.annexMinutes), "ref"),
  );
  card.append(foot);
  return card;
}

function renderPlan(root: HTMLFormElement) {
  const input: QuoteInput = readInput(root);
  const plan = planQuotes(input, new Date());
  const duration = estimateDuration({ ...input, cadence: "ponctuel" });
  const host = root.querySelector<HTMLElement>("[data-passages]");
  const recap = root.querySelector<HTMLElement>("[data-plan-recap]");
  if (host && plan.cadence === "annuel") {
    const cards = plan.passages.map((passage) => passageCard(passage.title, passage.when, passage.discount, passage.quote, duration, true));
    const sum = document.createElement("p");
    sum.className = "text-sm leading-relaxed text-ink";
    sum.textContent = `Les deux passages : ${money(plan.toPay)} à régler, ${money(plan.recovered)} récupérables à la déclaration.`;
    host.replaceChildren(...cards, sum);
  }
  if (recap) {
    const cards =
      plan.cadence === "annuel"
        ? plan.passages.map((passage) => passageCard(passage.title, passage.when, passage.discount, passage.quote, duration, false))
        : [passageCard(plan.passages[0].title, plan.passages[0].when, 0, plan.passages[0].quote, duration, true)];
    recap.replaceChildren(...cards);
  }
}

function refreshSelection(root: HTMLFormElement) {
  const count = selectedServices(root).length;
  const validate = root.querySelector<HTMLButtonElement>("[data-validate-services]");
  if (validate) validate.disabled = count === 0;
  const label = root.querySelector<HTMLElement>("[data-selection-count]");
  if (label) {
    label.textContent = count === 0 ? "Aucune prestation retenue" : count === 1 ? "1 prestation retenue" : `${count} prestations retenues`;
  }
  syncPack(root);
}

async function loadPlaces(root: HTMLFormElement, query: string) {
  const list = root.querySelector<HTMLElement>("[data-places]");
  const field = root.querySelector<HTMLInputElement>('[name="address"]');
  if (!list) return;
  if (query.trim().length < 2) {
    list.hidden = true;
    field?.setAttribute("aria-expanded", "false");
    list.replaceChildren();
    return;
  }
  let suggestions = communesFromConcarneau
    .filter((commune) => commune.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 6)
    .map((commune) => commune.name);
  try {
    const response = await fetch(`/api/places?q=${encodeURIComponent(query)}`);
    const data = (await response.json()) as { suggestions?: string[] };
    if (Array.isArray(data.suggestions) && data.suggestions.length > 0) suggestions = data.suggestions.slice(0, 6);
  } catch {
    /* La liste locale suffit. */
  }
  list.replaceChildren();
  if (suggestions.length === 0) {
    list.hidden = true;
    field?.setAttribute("aria-expanded", "false");
    return;
  }
  suggestions.forEach((label) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "devis-suggest-item";
    item.setAttribute("role", "option");
    item.textContent = label;
    item.addEventListener("click", () => {
      if (field) field.value = label;
      list.hidden = true;
      field?.setAttribute("aria-expanded", "false");
      root.dataset.place = "1";
      void loadDistance(root, label);
    });
    list.append(item);
  });
  list.hidden = false;
  field?.setAttribute("aria-expanded", "true");
}

async function loadDistance(root: HTMLFormElement, address: string) {
  const note = root.querySelector<HTMLElement>("[data-distance-live]");
  if (address.trim().length < 2) {
    delete root.dataset.km;
    delete root.dataset.minutes;
    delete root.dataset.distanceNote;
    if (note) note.textContent = "Choisissez une suggestion pour afficher les montants.";
    renderQuote(root);
    return;
  }
  if (note) note.textContent = "Calcul du trajet depuis Concarneau…";
  try {
    const response = await fetch("/api/distance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address }),
    });
    const data = (await response.json()) as { ok?: boolean; km?: number; minutes?: number; note?: string };
    if (!response.ok || !data.ok || data.km == null || data.minutes == null) throw new Error("distance");
    root.dataset.km = String(data.km);
    root.dataset.minutes = String(data.minutes);
    root.dataset.distanceNote = data.note ?? "";
    if (note) note.textContent = data.note ?? "";
  } catch {
    delete root.dataset.km;
    delete root.dataset.minutes;
    root.dataset.distanceNote = "Le trajet n'a pas pu être estimé. Il sera confirmé avec vous. Les autres montants sont affichés.";
    if (note) note.textContent = root.dataset.distanceNote;
  }
  renderQuote(root);
  syncPlaceMark(root);
}

function fieldValue(root: HTMLFormElement, name: string) {
  const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
  return field?.value ?? "";
}

function fillCity(root: HTMLFormElement) {
  const city = root.querySelector<HTMLInputElement>('[name="city"]');
  const commune = root.querySelector<HTMLInputElement>('[name="address"]');
  if (city && !city.value.trim() && commune?.value.trim()) city.value = commune.value.trim();
}

function addressLine(root: HTMLFormElement) {
  const street = fieldValue(root, "street").trim();
  const complement = fieldValue(root, "complement").trim();
  const postal = fieldValue(root, "postalCode").trim();
  const city = fieldValue(root, "city").trim();
  return [street, complement, `${postal} ${city}`.trim()].filter(Boolean).join(", ");
}

function contactRecap(root: HTMLFormElement) {
  const name = [fieldValue(root, "firstName"), fieldValue(root, "lastName")].map((part) => part.trim()).filter(Boolean).join(" ");
  const email = fieldValue(root, "email").trim();
  const phone = fieldValue(root, "phone").trim();
  return [name, email, phone].filter(Boolean).join(" · ");
}

function fillIfEmpty(root: HTMLFormElement, name: string, value: string) {
  const field = root.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (field && !field.value.trim() && value.trim()) field.value = value;
}

function contactGaps(root: HTMLFormElement) {
  const checks: [string, string, (value: string) => boolean][] = [
    ["firstName", "le prénom", (value) => value.trim().length > 0],
    ["lastName", "le nom", (value) => value.trim().length > 0],
    ["email", "un e-mail valide", (value) => isEmail(value)],
    ["phone", "un téléphone français joignable (06, 07, 01 à 05, 09 ou +33)", (value) => isFrenchPhone(value)],
    ["street", "le numéro et le nom de la rue", (value) => value.trim().length >= 3],
    ["postalCode", "un code postal à 5 chiffres", (value) => isPostalCode(value)],
    ["city", "la ville", (value) => value.trim().length >= 2],
  ];
  const missing: string[] = [];
  const show = root.dataset.contactChecked === "1";
  for (const [name, label, valid] of checks) {
    const field = root.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (!field) continue;
    const bad = !valid(field.value);
    field.classList.toggle("is-missing", show && bad);
    if (bad) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    if (bad) missing.push(label);
  }
  return missing;
}

function syncPlaceMark(root: HTMLFormElement) {
  if (root.dataset.placeChecked !== "1") return;
  const search = root.querySelector<HTMLElement>(".devis-search");
  const note = root.querySelector<HTMLElement>("[data-distance-live]");
  const ok = root.dataset.place === "1";
  search?.classList.toggle("is-missing", !ok);
  if (!note) return;
  if (ok) note.classList.remove("devis-error");
  else {
    note.classList.add("devis-error");
    note.textContent = "Commune : choisissez-la dans les suggestions, ou avec Me géolocaliser. Le déplacement en dépend.";
  }
}

function payload(root: HTMLFormElement) {
  return {
    cadence: root.querySelector<HTMLInputElement>('input[name="cadence"]:checked')?.value ?? "ponctuel",
    services: selectedServices(root),
    interieursM2: readNumber(root, "interieursM2"),
    windows: readNumber(root, "windows"),
    windowsHeight: readNumber(root, "windowsHeight"),
    terrasseM2: readNumber(root, "terrasseM2"),
    lawnM2: readNumber(root, "lawnM2"),
    lawnState: root.querySelector<HTMLInputElement>('input[name="lawnState"]:checked')?.value ?? "regulier",
    hedgeLengthM: readNumber(root, "hedgeLengthM"),
    hedgeHeightM: readNumber(root, "hedgeHeightM"),
    hedgeSides: root.querySelector<HTMLInputElement>('input[name="hedgeSides"]:checked')?.value === "2" ? 2 : 1,
    shrubCount: readNumber(root, "shrubCount"),
    shrubHeightM: readNumber(root, "shrubHeightM"),
    waste: root.querySelector<HTMLInputElement>('input[name="waste"]:checked')?.value ?? "evacuation",
    wasteVolume: root.querySelector<HTMLSelectElement>('[name="wasteVolume"]')?.value ?? "moyen",
    address: root.querySelector<HTMLInputElement>('[name="address"]')?.value ?? "",
    firstName: root.querySelector<HTMLInputElement>('[name="firstName"]')?.value ?? "",
    lastName: root.querySelector<HTMLInputElement>('[name="lastName"]')?.value ?? "",
    email: root.querySelector<HTMLInputElement>('[name="email"]')?.value ?? "",
    phone: root.querySelector<HTMLInputElement>('[name="phone"]')?.value ?? "",
    street: fieldValue(root, "street"),
    complement: fieldValue(root, "complement"),
    postalCode: fieldValue(root, "postalCode"),
    city: fieldValue(root, "city"),
    addressConsent: root.querySelector<HTMLInputElement>('[name="addressConsent"]')?.checked === true,
    password: root.querySelector<HTMLInputElement>('[name="new-password"]')?.value ?? "",
    message: root.querySelector<HTMLTextAreaElement>('[name="message"]')?.value ?? "",
    quotedOn: new Date().toISOString(),
  };
}

function clearPlace(root: HTMLFormElement) {
  delete root.dataset.place;
  delete root.dataset.km;
  delete root.dataset.minutes;
  delete root.dataset.distanceNote;
}

export function mountEstimator() {
  const root = document.querySelector<HTMLFormElement>("[data-estimator]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  const done = new Set<number>();
  let current = 1;
  let loggedIn = false;
  let accountMode: "inscription" | "connexion" = "inscription";
  const quoteSteps = () => (loggedIn ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6]);

  const showAccountMode = (mode: "inscription" | "connexion") => {
    accountMode = mode;
    root.querySelectorAll<HTMLButtonElement>("[data-account-tab]").forEach((tab) => {
      const selected = tab.dataset.accountTab === mode;
      tab.setAttribute("aria-selected", String(selected));
      tab.classList.toggle("bg-paper", selected);
      tab.classList.toggle("text-mute", !selected);
    });
    root.querySelectorAll<HTMLElement>("[data-account-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.accountPanel !== mode;
    });
    const send = root.querySelector<HTMLButtonElement>("[data-send]");
    if (send) send.textContent = mode === "connexion" ? "Se connecter et envoyer" : "Créer le compte et envoyer";
  };

  const show = (step: number) => {
    current = step;
    root.dataset.step = String(step);
    root.querySelectorAll<HTMLElement>("[data-panel]").forEach((panel) => {
      const on = Number(panel.dataset.panel) === step;
      panel.hidden = !on;
      if (on) panel.classList.remove("is-leaving");
    });
    const annual = root.querySelector<HTMLInputElement>('input[name="cadence"][value="annuel"]')?.checked === true;
    const sequence = quoteSteps();
    root.querySelectorAll<HTMLElement>("[data-annual-only]").forEach((item) => {
      item.hidden = !annual;
    });
    const back = root.querySelector<HTMLButtonElement>("[data-back]");
    if (back) back.hidden = step === 1 || root.querySelector("[data-confirmation]")?.hasAttribute("hidden") === false;
    const place = Math.max(1, sequence.indexOf(step) + 1);
    const count = root.querySelector<HTMLElement>("[data-step-count]");
    if (count) count.textContent = `Étape ${place} sur ${sequence.length} · ${labels[step]}`;
    const rail = root.querySelector<HTMLElement>("[data-stepper]");
    if (rail) rail.style.setProperty("--progress", String((place - 1) / (sequence.length - 1)));
    root.querySelectorAll<HTMLButtonElement>("[data-goto]").forEach((button) => {
      const index = Number(button.dataset.goto);
      const dot = button.querySelector<HTMLElement>("[data-dot]");
      const visible = sequence.indexOf(index);
      const state = index === step ? "current" : done.has(index) && visible >= 0 ? "done" : "todo";
      button.dataset.state = state;
      button.disabled = state !== "done";
      if (state === "current") button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      if (dot) dot.textContent = state === "done" ? "✓" : String(visible + 1);
    });
    if (step === 2) prepareMeasures(root);
    if (step === 3) renderQuote(root);
    if (step === 4) fillCity(root);
    if (step === 5 || step === 6) {
      renderPlan(root);
      const recap = root.querySelector<HTMLElement>("[data-address-recap]");
      if (recap) recap.textContent = addressLine(root);
      const who = root.querySelector<HTMLElement>("[data-contact-recap]");
      if (who) who.textContent = contactRecap(root);
    }
    if (step === 6) {
      const email = root.querySelector<HTMLInputElement>('[name="email"]');
      const account = root.querySelector<HTMLInputElement>('[name="accountEmail"]');
      if (email && account) account.value = email.value.trim();
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    const title = root.querySelector<HTMLElement>(`[data-panel="${step}"] h1`);
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  };

  const go = (step: number) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const leaving = root.querySelector<HTMLElement>(`[data-panel="${current}"]`);
    if (!reduced && leaving && Number(leaving.dataset.panel) !== step) {
      leaving.classList.add("is-leaving");
      window.setTimeout(() => show(step), 160);
      return;
    }
    show(step);
  };

  const mark = (...steps: number[]) => steps.forEach((step) => done.add(step));

  root.querySelector<HTMLButtonElement>("[data-pack]")?.addEventListener("click", () => {
    const allOn = ids.every((id) => root.querySelector<HTMLButtonElement>(`[data-service="${id}"]`)?.getAttribute("aria-pressed") === "true");
    ids.forEach((id) => setService(root, id, !allOn));
    refreshSelection(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-service]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.service as ServiceId;
      const next = button.getAttribute("aria-pressed") !== "true";
      setService(root, id, next);
      refreshSelection(root);
    });
  });

  root.querySelector("[data-validate-services]")?.addEventListener("click", () => {
    if (selectedServices(root).length === 0) return;
    mark(1);
    go(2);
  });

  root.querySelector("[data-continue]")?.addEventListener("click", () => {
    root.dataset.measuresChecked = "1";
    if (!paintMeasures(root)) {
      root.querySelector<HTMLElement>('[data-panel="2"] .is-missing')?.scrollIntoView({ block: "center" });
      return;
    }
    mark(2);
    go(3);
  });

  root.querySelector("[data-to-engagement]")?.addEventListener("click", () => {
    root.dataset.placeChecked = "1";
    syncPlaceMark(root);
    if (root.dataset.place !== "1") {
      root.querySelector<HTMLElement>(".devis-search")?.scrollIntoView({ block: "center" });
      return;
    }
    mark(3);
    go(4);
  });

  const chooseCadence = (value: Cadence) => {
    const input = root.querySelector<HTMLInputElement>(`input[name="cadence"][value="${value}"]`);
    if (input) input.checked = true;
    root.querySelectorAll<HTMLButtonElement>("[data-choose]").forEach((card) => {
      card.classList.toggle("is-on", card.dataset.choose === value);
    });
    root.querySelectorAll<HTMLElement>("[data-annual-only]").forEach((item) => {
      item.hidden = value !== "annuel";
    });
    renderPlan(root);
  };

  root.querySelectorAll<HTMLButtonElement>("[data-choose]").forEach((card) => {
    card.addEventListener("click", () => chooseCadence(card.dataset.choose === "annuel" ? "annuel" : "ponctuel"));
  });

  const contactsReady = () => {
    root.dataset.contactChecked = "1";
    const missing = contactGaps(root);
    const consent = root.querySelector<HTMLInputElement>('[name="addressConsent"]');
    const status = root.querySelector<HTMLElement>("[data-status]");
    if (!consent?.checked) missing.push("l'accord pour utiliser l'adresse");
    consent?.classList.toggle("is-missing", !consent.checked);
    if (missing.length > 0) {
      if (status) {
        status.classList.add("devis-error");
        status.textContent = `Il manque ${missing.join(", ")}.`;
      }
      root.querySelector<HTMLElement>('[data-panel="4"] .is-missing')?.focus();
      return false;
    }
    if (status) {
      status.classList.remove("devis-error");
      status.textContent = "";
    }
    return true;
  };

  root.querySelector("[data-to-recap]")?.addEventListener("click", () => {
    if (!contactsReady()) return;
    mark(4);
    go(5);
  });

  root.querySelector("[data-to-account]")?.addEventListener("click", () => {
    if (!contactsReady()) {
      go(4);
      return;
    }
    mark(5);
    if (loggedIn) {
      void sendQuote();
      return;
    }
    go(6);
  });

  root.querySelector("[data-back]")?.addEventListener("click", () => {
    const sequence = quoteSteps();
    const index = sequence.indexOf(current);
    go(sequence[Math.max(0, index - 1)]);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-goto]").forEach((button) => {
    button.addEventListener("click", () => {
      const step = Number(button.dataset.goto);
      if (!done.has(step) || step === current) return;
      go(step);
    });
  });

  const syncWasteVolume = () => {
    const mode = root.querySelector<HTMLInputElement>('input[name="waste"]:checked')?.value;
    const volume = root.querySelector<HTMLSelectElement>('[name="wasteVolume"]');
    if (volume) volume.disabled = mode !== "evacuation";
  };
  root.querySelectorAll<HTMLInputElement>('input[name="waste"]').forEach((input) => {
    input.addEventListener("change", syncWasteVolume);
  });

  const afterMeasureEdit = () => {
    if (root.dataset.measuresChecked === "1") paintMeasures(root);
  };
  root.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      syncPair(root, button.dataset.preset ?? "", Number(button.dataset.value));
      afterMeasureEdit();
    });
  });
  root.querySelectorAll<HTMLInputElement>("[data-pair]").forEach((field) => {
    field.addEventListener("input", () => {
      syncPair(root, field.dataset.pair ?? "", Number(field.value));
      afterMeasureEdit();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-nudge]").forEach((button) => {
    button.addEventListener("click", () => {
      const name = button.dataset.nudge ?? "";
      syncPair(root, name, readNumber(root, name) + (Number(button.dataset.dir) || 0));
      clampHeight(root);
      afterMeasureEdit();
    });
  });

  root.querySelector("[data-locate]")?.addEventListener("click", () => {
    const note = root.querySelector<HTMLElement>("[data-distance-live]");
    const field = root.querySelector<HTMLInputElement>('[name="address"]');
    if (!navigator.geolocation) {
      if (note) note.textContent = "La géolocalisation n'est pas disponible ici. Indiquez la commune dans le champ.";
      return;
    }
    if (note) note.textContent = "Recherche de la commune…";
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await fetch("/api/geocode", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ lat: position.coords.latitude, lng: position.coords.longitude }),
          });
          const data = (await response.json()) as { ok?: boolean; label?: string; message?: string };
          if (!data.ok || !data.label) throw new Error(data.message || "commune");
          if (field) field.value = data.label;
          root.dataset.place = "1";
          await loadDistance(root, data.label);
        } catch (error) {
          delete root.dataset.place;
          if (note) note.textContent = error instanceof Error && error.message !== "commune" ? error.message : "La commune n'a pas pu être lue. Indiquez-la dans le champ.";
        }
      },
      () => {
        if (note) note.textContent = "Position non partagée. La commune se choisit dans le champ, sans obligation.";
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
  });

  const address = root.querySelector<HTMLInputElement>('[name="address"]');
  const places = root.querySelector<HTMLElement>("[data-places]");
  let placeTimer = 0;
  address?.addEventListener("input", () => {
    clearPlace(root);
    const note = root.querySelector<HTMLElement>("[data-distance-live]");
    if (root.dataset.placeChecked === "1") syncPlaceMark(root);
    else if (note && address.value.trim().length < 2) note.textContent = "Choisissez une suggestion pour afficher les montants.";
    renderQuote(root);
    window.clearTimeout(placeTimer);
    placeTimer = window.setTimeout(() => void loadPlaces(root, address.value), 180);
  });
  document.addEventListener("click", (event) => {
    if (!places || places.hidden) return;
    const target = event.target;
    if (target instanceof Node && (places.contains(target) || address?.contains(target))) return;
    places.hidden = true;
    address?.setAttribute("aria-expanded", "false");
  });

  root.querySelector<HTMLInputElement>('[name="new-password"]')?.addEventListener("input", (event) => {
    const password = event.currentTarget instanceof HTMLInputElement ? event.currentTarget.value : "";
    const strength = passwordStrength(password);
    const bar = root.querySelector<HTMLElement>("[data-password-bar]");
    const label = root.querySelector<HTMLElement>("[data-password-label]");
    if (bar) bar.style.width = `${strength.score * 20}%`;
    if (label) label.textContent = password ? `Robustesse : ${strength.label}` : "Robustesse : —";
    for (const rule of ["length", "upper", "lower", "digit", "special"] as const) {
      root.querySelector<HTMLElement>(`[data-rule="${rule}"]`)?.classList.toggle("text-iris", strength[rule]);
    }
  });

  root.querySelectorAll<HTMLInputElement>('[name="firstName"], [name="lastName"], [name="email"], [name="phone"], [name="street"], [name="postalCode"], [name="city"]').forEach((field) => {
    field.addEventListener("input", () => {
      if (root.dataset.contactChecked !== "1") return;
      const missing = contactGaps(root);
      const status = root.querySelector<HTMLElement>("[data-status]");
      if (!status) return;
      if (missing.length === 0) {
        status.classList.remove("devis-error");
        status.textContent = "";
      } else {
        status.classList.add("devis-error");
        status.textContent = `Il manque ${missing.join(", ")}.`;
      }
    });
  });

  const showConfirmation = (id: string) => {
    root.querySelectorAll<HTMLElement>("[data-panel]").forEach((panel) => {
      panel.hidden = true;
    });
    root.querySelector<HTMLElement>("[data-stepper]")?.setAttribute("hidden", "");
    root.querySelector<HTMLElement>("[data-step-count]")?.setAttribute("hidden", "");
    const back = root.querySelector<HTMLButtonElement>("[data-back]");
    if (back) back.hidden = true;
    const donePanel = root.querySelector<HTMLElement>("[data-confirmation]");
    if (donePanel) {
      donePanel.hidden = false;
      const ref = donePanel.querySelector<HTMLElement>("[data-confirmation-id]");
      if (ref) ref.textContent = id;
    }
  };

  const sendQuote = async (body: ReturnType<typeof payload> = payload(root)) => {
    const status = root.querySelector<HTMLElement>("[data-account-status]");
    const button = root.querySelector<HTMLButtonElement>("[data-send]");
    const recapButton = root.querySelector<HTMLButtonElement>("[data-to-account]");
    if (button) button.disabled = true;
    if (recapButton) recapButton.disabled = true;
    if (status) status.textContent = "Envoi de la demande…";
    try {
      const response = await fetch("/api/devis/finaliser", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, password: loggedIn ? "" : body.password }),
      });
      const data = (await response.json()) as { ok?: boolean; code?: string; message?: string; id?: string };
      if (!response.ok || !data.ok) {
        const error = new Error(data.message || "envoi") as Error & { code?: string };
        error.code = data.code;
        throw error;
      }
      showConfirmation(data.id ?? "");
      if (status) status.textContent = "";
      return true;
    } catch (error) {
      if (button) button.disabled = false;
      if (recapButton) recapButton.disabled = false;
      if (status) status.textContent = error instanceof Error && error.message !== "envoi" ? error.message : "L'envoi n'a pas abouti. Réessayez dans un instant.";
      return false;
    }
  };

  root.querySelectorAll<HTMLButtonElement>("[data-account-tab]").forEach((tab) => {
    tab.addEventListener("click", () => showAccountMode(tab.dataset.accountTab === "connexion" ? "connexion" : "inscription"));
  });

  root.querySelector<HTMLAnchorElement>("[data-google-quote]")?.addEventListener("click", () => {
    sessionStorage.setItem(pendingQuoteKey, JSON.stringify(payload(root)));
  });

  root.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (current !== 6) return;
    if (loggedIn) {
      await sendQuote();
      return;
    }
    const status = root.querySelector<HTMLElement>("[data-account-status]");
    const email = fieldValue(root, "email").trim().toLowerCase();
    const accountEmail = root.querySelector<HTMLInputElement>('[name="accountEmail"]');
    if (accountEmail) accountEmail.value = email;
    if (accountMode === "inscription") {
      const password = root.querySelector<HTMLInputElement>('[name="new-password"]')?.value ?? "";
      if (!passwordStrength(password).ok) {
        if (status) status.textContent = "Le mot de passe doit réunir les cinq critères affichés.";
        return;
      }
      if (status) status.textContent = "Création du compte…";
      const response = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `${fieldValue(root, "firstName")} ${fieldValue(root, "lastName")}`.trim(), email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; code?: string; message?: string };
      if (!response.ok) {
        if (data.code === "EMAIL_TAKEN" || data.code === "GOOGLE") showAccountMode("connexion");
        if (status) status.textContent = data.message || "La création du compte n'a pas abouti.";
        return;
      }
    } else {
      const password = root.querySelector<HTMLInputElement>('[name="login-password"]')?.value ?? "";
      if (status) status.textContent = "Connexion…";
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; code?: string; message?: string };
      if (!response.ok) {
        if (status) status.textContent = data.message || "Adresse e-mail ou mot de passe incorrect.";
        return;
      }
    }
    loggedIn = true;
    try {
      await sendQuote();
    } catch {
      /* Le message est déjà affiché. */
    }
  });

  const query = new URLSearchParams(location.search).get("rythme");
  const preset = query === "annuel" || query === "ponctuel" ? query : root.dataset.preset === "annuel" ? "annuel" : root.dataset.preset === "ponctuel" ? "ponctuel" : "";
  if (preset) {
    const input = root.querySelector<HTMLInputElement>(`input[name="cadence"][value="${preset}"]`);
    if (input) input.checked = true;
    root.querySelectorAll<HTMLButtonElement>("[data-choose]").forEach((card) => {
      card.classList.toggle("is-on", card.dataset.choose === preset);
    });
  }
  refreshSelection(root);

  const applySignedIn = (profile: { fullName?: string; phone?: string; address?: { street?: string; complement?: string; postalCode?: string; city?: string; commune?: string } } | null, name: string) => {
    loggedIn = true;
    root.querySelector<HTMLElement>('[data-goto="6"]')?.closest("li")?.setAttribute("hidden", "");
    const send = root.querySelector<HTMLButtonElement>("[data-to-account]");
    if (send) send.textContent = "Envoyer ma demande";
    const fullName = profile?.fullName?.trim() || name.trim();
    const [firstName, ...rest] = fullName.split(/\s+/);
    fillIfEmpty(root, "firstName", firstName ?? "");
    fillIfEmpty(root, "lastName", rest.join(" "));
    fillIfEmpty(root, "phone", profile?.phone ?? "");
    fillIfEmpty(root, "street", profile?.address?.street ?? "");
    fillIfEmpty(root, "complement", profile?.address?.complement ?? "");
    fillIfEmpty(root, "postalCode", profile?.address?.postalCode ?? "");
    fillIfEmpty(root, "city", profile?.address?.city ?? "");
    fillIfEmpty(root, "address", profile?.address?.commune || profile?.address?.city || "");
  };

  void (async () => {
    const response = await fetch("/api/auth/session", { credentials: "same-origin" });
    const body = (await response.json().catch(() => ({}))) as {
      user?: { email?: string; name?: string } | null;
      profile?: { fullName?: string; phone?: string; address?: { street?: string; complement?: string; postalCode?: string; city?: string; commune?: string } } | null;
    };
    if (body.user?.email) {
      applySignedIn(body.profile ?? null, body.user.name ?? "");
      fillIfEmpty(root, "email", body.user.email);
    }
    const pending = sessionStorage.getItem(pendingQuoteKey);
    if (pending && loggedIn) {
      sessionStorage.removeItem(pendingQuoteKey);
      try {
        const saved = JSON.parse(pending) as ReturnType<typeof payload>;
        const sent = await sendQuote(saved);
        if (sent) return;
      } catch {
        sessionStorage.removeItem(pendingQuoteKey);
      }
    }
    show(1);
  })();
}
