import { formatCents } from "../../lib/money";
import type { ClientRequestStatus } from "../../lib/dossier-status";
import { entityLabel, quoteBundle, type BundleEntity, type QuoteBundle } from "../../lib/quote-bundle";

interface Invoice {
  id: string;
  entityId: "IRIS" | "GREENWAVE";
  number: string;
  issuedOn: string;
  amountCents: number;
  sapCents: number;
  nonSapCents: number;
  status: "EN_ATTENTE" | "PAYEE";
}

interface Line {
  label: string;
  detail?: string;
  amountCents: number;
  nature: "SAP" | "NON_SAP";
  entityId?: "IRIS" | "GREENWAVE" | null;
  guard?: string;
}

interface Issuer {
  seatAddress: string;
  email: string;
  phone: string;
  iban: string;
  bic: string;
  sapDeclaration: string;
  rcProNumber: string;
}

interface Terms {
  quoteValidityDays: number;
  serviceDate: string;
  vatMention: string;
  sapCredit: string;
  quoteSplit: string;
  quoteAcceptance: string;
  latePenalty: string;
}

interface EntityCard {
  id: "IRIS" | "GREENWAVE";
  legalName: string;
  tradeName: string;
  siret: string;
  sapAgreement: string;
  invoiceMentions: string;
  issuer: Issuer;
  terms: Terms;
}

interface Dossier {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  status: ClientRequestStatus;
  createdAt: string;
  indicativeCents: number;
  addressLabel: string;
  message: string;
  lines: Line[];
  allocation: { lines: Line[] } | null;
  invoices: Invoice[];
  signatures?: Partial<Record<"IRIS" | "GREENWAVE", string>>;
}

interface Payload {
  ok: boolean;
  message?: string;
  entities: EntityCard[];
  dossiers: Dossier[];
}

type Bucket = "demande" | "propose" | "signe" | "facture" | "fait";

const shells: Record<"demande" | "devis" | "facture" | "fait", string> = {
  demande: "rounded-3xl border border-brass/40 bg-linen",
  devis: "rounded-3xl border border-iris/20 bg-paper",
  facture: "rounded-3xl border border-brass/50 bg-sand/70",
  fait: "rounded-3xl border border-iris/15 bg-iris/[0.04]",
};

const tones: Record<Bucket, { card: string; badge: string }> = {
  demande: { card: "border-brass/30 bg-paper", badge: "bg-sand text-iris" },
  propose: { card: "border-iris/15 bg-linen", badge: "bg-iris text-white" },
  signe: { card: "border-iris/15 bg-linen", badge: "bg-iris-soft text-white" },
  facture: { card: "border-brass/40 bg-paper", badge: "bg-brass text-white" },
  fait: { card: "border-iris/15 bg-paper", badge: "bg-iris-deep text-white" },
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function bucketOf(dossier: Dossier): Bucket {
  if (dossier.status === "TERMINE") return "fait";
  if (dossier.invoices.length > 0) return "facture";
  if (dossier.status === "DEVIS_ENVOYE") return "propose";
  if (dossier.status === "DEVIS_SIGNE") return "signe";
  return "demande";
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function entityName(id: "IRIS" | "GREENWAVE") {
  return entityLabel(id);
}

function bundleOf(dossier: Dossier): QuoteBundle {
  return quoteBundle({
    lines: dossier.lines,
    allocationLines: dossier.allocation?.lines ?? null,
    invoices: dossier.invoices,
    signatures: dossier.signatures,
    indicativeCents: dossier.indicativeCents,
  });
}

function quoteNumber(dossier: Dossier) {
  const year = new Date(dossier.createdAt).getFullYear();
  const slug = dossier.id.replace(/^dos-/, "").replace(/[^a-z0-9]/gi, "").slice(0, 10).toUpperCase();
  return `DV${year}-${slug}`;
}

function addDays(value: string, days: number) {
  const date = new Date(value);
  date.setUTCDate(date.getUTCDate() + days);
  return dateLabel(date.toISOString());
}

function quantityOf(detail?: string) {
  const match = detail?.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return 1;
  const value = Number(match[1].replace(",", "."));
  return value > 0 ? value : 1;
}

function orderedInvoices(dossier: Dossier) {
  return dossier.invoices.slice(0, 2).sort((a, b) => (a.entityId === b.entityId ? 0 : a.entityId === "IRIS" ? -1 : 1));
}

function regimeBadge(nature: Line["nature"]) {
  const sap = nature === "SAP";
  return el(
    "span",
    `inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${sap ? "bg-sand text-iris" : "bg-brass/15 text-brass-deep"}`,
    sap ? "SAP" : "Hors-SAP",
  );
}

function visibleLines(dossier: Dossier): Line[] {
  const source = dossier.allocation?.lines ?? dossier.lines;
  return source.filter((line) => line.guard !== "BLOQUE");
}

function displayAmount(dossier: Dossier) {
  const bundle = bundleOf(dossier);
  return { cents: bundle.totalCents, indicative: bundle.indicative };
}

function statusCopy(dossier: Dossier, bucket: Bucket) {
  if (bucket === "demande") return "En attente de confirmation";
  if (bucket === "fait") return "Prestation effectuée";
  const waiting = dossier.invoices.filter((invoice) => invoice.status !== "PAYEE").length;
  if (waiting === 0) return "Factures réglées";
  if (waiting === dossier.invoices.length) return "À régler";
  return "Règlement partiel";
}

function steps(dossier: Dossier, bucket: Bucket) {
  if (bucket === "demande") {
    return [
      { label: "Envoyée", on: true },
      { label: "Consultée", on: dossier.status === "CONSULTEE_PAR_PRESTATAIRE" },
    ];
  }
  if (bucket === "propose" || bucket === "signe") {
    return [
      { label: "Proposé", on: true },
      { label: "Signé", on: bucket === "signe" },
    ];
  }
  const paid = dossier.invoices.filter((invoice) => invoice.status === "PAYEE").length;
  const total = dossier.invoices.length;
  return [
    { label: "Émise", on: true },
    { label: paid === 0 ? "À régler" : paid === total ? "Réglée" : `${paid} sur ${total} réglée`, on: paid === total && total > 0 },
  ];
}

function track(dossier: Dossier, bucket: Bucket) {
  const row = el("div", "flex flex-wrap gap-2");
  for (const step of steps(dossier, bucket)) {
    const item = el("span", "inline-flex items-center gap-1.5 text-xs font-medium text-mute");
    item.append(el("span", `h-2 w-2 rounded-full ${step.on ? "bg-iris" : "bg-sand ring-1 ring-line"}`));
    item.append(document.createTextNode(step.label));
    row.append(item);
  }
  return row;
}

function ensureExplainDialog() {
  const existing = document.getElementById("pourquoi-deux-factures");
  if (existing instanceof HTMLDialogElement) return existing;
  const dialog = document.createElement("dialog");
  dialog.id = "pourquoi-deux-factures";
  dialog.className =
    "fixed top-1/2 left-1/2 m-0 w-[min(32rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-iris-deep/40";
  const body = el("div", "p-6 sm:p-7");
  body.append(el("h2", "font-serif text-2xl text-iris", "Pourquoi deux factures ?"));
  body.append(
    el(
      "p",
      "mt-4 text-sm leading-relaxed",
      "L'activité s'appuie sur deux micro-entrepreneurs distincts : Iris et Greenwave. Chacun a sa propre comptabilité.",
    ),
  );
  body.append(
    el(
      "p",
      "mt-3 text-sm leading-relaxed",
      "La division en deux factures maximum est nécessaire pour une comptabilité conforme et pour séparer les prestations éligibles SAP des prestations hors SAP. Le règlement reste ainsi sans confusion : une facture Iris, une facture Greenwave, jamais davantage.",
    ),
  );
  const close = el("button", "mt-6 cursor-pointer rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Fermer");
  close.type = "button";
  close.addEventListener("click", () => dialog.close());
  body.append(close);
  dialog.append(body);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  return dialog;
}

export function mountClientBoard() {
  const root = document.querySelector<HTMLElement>("[data-client-board]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  const load = async () => {
    const vueClient = import.meta.env.DEV && sessionStorage.getItem(devVueKey) === "1";
    const response = await fetch(vueClient ? "/api/espace?vue=client" : "/api/espace", { credentials: "same-origin" });
    const body = (await response.json().catch(() => ({}))) as Payload;
    root.replaceChildren();
    if (!response.ok || !body.ok) {
      const link = el("a", "font-medium text-iris underline", "Connectez-vous");
      link.href = "/compte";
      const line = el("p", "text-sm text-ink");
      line.append(link, " pour retrouver vos demandes, vos devis et vos factures.");
      root.append(line);
      return;
    }
    render(body);
    if (location.pathname.replace(/\/$/, "").endsWith("/factures")) document.getElementById("facturation")?.scrollIntoView();
  };

  const render = (body: Payload) => {
    const vueClient = import.meta.env.DEV && sessionStorage.getItem(devVueKey) === "1";
    const dossiers = vueClient ? focusClientView(body.dossiers) : body.dossiers;
    const groups = {
      demande: dossiers.filter((dossier) => bucketOf(dossier) === "demande"),
      propose: dossiers.filter((dossier) => bucketOf(dossier) === "propose"),
      signe: dossiers.filter((dossier) => bucketOf(dossier) === "signe"),
      facture: dossiers.filter((dossier) => bucketOf(dossier) === "facture"),
      fait: dossiers.filter((dossier) => bucketOf(dossier) === "fait"),
    };
    const journey = dossiers.find((dossier) => dossier.id === devParcoursId);
    const demandeOpen = groups.demande.length > 0 || (vueClient && !journey);

    const stack = el("div", "space-y-6");
    if (import.meta.env.DEV) stack.append(devToolbar(vueClient, load, demandeOpen));
    if (demandeOpen) {
      const box = container("Demandes", "", shells.demande);
      box.append(statusBanner("En attente de confirmation"));
      if (vueClient) box.append(devActions(load));
      groups.demande.forEach((dossier) => box.append(banner(body, dossier, "demande", load)));
      stack.append(box);
    }

    const quotes = container("Devis", "Une prestation peut réunir Iris et Greenwave. Vous voyez un seul montant, puis chaque volet.", shells.devis);
    for (const dossier of groups.propose) quotes.append(banner(body, dossier, "propose", load));
    for (const dossier of groups.signe) quotes.append(banner(body, dossier, "signe", load));
    stack.append(quotes);

    const billing = container("Facturation", "Deux factures au plus par chantier", shells.facture, "facturation");
    const why = el("button", "cursor-pointer rounded-full border border-brass/40 bg-paper px-3 py-1.5 text-sm text-iris", "Pourquoi deux factures ?");
    why.type = "button";
    why.addEventListener("click", () => ensureExplainDialog().showModal());
    billing.querySelector("div")?.append(why);
    if (groups.facture.length === 0) billing.append(el("p", "mt-4 text-sm text-mute", "Aucune facture en cours."));
    groups.facture.forEach((dossier) => billing.append(banner(body, dossier, "facture", load)));
    stack.append(billing);

    if (groups.fait.length > 0) {
      const done = container("Prestations effectuées", "Interventions terminées", shells.fait);
      groups.fait.forEach((dossier) => done.append(banner(body, dossier, "fait", load)));
      stack.append(done);
    }

    root.append(stack);
    refreshPayDialog(body);
    const focus = pendingVolet;
    pendingVolet = null;
    if (focus) {
      requestAnimationFrame(() => {
        const node = document.getElementById(`volet-${focus.dossierId}-${focus.entityId}`);
        node?.scrollIntoView({ behavior: "smooth", block: "center" });
        const button = node?.querySelector("button");
        if (button instanceof HTMLButtonElement) button.focus({ preventScroll: true });
      });
    }
  };

  reload = load;
  void load();
}

function container(title: string, note: string, className: string, id?: string) {
  const box = el("section", `${className} px-5 py-5 sm:px-6`);
  if (id) box.id = id;
  const head = el("div", "flex flex-wrap items-end justify-between gap-3");
  const titles = el("div");
  titles.append(el("h2", "font-serif text-3xl font-medium", title));
  if (note) titles.append(el("p", "mt-1 text-sm text-mute", note));
  head.append(titles);
  box.append(head);
  return box;
}

const devVueKey = "iris-dev-vue-client";
const devParcoursId = "dos-dev-parcours";

function focusClientView(dossiers: Dossier[]) {
  const active = dossiers.find((dossier) => dossier.id === devParcoursId && dossier.status !== "TERMINE");
  const done = dossiers.filter((dossier) => dossier.status === "TERMINE");
  return active ? [active, ...done] : done;
}

function statusBanner(text: string, flush = false) {
  const band = el("div", flush ? "bg-iris px-4 py-3 text-white sm:px-5" : "mt-4 rounded-2xl bg-iris px-4 py-3 text-white sm:px-5");
  band.append(el("p", "text-[0.7rem] font-medium tracking-[0.16em] text-brass-light uppercase", "Statut"));
  band.append(el("p", "font-serif text-2xl", text));
  return band;
}

function devToolbar(vueClient: boolean, load: () => Promise<void>, actionsInDemande: boolean) {
  const bar = el("div", "flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-brass/50 bg-linen px-3 py-2");
  bar.dataset.dev = "vue-client";
  bar.append(el("span", "rounded-full bg-sand px-2 py-1 text-[0.65rem] font-medium tracking-[0.14em] text-brass uppercase", "DEV"));
  const toggle = el(
    "button",
    `cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium ${vueClient ? "bg-iris text-white" : "border border-iris/30 bg-paper text-iris"}`,
    "Vue client",
  );
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", String(vueClient));
  toggle.addEventListener("click", () => {
    const next = !vueClient;
    sessionStorage.setItem(devVueKey, next ? "1" : "0");
    if (!next) {
      void load();
      return;
    }
    void fetch("/api/espace?vue=client", { credentials: "same-origin" })
      .then((response) => response.json().catch(() => ({ dossiers: [] })))
      .then(async (payload: { dossiers?: { id: string }[] }) => {
        if (!payload.dossiers?.some((dossier) => dossier.id === devParcoursId)) {
          await fetch("/api/espace/dev/parcours/reset", { method: "POST", credentials: "same-origin" });
        }
      })
      .finally(() => load());
  });
  bar.append(toggle);
  if (vueClient && !actionsInDemande) bar.append(devActions(load));
  return bar;
}

function devActions(load: () => Promise<void>) {
  const row = el("div", "mt-3 flex flex-wrap items-center gap-2");
  row.dataset.dev = "parcours-actions";
  const reset = el(
    "button",
    "cursor-pointer rounded-full border border-iris/30 bg-paper px-3 py-1.5 text-xs font-medium text-iris",
    "Réinitialiser la demande",
  );
  const go = el(
    "button",
    "cursor-pointer rounded-full bg-iris px-3 py-1.5 text-xs font-medium text-white",
    "Valider prestataire / admin",
  );
  const note = el("p", "basis-full text-xs text-mute", devNotice);
  const run = (action: "reset" | "valider", button: HTMLButtonElement) => {
    button.disabled = true;
    sessionStorage.setItem(devVueKey, "1");
    void fetch(`/api/espace/dev/parcours/${action}`, { method: "POST", credentials: "same-origin" })
      .then((response) => response.json().catch(() => ({})))
      .then((payload: { message?: string }) => {
        devNotice = payload.message ?? "";
      })
      .finally(() => load());
  };
  reset.type = "button";
  go.type = "button";
  reset.addEventListener("click", () => run("reset", reset));
  go.addEventListener("click", () => run("valider", go));
  row.append(reset, go, note);
  return row;
}

function banner(body: Payload, dossier: Dossier, bucket: Bucket, load: () => Promise<void>) {
  const tone = tones[bucket];
  const paidLook = bucket === "facture" && dossier.invoices.every((invoice) => invoice.status === "PAYEE");
  const cardTone = paidLook ? tones.fait.card : tone.card;
  const badgeTone = paidLook ? tones.fait.badge : tone.badge;
  const card = el("article", `mt-4 overflow-hidden rounded-2xl border ${cardTone}`);
  const bundle = bundleOf(dossier);
  const quoteCard = bucket === "propose" || bucket === "signe";
  if (bucket === "propose") card.append(statusBanner(bundle.statusLabel, true));
  const bar = el("div", "flex items-stretch");
  const toggle = el("button", "flex min-w-0 flex-1 cursor-pointer flex-col gap-2 px-4 py-3.5 text-left sm:px-5");
  toggle.type = "button";
  const opened = openDossierId === dossier.id;
  toggle.setAttribute("aria-expanded", String(opened));
  const amount = displayAmount(dossier);
  if (quoteCard || bucket === "facture") {
    toggle.append(el("p", "text-[0.7rem] font-medium tracking-[0.14em] text-brass uppercase", amount.indicative ? "Montant indicatif" : "Montant global"));
    toggle.append(el("p", "font-serif text-4xl leading-none text-iris sm:text-5xl", formatCents(amount.cents)));
    const badges = el("div", "flex flex-wrap items-center gap-2");
    const stateLabel = quoteCard || bucket === "facture" ? bundle.statusLabel : statusCopy(dossier, bucket);
    badges.append(el("span", `inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${badgeTone}`, stateLabel));
    if (bundle.joint) badges.append(el("span", "inline-flex rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-iris", "Deux entreprises, une seule prestation"));
    toggle.append(badges);
    if (bundle.joint) toggle.append(partProgress(dossier, bundle));
  } else {
    const top = el("div", "flex min-w-0 flex-wrap items-center justify-between gap-3");
    if (bucket === "fait") {
      top.append(el("span", `inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${badgeTone}`, statusCopy(dossier, bucket)));
    }
    const figure = el("p", "text-right");
    figure.append(el("span", "block text-[0.7rem] font-medium tracking-[0.14em] text-brass uppercase", amount.indicative ? "Montant indicatif" : "Montant total"));
    figure.append(el("span", "font-serif text-2xl text-iris", formatCents(amount.cents)));
    top.append(figure);
    toggle.append(top);
  }
  toggle.append(el("p", "text-sm font-medium text-ink", dossier.addressLabel));
  const ref = dossier.invoices.map((invoice) => invoice.number).join(" · ") || (bucket === "demande" ? "Demande" : quoteNumber(dossier));
  toggle.append(el("p", "text-xs text-mute", `${ref} · ${dateLabel(dossier.createdAt)}`));
  if (!quoteCard && bucket !== "facture") toggle.append(track(dossier, bucket));
  bar.append(toggle);

  const unpaid = orderedInvoices(dossier).filter((invoice) => invoice.status !== "PAYEE");
  if (bucket === "facture" && unpaid.length > 0) {
    const slot = el("div", "flex items-start px-4 py-3.5 sm:pr-5");
    const pay = el("button", "cursor-pointer rounded-full bg-iris px-4 py-2 text-sm font-medium whitespace-nowrap text-white", "Payer");
    pay.type = "button";
    pay.addEventListener("click", () => openPayDialog(body, dossier));
    slot.append(pay);
    bar.append(slot);
  }

  const panel = el("div", `${opened ? "" : "hidden "}border-t border-line bg-paper px-4 py-4 sm:px-5`);
  if (bucket === "facture" || bucket === "fait") panel.append(debrief(dossier), ...invoiceSheets(body, dossier));
  else panel.append(quoteDetail(body, dossier, bucket, load));

  toggle.addEventListener("click", () => {
    const closed = panel.classList.toggle("hidden");
    toggle.setAttribute("aria-expanded", String(!closed));
    openDossierId = closed ? null : dossier.id;
  });
  card.append(bar, panel);
  return card;
}

function debrief(dossier: Dossier) {
  const amount = displayAmount(dossier);
  const box = el("div", "rounded-2xl border border-line bg-linen px-4 py-4");
  box.append(el("p", "text-[0.7rem] font-medium tracking-[0.14em] text-brass uppercase", "Chantier"));
  box.append(el("p", "mt-1 text-base font-medium text-ink", dossier.addressLabel));
  if (dossier.message) box.append(el("p", "mt-2 text-sm text-mute", dossier.message));
  const total = el("p", "mt-3 text-sm text-mute");
  total.append(document.createTextNode(amount.indicative ? "Montant indicatif " : "Montant total "));
  total.append(el("strong", "font-serif text-xl text-iris", formatCents(amount.cents)));
  box.append(total);
  return box;
}

function partProgress(dossier: Dossier, bundle: QuoteBundle) {
  const row = el("div", "flex flex-wrap gap-2");
  bundle.parts.forEach((part, index) => {
    const invoice = dossier.invoices.find((item) => item.entityId === part.entityId);
    const label = invoice
      ? invoice.status === "PAYEE"
        ? "Payé"
        : "À régler"
      : part.signed
        ? "Signé"
        : "À signer";
    row.append(el("span", "inline-flex items-center rounded-full bg-paper px-2.5 py-1 text-xs text-ink ring-1 ring-line", `Volet ${index + 1} · ${entityName(part.entityId)} · ${label} · ${formatCents(part.cents)}`));
  });
  return row;
}

function quoteDetail(body: Payload, dossier: Dossier, bucket: Bucket, load: () => Promise<void>) {
  if (bucket === "demande") {
    const wrap = el("div");
    if (dossier.message) wrap.append(el("p", "text-sm text-mute", dossier.message));
    const lines = visibleLines(dossier);
    if (lines.length) wrap.append(lineTable(lines));
    return wrap;
  }
  const lines = visibleLines(dossier);
  const split = (["IRIS", "GREENWAVE"] as const).map((id) => ({
    id,
    lines: lines.filter((line) => line.entityId === id),
  }));
  const quoted = split.filter((part) => part.lines.length > 0);
  if (quoted.length < 2) return singleQuote(body, dossier, bucket, load, lines);

  const bundle = bundleOf(dossier);
  const wrap = el("div", "space-y-4");
  wrap.append(globalSummary(bundle));
  if (dossier.message) wrap.append(el("p", "text-sm text-mute", dossier.message));
  const terms = body.entities[0]?.terms;
  if (terms?.quoteSplit) wrap.append(el("p", "text-sm text-mute", terms.quoteSplit));
  quoted.forEach((part, index) => {
    const follow = quoted.find((item) => item.id !== part.id && !dossier.signatures?.[item.id])?.id ?? null;
    wrap.append(entityQuote(body, dossier, part.id, part.lines, bucket, load, { index, follow }));
  });
  wrap.append(globalRecap(bundle));
  if (bundle.statusLabel === "Signé") wrap.append(paymentPreview(bundle));
  return wrap;
}

function globalSummary(bundle: QuoteBundle) {
  const box = el("div", "rounded-2xl bg-iris px-4 py-4 text-white");
  box.append(el("p", "text-[0.7rem] font-medium tracking-[0.16em] text-brass-light uppercase", "Montant global de la prestation"));
  box.append(el("p", "font-serif text-4xl leading-none", formatCents(bundle.totalCents)));
  if (bundle.joint) {
    box.append(el("p", "mt-3 text-sm leading-relaxed text-white/90", "Iris et Greenwave interviennent ensemble. Vous signez chaque volet, puis vous réglez chaque montant séparément."));
  }
  return box;
}

function globalRecap(bundle: QuoteBundle) {
  const recap = el("p", "rounded-2xl bg-linen px-4 py-3 text-sm text-ink");
  const formula = bundle.parts.map((part, index) => `Volet ${index + 1} ${entityName(part.entityId)} ${formatCents(part.cents)}`).join(" + ");
  recap.append(document.createTextNode(`${formula} = `));
  recap.append(el("strong", "font-serif text-xl text-iris", `Total ${formatCents(bundle.totalCents)}`));
  return recap;
}

function paymentPreview(bundle: QuoteBundle) {
  const box = el("div", "rounded-2xl border border-brass/40 bg-sand/40 px-4 py-4");
  box.append(el("p", "text-sm font-medium text-iris", "Deux règlements distincts"));
  box.append(el("p", "mt-1 text-sm text-mute", "Chaque entreprise émet sa facture. Les deux montants ci-dessous se règlent l'un après l'autre, dès que les factures sont émises."));
  for (const part of bundle.parts) {
    box.append(el("p", "mt-2 text-sm text-ink", `${entityName(part.entityId)} · ${formatCents(part.cents)}`));
  }
  return box;
}

function singleQuote(body: Payload, dossier: Dossier, bucket: Bucket, load: () => Promise<void>, lines: Line[]) {
  const entityId = lines.find((line) => line.entityId)?.entityId;
  const wrap = el("div");
  if (entityId) wrap.append(entityQuote(body, dossier, entityId, lines, bucket, load));
  else {
    if (dossier.message) wrap.append(el("p", "text-sm text-mute", dossier.message));
    if (lines.length) wrap.append(lineTable(lines));
  }
  return wrap;
}

function entityQuote(
  body: Payload,
  dossier: Dossier,
  entityId: "IRIS" | "GREENWAVE",
  lines: Line[],
  bucket: Bucket,
  load: () => Promise<void>,
  place?: { index: number; follow: BundleEntity | null },
) {
  const entity = body.entities.find((item) => item.id === entityId);
  const terms = entity?.terms ?? body.entities[0]?.terms;
  const days = terms?.quoteValidityDays ?? 30;
  const cents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  const highlighted = pendingVolet?.dossierId === dossier.id && pendingVolet.entityId === entityId;
  const sheet = el("section", `overflow-hidden rounded-2xl border bg-paper ${highlighted ? "border-iris ring-2 ring-iris" : "border-line"}`);
  sheet.id = `volet-${dossier.id}-${entityId}`;
  if (highlighted) {
    sheet.append(
      el(
        "p",
        "bg-iris px-4 py-3 text-sm text-white",
        "Premier volet signé. Veuillez maintenant signer le second volet pour finaliser la validation du devis.",
      ),
    );
  }
  const head = el("div", "flex flex-wrap items-start justify-between gap-3 border-b border-line bg-linen px-4 py-4");
  const identity = el("div");
  const voletTitle = place ? `Volet ${place.index + 1} · ${entityName(entityId)}` : `Devis ${entityName(entityId)}`;
  identity.append(el("p", "text-xs font-medium tracking-[0.16em] text-brass uppercase", voletTitle));
  identity.append(el("p", "font-serif text-xl text-iris", entity?.tradeName || entityName(entityId)));
  identity.append(el("p", "mt-1 text-sm text-ink", `SIRET ${entity?.siret ?? ""}`));
  if (entity) {
    identity.append(el("p", "text-sm text-mute", entity.issuer.seatAddress));
    identity.append(el("p", "text-sm text-mute", `${entity.issuer.email} · ${entity.issuer.phone}`));
  }
  head.append(identity);
  const refs = el("div", "text-right text-sm");
  refs.append(el("p", "font-medium text-iris", `${quoteNumber(dossier)}-${entityId === "IRIS" ? "IRIS" : "GW"}`));
  refs.append(el("p", "text-mute", `Émis le ${dateLabel(dossier.createdAt)}`));
  refs.append(el("p", "text-mute", `Valable jusqu'au ${addDays(dossier.createdAt, days)}`));
  const own = el("p", "mt-2 text-sm text-ink");
  own.append(document.createTextNode(place ? "Sous-total de ce volet " : "Montant de ce devis "));
  own.append(el("strong", "font-serif text-xl text-iris", formatCents(cents)));
  refs.append(own);
  head.append(refs);
  sheet.append(head);
  const holder = el("div", "px-4 pb-4");
  if (lines.length === 0) holder.append(el("p", "pt-4 text-sm text-mute", "Aucune prestation sur ce devis."));
  else holder.append(lineTable(lines));
  const hasSap = lines.some((line) => line.nature === "SAP");
  const legal = [
    entity?.invoiceMentions,
    hasSap ? terms?.sapCredit : "Les prestations de ce devis sont hors SAP : elles sont hors agrément et n'ouvrent pas le crédit d'impôt.",
    hasSap ? `Déclaration SAP : ${entity?.issuer.sapDeclaration ?? ""}` : "",
    `Assurance RC Pro : ${entity?.issuer.rcProNumber ?? ""}`,
    terms?.quoteAcceptance,
    terms?.latePenalty,
  ].filter((sentence): sentence is string => Boolean(sentence));
  for (const sentence of legal) holder.append(el("p", "mt-3 text-xs leading-relaxed text-mute", sentence));
  const signedAt = dossier.signatures?.[entityId];
  if (signedAt) {
    holder.append(el("p", "mt-4 text-sm font-medium text-iris", `Signature enregistrée le ${dateLabel(signedAt)} pour ${entity?.tradeName || entityName(entityId)}.`));
  } else if (bucket === "propose") {
    const sign = el("button", "mt-4 w-full cursor-pointer rounded-full bg-iris px-4 py-2 text-sm font-medium text-white sm:w-auto", `Signer le volet ${entityName(entityId)}`);
    sign.type = "button";
    sign.addEventListener("click", () => {
      if (signing) return;
      signing = true;
      sign.disabled = true;
      const label = sign.textContent;
      sign.textContent = "Signature en cours…";
      void fetch(`/api/espace/dossiers/${encodeURIComponent(dossier.id)}/signer`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entityId }),
      })
        .then(async (response) => {
          const payload = (await response.json().catch(() => ({}))) as { ok?: boolean };
          if (!response.ok || payload.ok === false) {
            sign.disabled = false;
            sign.textContent = label;
            return;
          }
          openDossierId = dossier.id;
          pendingVolet = place?.follow ? { dossierId: dossier.id, entityId: place.follow } : null;
          await load();
        })
        .finally(() => {
          signing = false;
        });
    });
    holder.append(sign);
  }
  sheet.append(holder);
  return sheet;
}

function invoiceSheets(body: Payload, dossier: Dossier) {
  return orderedInvoices(dossier).map((invoice) => invoiceSheet(body, dossier, invoice, invoice.status !== "PAYEE"));
}

function invoiceSheet(body: Payload, dossier: Dossier, invoice: Invoice, payable: boolean) {
  const entity = body.entities.find((item) => item.id === invoice.entityId);
  const sheet = el("section", "mt-4 overflow-hidden rounded-2xl border border-line bg-paper");
  const head = el("div", "flex items-start justify-between gap-3 border-b border-line bg-linen px-4 py-3");
  const identity = el("div");
  identity.append(el("p", "text-xs font-medium tracking-[0.16em] text-brass uppercase", entityName(invoice.entityId)));
  identity.append(el("p", "font-serif text-xl text-iris", entity?.tradeName || entityName(invoice.entityId)));
  identity.append(el("p", "mt-1 text-xs text-mute", "Micro-entreprise"));
  head.append(identity);
  const meta = el("div", "text-right text-xs text-mute");
  meta.append(el("p", "font-medium text-ink", invoice.number));
  meta.append(el("p", "mt-1", dateLabel(invoice.issuedOn)));
  head.append(meta);
  sheet.append(head);

  const bodyBox = el("div", "px-4 py-4");
  bodyBox.append(el("p", "text-sm text-ink", `SIRET ${entity?.siret ?? ""}`));
  if (invoice.sapCents > 0 && entity?.sapAgreement) {
    bodyBox.append(el("p", "mt-1 text-sm text-mute", `Agrément SAP ${entity.sapAgreement}`));
  }
  const own = visibleLines(dossier).filter((line) => line.entityId === invoice.entityId);
  if (own.length) bodyBox.append(lineTable(own));
  const foot = el("div", "mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-3");
  const sums = el("p", "text-sm text-mute");
  sums.append(document.createTextNode(`SAP ${formatCents(invoice.sapCents)} · hors SAP ${formatCents(invoice.nonSapCents)} · `));
  sums.append(el("strong", "text-base text-iris", `Total ${formatCents(invoice.amountCents)}`));
  foot.append(sums);
  const state = invoice.status === "PAYEE" ? "Payée" : "En attente de règlement";
  foot.append(el("span", `rounded-full px-2.5 py-1 text-xs font-medium ${invoice.status === "PAYEE" ? "bg-sand text-iris" : "bg-brass text-white"}`, state));
  bodyBox.append(foot);
  const terms = body.entities[0]?.terms;
  for (const sentence of [entity?.invoiceMentions, terms?.sapCredit, terms?.latePenalty].filter(Boolean) as string[]) {
    bodyBox.append(el("p", "mt-3 text-xs leading-relaxed text-mute", sentence));
  }

  const actions = el("div", "mt-4 flex flex-wrap items-center gap-3");
  const pdf = el("a", "inline-flex rounded-full border border-line bg-linen px-4 py-2 text-sm font-medium text-iris", "Télécharger le PDF");
  pdf.href = `/api/factures/${encodeURIComponent(invoice.id)}.pdf`;
  actions.append(pdf);
  if (payable) {
    const pay = el(
      "button",
      "cursor-pointer rounded-full bg-iris px-4 py-2 text-sm font-medium text-white",
      `Régler ${entityName(invoice.entityId)} · ${formatCents(invoice.amountCents)}`,
    );
    pay.type = "button";
    pay.addEventListener("click", () => openPayDialog(body, dossier, invoice.id));
    actions.append(pay);
  }
  bodyBox.append(actions);
  sheet.append(bodyBox);
  return sheet;
}

function lineTable(lines: Line[]) {
  const scroller = el("div", "mt-4 overflow-x-auto rounded-xl border border-line");
  const table = el("table", "w-full min-w-[44rem] border-collapse text-sm");
  const thead = el("thead", "bg-linen text-left text-[0.7rem] tracking-[0.12em] text-brass uppercase");
  const headRow = el("tr");
  for (const label of ["Désignation", "Mesure", "Qté", "Prix unitaire", "Total", "Régime"]) {
    headRow.append(el("th", "px-3 py-2 font-medium whitespace-nowrap", label));
  }
  thead.append(headRow);
  const tbody = el("tbody");
  for (const line of lines) {
    const qty = quantityOf(line.detail);
    const row = el("tr", "border-t border-line bg-paper");
    row.append(el("td", "px-3 py-2 font-medium text-ink", line.label));
    row.append(el("td", "px-3 py-2 text-mute", line.detail || "—"));
    row.append(el("td", "px-3 py-2 tabular-nums text-ink", qty.toLocaleString("fr-FR")));
    row.append(el("td", "px-3 py-2 tabular-nums text-mute", formatCents(Math.round(line.amountCents / qty))));
    row.append(el("td", "px-3 py-2 font-medium text-iris tabular-nums", formatCents(line.amountCents)));
    const regime = el("td", "px-3 py-2");
    regime.append(regimeBadge(line.nature));
    row.append(regime);
    tbody.append(row);
  }
  table.append(thead, tbody);
  scroller.append(table);
  return scroller;
}

let reload = async () => {};
let devNotice = "";
let payingId: string | null = null;
let payingInvoiceId: string | null = null;
let payDialog: HTMLDialogElement | null = null;
let openDossierId: string | null = null;
let pendingVolet: { dossierId: string; entityId: BundleEntity } | null = null;
let signing = false;

function ensurePayDialog() {
  if (payDialog) return payDialog;
  const dialog = document.createElement("dialog");
  dialog.id = "paiement-dossier";
  dialog.className =
    "fixed top-1/2 left-1/2 m-0 max-h-[90vh] w-[min(36rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-3xl border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-iris-deep/40";
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    payingId = null;
  });
  document.body.append(dialog);
  payDialog = dialog;
  return dialog;
}

function paintPay(body: Payload, dossier: Dossier) {
  const dialog = ensurePayDialog();
  dialog.replaceChildren();
  const box = el("div", "p-6 sm:p-7");
  box.append(el("h2", "font-serif text-2xl text-iris", dossier.addressLabel));
  const invoices = orderedInvoices(dossier);
  const total = invoices.reduce((sum, invoice) => sum + invoice.amountCents, 0);
  box.append(el("p", "mt-3 font-serif text-3xl text-iris", formatCents(total)));
  box.append(
    el(
      "p",
      "mt-2 text-sm leading-relaxed",
      invoices.length > 1
        ? "Deux montants à régler, un pour chaque entreprise. Le dossier est soldé lorsque les deux sont payés."
        : "Un seul règlement pour cette prestation.",
    ),
  );
  const list = el("ul", "mt-4 space-y-3");
  for (const invoice of invoices) {
    const item = el("li", "rounded-2xl border border-line px-4 py-3");
    const paid = invoice.status === "PAYEE";
    item.append(el("p", "text-sm font-medium text-ink", `${entityName(invoice.entityId)} · ${formatCents(invoice.amountCents)}`));
    item.append(el("p", "text-xs text-mute", `${invoice.number} · ${paid ? "Payé" : "À régler"}`));
    if (!paid) {
      const pay = el("button", "mt-3 w-full cursor-pointer rounded-full bg-iris px-4 py-2 text-sm font-medium text-white sm:w-auto", `Régler ${entityName(invoice.entityId)}`);
      pay.type = "button";
      if (payingInvoiceId === invoice.id) pay.disabled = true;
      pay.addEventListener("click", () => {
        if (payingInvoiceId) return;
        payingInvoiceId = invoice.id;
        pay.disabled = true;
        pay.textContent = "Règlement en cours…";
        void fetch(`/api/espace/factures/${encodeURIComponent(invoice.id)}/payer`, { method: "POST", credentials: "same-origin" }).finally(() => {
          payingInvoiceId = null;
          void reload();
        });
      });
      item.append(pay);
    }
    list.append(item);
  }
  box.append(list);
  if (invoices.length > 0 && invoices.every((invoice) => invoice.status === "PAYEE")) {
    box.append(el("p", "mt-4 text-base font-medium text-iris", invoices.length > 1 ? "Les deux volets sont réglés." : "Ce règlement est enregistré."));
  }
  const close = el("button", "mt-4 cursor-pointer text-sm text-mute underline", "Fermer");
  close.type = "button";
  close.addEventListener("click", () => dialog.close());
  box.append(close);
  dialog.append(box);
}

function openPayDialog(body: Payload, dossier: Dossier, _invoiceId?: string) {
  payingId = dossier.id;
  paintPay(body, dossier);
  const dialog = ensurePayDialog();
  if (!dialog.open) dialog.showModal();
}

function refreshPayDialog(body: Payload) {
  if (!payingId || !payDialog?.open) return;
  const dossier = body.dossiers.find((item) => item.id === payingId);
  if (!dossier) {
    payDialog.close();
    return;
  }
  paintPay(body, dossier);
}
