import { statusLabel, mapsUrl, type ClientRequestStatus } from "../../lib/dossier-status";
import { formatCents, formatRatio } from "../../lib/money";

interface RatioView {
  caSapCents: number;
  caNonSapCents: number;
  caTotalCents: number;
  ratioSap: number | null;
  ratioNonSap: number | null;
  headroomNonSapCents: number;
  overLimit: boolean;
}

interface Gauge {
  id: string;
  legalName: string;
  siret: string;
  alert: "OK" | "APPROCHE" | "DEPASSEMENT";
  pilotage: RatioView;
  officiel: RatioView;
}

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

interface PlannedLine {
  id: string;
  label: string;
  amountCents: number;
  nature: "SAP" | "NON_SAP";
  entityId: "IRIS" | "GREENWAVE" | null;
  guard: "OK" | "APPROCHE" | "BLOQUE";
}

interface Dossier {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  addressLabel: string;
  message: string;
  status: ClientRequestStatus;
  createdAt: string;
  openedAt: string | null;
  indicativeCents: number;
  settlement: "AUCUN" | "PARTIEL" | "COMPLET";
  allocation: { scenario: string; canEmit: boolean; lines: PlannedLine[] } | null;
  invoices: Invoice[];
}

interface Payload {
  ok: boolean;
  message?: string;
  dev?: boolean;
  gauges: Gauge[];
  dossiers: Dossier[];
}

type Stage = "demandes" | "signes" | "facturation";

const stages: { id: Stage; label: string; hash: string }[] = [
  { id: "demandes", label: "Demandes de devis", hash: "#demandes" },
  { id: "signes", label: "Devis signés", hash: "#signes" },
  { id: "facturation", label: "Facturation", hash: "#facturation" },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const journey = ["Demande de devis", "Devis proposé", "Devis signé", "Facturation"];

function journeyIndex(dossier: Dossier): number {
  if (dossier.invoices.length > 0 || dossier.status === "EN_COURS_EXECUTION" || dossier.status === "TERMINE") return 3;
  if (dossier.status === "DEVIS_SIGNE") return 2;
  if (dossier.status === "DEVIS_ENVOYE") return 1;
  return 0;
}

function journeyTrack(dossier: Dossier) {
  const current = journeyIndex(dossier);
  const wrap = el("div");
  const list = el("ol", "mt-4 grid gap-2 sm:grid-cols-4");
  journey.forEach((label, index) => {
    const tone = index === current ? "bg-iris text-white" : index < current ? "bg-sand text-iris" : "bg-paper text-mute";
    const item = el("li", `rounded-2xl px-3 py-2 text-sm ring-1 ring-line ${tone}`);
    item.textContent = `${index + 1}. ${label}`;
    list.append(item);
  });
  wrap.append(list);
  if (current === 3) {
    const paid = dossier.invoices.length > 0 && dossier.invoices.every((invoice) => invoice.status === "PAYEE");
    const waiting = dossier.invoices.some((invoice) => invoice.status !== "PAYEE");
    wrap.append(el("p", "mt-2 text-sm text-mute", paid ? "Règlement complet." : waiting ? "Factures émises, règlement en attente." : "Factures à émettre."));
  }
  return wrap;
}

function stageOf(dossier: Dossier): Stage {
  if (dossier.invoices.length > 0) return "facturation";
  if (dossier.status === "DEVIS_SIGNE") return "signes";
  return "demandes";
}

function currentStage(): Stage {
  const hash = location.hash.replace("#", "");
  if (hash === "signes" || hash === "facturation") return hash;
  return "demandes";
}

function alertText(alert: Gauge["alert"]) {
  if (alert === "DEPASSEMENT") return "Plafond 30 % dépassé";
  if (alert === "APPROCHE") return "Approche des 30 % hors SAP";
  return "Sous le seuil d'alerte";
}

function gaugeCard(gauge: Gauge) {
  const card = el("article", "rounded-[1.5rem] bg-paper p-5 ring-1 ring-line");
  card.append(el("h2", "font-serif text-3xl", gauge.legalName), el("p", "mt-1 text-xs text-mute", `SIRET ${gauge.siret}`));
  const non = Math.round((gauge.pilotage.ratioNonSap ?? 0) * 100);
  const bar = el("div", "mt-4 h-3 overflow-hidden rounded-full bg-sand");
  const hors = el("div", gauge.alert === "DEPASSEMENT" ? "h-full bg-iris" : "h-full bg-brass");
  hors.style.width = `${Math.min(100, non)}%`;
  bar.append(hors);
  card.append(bar);
  card.append(
    el("p", "mt-3 text-sm", `Hors SAP ${formatRatio(gauge.pilotage.ratioNonSap)} · SAP ${formatRatio(gauge.pilotage.ratioSap)}`),
    el("p", "mt-1 text-sm text-mute", `CA piloté ${formatCents(gauge.pilotage.caTotalCents)} dont hors SAP ${formatCents(gauge.pilotage.caNonSapCents)}`),
    el("p", "mt-1 text-sm text-mute", `Encaissé URSSAF ${formatCents(gauge.officiel.caTotalCents)} · marge hors SAP ${formatCents(gauge.pilotage.headroomNonSapCents)}`),
    el("p", "mt-2 text-sm font-medium", alertText(gauge.alert)),
  );
  return card;
}

function monthKey(date: string) {
  return date.slice(0, 7);
}

function urssafTable(dossiers: Dossier[], year: string, month: string, client: string) {
  const box = el("div", "mt-4 overflow-x-auto");
  const table = el("table", "w-full text-left text-sm");
  const head = el("tr");
  for (const label of ["Entité", "Facturé", "Encaissé", "SAP encaissé", "Hors SAP encaissé"]) head.append(el("th", "py-2 pr-3 font-medium", label));
  table.append(el("thead").appendChild(head).parentElement!);
  const body = el("tbody");
  for (const entity of ["IRIS", "GREENWAVE"] as const) {
    const invoices = dossiers.flatMap((dossier) => {
      if (client && dossier.email !== client) return [];
      return dossier.invoices.filter((invoice) => invoice.entityId === entity && invoice.issuedOn.startsWith(year) && (!month || monthKey(invoice.issuedOn) === `${year}-${month}`));
    });
    const paid = invoices.filter((invoice) => invoice.status === "PAYEE");
    const row = el("tr", "border-t border-line");
    row.append(
      el("td", "py-2 pr-3", entity === "IRIS" ? "Iris" : "Greenwave"),
      el("td", "py-2 pr-3", formatCents(invoices.reduce((sum, invoice) => sum + invoice.amountCents, 0))),
      el("td", "py-2 pr-3", formatCents(paid.reduce((sum, invoice) => sum + invoice.amountCents, 0))),
      el("td", "py-2 pr-3", formatCents(paid.reduce((sum, invoice) => sum + invoice.sapCents, 0))),
      el("td", "py-2 pr-3", formatCents(paid.reduce((sum, invoice) => sum + invoice.nonSapCents, 0))),
    );
    body.append(row);
  }
  table.append(body);
  box.append(table);
  return box;
}

async function post(url: string) {
  const response = await fetch(url, { method: "POST", credentials: "same-origin" });
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  if (!response.ok || !body.ok) throw new Error(body.message || "Action impossible.");
  return body;
}

export function mountAdminDashboard() {
  const root = document.querySelector<HTMLElement>("[data-admin-dashboard]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  let payload: Payload | null = null;
  let devNote = "";

  const load = async () => {
    const response = await fetch("/api/admin/pilotage", { credentials: "same-origin" });
    const body = (await response.json().catch(() => ({}))) as Payload;
    root.replaceChildren();
    if (!response.ok || !body.ok) {
      root.append(el("p", "text-sm", body.message || "Connectez-vous avec le compte administrateur."));
      const link = el("a", "mt-3 inline-flex text-sm font-medium text-iris underline", "Aller à la connexion");
      link.href = "/compte";
      root.append(link);
      return;
    }
    payload = body;
    render();
  };

  const devAction = async (action: "reset" | "etape", note: HTMLElement) => {
    note.textContent = "Enregistrement…";
    try {
      const response = await fetch("/api/admin/dev/parcours", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; dossier?: Dossier };
      if (!response.ok || !result.ok) throw new Error(result.message || "Action impossible.");
      devNote = result.message || "Étape enregistrée.";
      if (result.dossier) history.replaceState(null, "", stages.find((item) => item.id === stageOf(result.dossier!))?.hash ?? "#demandes");
      await load();
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : "Action impossible.";
    }
  };

  const render = () => {
    if (!payload) return;
    const body = payload;
    const stage = currentStage();
    root.replaceChildren();

    const tabs = el("div", "flex flex-wrap gap-1 rounded-full bg-sand p-1");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Étapes du circuit");
    const unread = body.dossiers.filter((dossier) => dossier.status === "EN_ATTENTE_VERIFICATION").length;
    for (const item of stages) {
      const count = body.dossiers.filter((dossier) => stageOf(dossier) === item.id).length;
      const button = el("button", "rounded-full px-3 py-2 text-sm font-medium");
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", stage === item.id ? "true" : "false");
      button.classList.add(stage === item.id ? "bg-paper" : "text-mute");
      const suffix = item.id === "demandes" && unread > 0 ? ` · ${unread} nouvelle${unread > 1 ? "s" : ""}` : ` · ${count}`;
      button.textContent = `${item.label}${suffix}`;
      button.addEventListener("click", () => {
        history.replaceState(null, "", item.hash);
        render();
      });
      tabs.append(button);
    }
    if (body.dev) {
      const bar = el("div", "mb-6 rounded-2xl bg-sand/80 p-4 ring-1 ring-line");
      bar.append(el("p", "text-xs font-medium tracking-[0.14em] text-brass uppercase", "Outil de test"));
      bar.append(el("p", "mt-1 text-sm text-mute", "Un seul dossier : Camille Le Gall. Les autres jeux restent en réserve."));
      const reference = body.dossiers[0];
      if (reference) bar.append(journeyTrack(reference));
      const actions = el("div", "mt-3 flex flex-wrap gap-2");
      const note = el("p", "mt-2 text-sm text-mute", devNote);
      const reset = el("button", "rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line", "Réinitialiser la demande");
      const next = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Étape suivante");
      reset.type = "button";
      next.type = "button";
      reset.addEventListener("click", () => void devAction("reset", note));
      next.addEventListener("click", () => void devAction("etape", note));
      actions.append(reset, next);
      bar.append(actions, note);
      root.append(bar);
    }
    root.append(tabs);

    const panel = el("div", "mt-8");
    panel.setAttribute("role", "tabpanel");
    if (stage === "facturation") panel.append(billing(body));
    else panel.append(queue(body, stage));
    root.append(panel);
  };

  const queue = (body: Payload, stage: Exclude<Stage, "facturation">) => {
    const section = el("section");
    const copy =
      stage === "demandes"
        ? "Chaque demande du site arrive dans cette liste. Ouvrir une demande nouvelle la marque consultée. La simulation répartit les lignes entre Iris et Greenwave en tenant compte du plafond de 30 % hors SAP."
        : "Devis signés, pas encore facturés. Ce sont les interventions à planifier. La génération des factures les fait passer dans Facturation.";
    section.append(el("p", "max-w-2xl text-sm leading-relaxed text-mute", copy));
    const list = el("div", "mt-4 grid gap-3");
    const detail = el("div", "mt-4");
    const rows = body.dossiers.filter((dossier) => stageOf(dossier) === stage);
    if (rows.length === 0) {
      list.append(el("p", "rounded-2xl bg-paper px-4 py-6 text-sm text-mute ring-1 ring-line", "Rien dans cette étape pour le moment."));
    }
    for (const dossier of rows) {
      const button = el("button", "w-full rounded-2xl bg-paper px-4 py-3 text-left ring-1 ring-line");
      button.type = "button";
      const unreadRow = dossier.status === "EN_ATTENTE_VERIFICATION";
      button.append(el("span", "text-xs font-medium tracking-[0.14em] text-brass uppercase", unreadRow ? "Nouveau" : statusLabel[dossier.status]));
      button.append(el("span", "mt-1 block font-medium", `${dossier.fullName} · ${formatCents(dossier.indicativeCents)}`));
      button.append(el("span", "mt-1 block text-xs text-mute", `${dossier.addressLabel} · ${new Date(dossier.createdAt).toLocaleDateString("fr-FR")}`));
      button.addEventListener("click", () => {
        void showDetail(dossier.id, button, detail, stage);
      });
      list.append(button);
    }
    section.append(list, detail);
    return section;
  };

  async function postJson(url: string, payload: unknown) {
    const response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string; sessionId?: string; paymentIntentId?: string; clientSecret?: string; url?: string; emailError?: string };
    if (!response.ok || body.ok === false) throw new Error(body.error || body.message || "Paiement impossible");
    return body;
  }

  function paymentBox(dossier: Dossier, done: () => void) {
    const open = dossier.invoices.filter((invoice) => invoice.status !== "PAYEE" && invoice.amountCents > 0);
    const total = open.reduce((sum, invoice) => sum + invoice.amountCents, 0);
    const card = el("article", "rounded-[1.5rem] bg-paper p-5 ring-1 ring-line");
    card.append(el("h2", "font-serif text-2xl", dossier.fullName));
    card.append(el("p", "mt-1 text-sm text-mute", `${dossier.addressLabel} · ${formatCents(total)}`));
    const actions = el("div", "mt-4 flex flex-wrap gap-2");
    const note = el("p", "mt-3 text-sm");
    note.setAttribute("role", "status");
    let busy = false;
    const watch = async (sessionId: string) => {
      const deadline = Date.now() + 180_000;
      while (card.isConnected && Date.now() < deadline) {
        const response = await fetch(`/api/stripe/payment-status?session_id=${encodeURIComponent(sessionId)}`, { credentials: "same-origin" });
        const body = (await response.json().catch(() => ({}))) as { status?: string };
        if (response.ok && body.status === "paid") {
          note.textContent = "Paiement validé avec succès !";
          done();
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
      }
      if (card.isConnected) note.textContent = "Paiement non détecté. Tu peux renvoyer le lien ou encaisser autrement.";
    };
    const tap = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Tap to Pay") as HTMLButtonElement;
    tap.type = "button";
    tap.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      note.textContent = "Ouverture du paiement Stripe…";
      void (async () => {
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (!Capacitor.isNativePlatform()) {
            note.textContent = "Tap to Pay s’encaisse dans l’application installée sur le téléphone.";
            return;
          }
          const created = await postJson("/api/stripe/create-checkout-session", { dossierId: dossier.id, kind: "terminal" });
          if (!created.clientSecret) throw new Error("Terminal indisponible");
          const { StripeTerminal } = await import("../../lib/stripe-terminal");
          await StripeTerminal.collectPaymentMethod({ clientSecret: created.clientSecret });
          await StripeTerminal.processPaymentIntent();
          note.textContent = "Confirmation du paiement…";
          await watch(created.paymentIntentId || "");
        } catch (error) {
          note.textContent = error instanceof Error ? error.message : "Encaissement interrompu.";
        } finally {
          busy = false;
        }
      })();
    });
    const link = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Lien de paiement") as HTMLButtonElement;
    link.type = "button";
    link.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      note.textContent = "Envoi du lien…";
      void postJson("/api/stripe/create-checkout-session", { dossierId: dossier.id })
        .then((created) => {
          note.textContent = created.emailError
            ? `Lien créé. E-mail non envoyé : ${created.emailError}`
            : "En attente de règlement par le client...";
          busy = false;
          if (created.sessionId) return watch(created.sessionId);
        })
        .catch((error: unknown) => {
          busy = false;
          note.textContent = error instanceof Error ? error.message : "Lien impossible.";
        });
    });
    const cash = el("button", "rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line", "Espèces") as HTMLButtonElement;
    cash.type = "button";
    cash.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      note.textContent = "Enregistrement…";
      void post(`/api/admin/dossiers/${encodeURIComponent(dossier.id)}/especes`)
        .then(() => {
          note.textContent = "Paiement validé avec succès !";
          done();
        })
        .catch((error: unknown) => {
          busy = false;
          note.textContent = error instanceof Error ? error.message : "Paiement impossible.";
        });
    });
    actions.append(tap, link, cash);
    card.append(actions, note);
    return card;
  }

  const billing = (body: Payload) => {
    const section = el("section");
    section.append(el("p", "max-w-2xl text-sm leading-relaxed text-mute", "Factures émises, séparées entre Iris et Greenwave. Les deux factures d'un dossier doivent être payées. L'encaissé est le montant à déclarer à l'URSSAF, avec la part SAP et la part hors SAP."));
    const gauges = el("div", "mt-4 grid gap-4 lg:grid-cols-2");
    body.gauges.forEach((gauge) => gauges.append(gaugeCard(gauge)));
    section.append(gauges);
    const due = body.dossiers.filter((dossier) => dossier.invoices.some((invoice) => invoice.status !== "PAYEE" && invoice.amountCents > 0));
    if (due.length > 0) {
      const payments = el("div", "mt-8 grid gap-4");
      payments.append(el("h2", "font-serif text-3xl", "Règlement"));
      payments.append(el("p", "max-w-2xl text-sm leading-relaxed text-mute", "Même compte Stripe que l'encaissement terrain : Tap to Pay, lien de paiement ou espèces. Un règlement valide toute la prestation."));
      for (const dossier of due) payments.append(paymentBox(dossier, () => void load()));
      section.append(payments);
    }

    const columns = el("div", "mt-8 grid gap-4 lg:grid-cols-2");
    for (const entity of ["IRIS", "GREENWAVE"] as const) {
      const card = el("article", "rounded-[1.5rem] bg-paper p-5 ring-1 ring-line");
      card.append(el("h2", "font-serif text-3xl", entity === "IRIS" ? "Iris" : "Greenwave"));
      const invoices = body.dossiers.flatMap((dossier) => dossier.invoices.filter((invoice) => invoice.entityId === entity).map((invoice) => ({ invoice, dossier })));
      if (invoices.length === 0) card.append(el("p", "mt-3 text-sm text-mute", "Aucune facture."));
      for (const { invoice, dossier } of invoices) {
        const row = el("div", "mt-4 border-t border-line pt-3 text-sm");
        row.append(el("p", "font-medium", `${dossier.fullName} · ${invoice.number}`));
        row.append(el("p", "mt-1 text-mute", `${formatCents(invoice.amountCents)} · SAP ${formatCents(invoice.sapCents)} · hors SAP ${formatCents(invoice.nonSapCents)}`));
        row.append(el("p", "mt-1", invoice.status === "PAYEE" ? "Payée" : "En attente de paiement"));
        const actions = el("div", "mt-2 flex flex-wrap gap-3");
        const pdf = el("a", "font-medium text-iris underline", "Télécharger le PDF");
        pdf.href = `/api/factures/${encodeURIComponent(invoice.id)}.pdf`;
        actions.append(pdf);
        const again = el("button", "rounded-full bg-paper px-3 py-1 text-sm ring-1 ring-line", "Renvoyer par e-mail");
        again.type = "button";
        again.addEventListener("click", () => {
          void post(`/api/admin/factures/${encodeURIComponent(invoice.id)}/renvoyer`)
            .then((body) => {
              row.append(el("p", "mt-2 text-sm text-iris", body.message || "E-mail renvoyé."));
            })
            .catch((error: unknown) => {
              row.append(el("p", "mt-2 text-sm", error instanceof Error ? error.message : "Envoi impossible."));
            });
        });
        actions.append(again);
        row.append(actions);
        card.append(row);
      }
      columns.append(card);
    }
    section.append(columns);

    const urssaf = el("div", "mt-10");
    urssaf.append(el("h2", "font-serif text-3xl", "Déclarations URSSAF"));
    const filters = el("div", "mt-4 flex flex-wrap gap-3");
    const year = el("select", "quote-field") as HTMLSelectElement;
    const month = el("select", "quote-field") as HTMLSelectElement;
    const client = el("select", "quote-field") as HTMLSelectElement;
    for (const value of ["2026", "2025"]) {
      const option = el("option", "", value);
      option.value = value;
      year.append(option);
    }
    month.append(el("option", "", "Toute l'année"));
    for (let index = 1; index <= 12; index += 1) {
      const option = el("option", "", new Date(2026, index - 1, 1).toLocaleDateString("fr-FR", { month: "long" }));
      option.value = String(index).padStart(2, "0");
      month.append(option);
    }
    const everyone = el("option", "", "Tous les clients");
    everyone.value = "";
    client.append(everyone);
    const seen = new Set<string>();
    for (const dossier of body.dossiers) {
      if (seen.has(dossier.email)) continue;
      seen.add(dossier.email);
      const option = el("option", "", dossier.fullName);
      option.value = dossier.email;
      client.append(option);
    }
    const host = el("div");
    const paint = () => {
      host.replaceChildren(urssafTable(body.dossiers, year.value, month.value, client.value));
    };
    year.addEventListener("change", paint);
    month.addEventListener("change", paint);
    client.addEventListener("change", paint);
    filters.append(year, month, client);
    urssaf.append(filters, host);
    section.append(urssaf);
    paint();
    return section;
  };

  async function showDetail(id: string, source: HTMLButtonElement, detail: HTMLElement, stage: Exclude<Stage, "facturation">) {
    detail.replaceChildren(el("p", "text-sm text-mute", "Ouverture…"));
    const response = await fetch(`/api/admin/dossiers/${encodeURIComponent(id)}/ouvrir`, { method: "POST", credentials: "same-origin" });
    const opened = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; dossier?: Dossier };
    if (!response.ok || !opened.dossier) {
      detail.replaceChildren(el("p", "text-sm", opened.message || "Ouverture impossible."));
      return;
    }
    const dossier = opened.dossier;
    const badge = source.querySelector("span");
    if (badge) badge.textContent = dossier.status === "EN_ATTENTE_VERIFICATION" ? "Nouveau" : statusLabel[dossier.status];
    const card = el("article", "rounded-[1.5rem] bg-paper p-5 ring-1 ring-line");
    card.append(el("h3", "font-serif text-2xl", dossier.fullName));
    card.append(el("p", "mt-1 text-sm text-mute", statusLabel[dossier.status]));
    card.append(el("p", "mt-3 text-sm", dossier.addressLabel));
    card.append(el("p", "text-sm text-mute", `${dossier.email} · ${dossier.phone}`));
    if (dossier.message) card.append(el("p", "mt-2 text-sm", dossier.message));
    const maps = el("a", "mt-3 inline-flex text-sm font-medium text-iris underline", "Ouvrir dans Google Maps");
    maps.href = mapsUrl(dossier.addressLabel);
    maps.target = "_blank";
    maps.rel = "noreferrer";
    card.append(maps);
    const actions = el("div", "mt-4 flex flex-wrap gap-2");
    const note = el("p", "mt-3 text-sm text-mute");
    const addAction = (label: string, url: string, pending = "Enregistrement…") => {
      const button = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", label);
      button.type = "button";
      button.addEventListener("click", () => {
        note.textContent = pending;
        void post(url)
          .then((body) => {
            if (!body.message) {
              void load();
              return;
            }
            note.textContent = body.message;
            window.setTimeout(() => void load(), 1800);
          })
          .catch((error: unknown) => {
            note.textContent = error instanceof Error ? error.message : "Action impossible.";
          });
      });
      actions.append(button);
    };
    if (stage === "demandes") {
      const simulate = el("button", "rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line", "Simuler la répartition");
      simulate.type = "button";
      simulate.addEventListener("click", () => {
        note.textContent = "Calcul…";
        void fetch(`/api/admin/dossiers/${encodeURIComponent(dossier.id)}/repartir`, { method: "POST", credentials: "same-origin" })
          .then(async (result) => {
            const allocationBody = (await result.json().catch(() => ({}))) as { ok?: boolean; message?: string; allocation?: Dossier["allocation"] };
            if (!result.ok || !allocationBody.allocation) throw new Error(allocationBody.message || "Répartition impossible.");
            note.textContent = allocationBody.allocation.canEmit ? "Répartition possible." : "Émission bloquée : une entité dépasserait 30 % hors SAP.";
            const box = el("div", "mt-3");
            box.append(el("p", "text-sm font-medium", allocationBody.allocation.scenario));
            for (const line of allocationBody.allocation.lines) {
              box.append(el("p", "text-sm text-mute", `${line.label} · ${formatCents(line.amountCents)} · ${line.nature} · ${line.entityId ?? "sans entité"} · ${line.guard}`));
            }
            card.append(box);
          })
          .catch((error: unknown) => {
            note.textContent = error instanceof Error ? error.message : "Répartition impossible.";
          });
      });
      actions.append(simulate);
      if (!dossier.allocation) addAction("Émettre le devis", `/api/admin/dossiers/${encodeURIComponent(dossier.id)}/devis`, "Émission et envoi…");
      if (dossier.status === "DEVIS_ENVOYE") addAction("Marquer signé", `/api/admin/dossiers/${encodeURIComponent(dossier.id)}/signer`);
    }
    if (stage === "signes") {
      const button = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Générer les factures");
      button.type = "button";
      button.addEventListener("click", () => {
        note.textContent = "Émission et envoi…";
        void post(`/api/admin/dossiers/${encodeURIComponent(dossier.id)}/facturer`)
          .then((body) => {
            note.textContent = `${body.message || "Factures émises."} Le règlement est dans Facturation.`;
            if (location.hash !== "#facturation") location.hash = "facturation";
            window.setTimeout(() => void load(), 600);
          })
          .catch((error: unknown) => {
            note.textContent = error instanceof Error ? error.message : "Action impossible.";
          });
      });
      actions.append(button);
    }
    card.append(actions, note);
    if (dossier.allocation) {
      card.append(el("p", "mt-4 text-sm font-medium", `Scénario ${dossier.allocation.scenario}${dossier.allocation.canEmit ? "" : " — émission bloquée"}`));
      for (const line of dossier.allocation.lines) {
        card.append(el("p", "text-sm text-mute", `${line.label} · ${formatCents(line.amountCents)} · ${line.nature} · ${line.entityId ?? "sans entité"} · ${line.guard}`));
      }
    }
    detail.replaceChildren(card);
  }

  window.addEventListener("hashchange", () => {
    if (root.isConnected) render();
  });
  void load();
}
