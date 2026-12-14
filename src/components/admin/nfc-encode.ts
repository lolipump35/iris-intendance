import { armNfcSound, signalNfc } from "../../lib/nfc-feedback";
import { badgeText, googleReviewUrl, manualHttpUrl, ndefTextRecord, ndefUriRecord, toolRecord } from "../../lib/nfc-ndef";
import { startNfcWrite, stopNfc, type WritePhase } from "../../lib/nfc-session";
import type { Tool } from "../../server/parc-store";

type Mode = "outil" | "avis" | "texte" | "url";

const primary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-iris px-4 py-2 text-sm font-medium text-white disabled:opacity-40";
const secondary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-paper px-4 py-2 text-sm font-medium text-iris ring-1 ring-line";

const PHASES: Record<WritePhase, string> = {
  waiting: "En attente de la puce",
  writing: "Écriture en cours",
  success: "Puce écrite",
  locked: "Puce verrouillée",
  incompatible: "Puce non compatible",
  error: "Échec de l'écriture",
  disabled: "NFC désactivé",
  unavailable: "NFC indisponible",
};

const DETAILS: Record<WritePhase, string> = {
  waiting: "Approchez la puce et maintenez-la contre le téléphone.",
  writing: "Ne retirez pas la puce.",
  success: "La puce est prête. Vous pouvez en écrire une autre.",
  locked: "Cette puce est verrouillée et ne peut plus être écrite.",
  incompatible: "Cette puce ne peut pas recevoir ce message.",
  error: "Maintenez la puce contre le téléphone, puis réessayez.",
  disabled: "Activez le NFC dans les réglages du téléphone.",
  unavailable: "L'encodage NFC fonctionne dans l'application Android.",
};

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mountNfcEncode(): void {
  const root = document.querySelector<HTMLElement>("[data-nfc-encode]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  const abort = new AbortController();
  let tools: Tool[] = [];
  let mode: Mode = "outil";
  let armed = false;
  let phase: WritePhase | null = null;

  const statusCard = el("div", "mt-6 rounded-2xl bg-paper p-4 ring-1 ring-line");
  const phaseLabel = el("p", "text-xs font-medium tracking-[0.16em] text-brass uppercase");
  const phaseText = el("p", "mt-2 text-sm leading-relaxed text-ink");
  phaseText.setAttribute("role", "status");
  phaseText.setAttribute("aria-live", "polite");
  statusCard.append(phaseLabel, phaseText);
  const modes = el("div", "mt-6 grid grid-cols-2 gap-2");
  const form = el("div", "mt-4 space-y-3");
  const actions = el("div", "mt-4 flex flex-wrap gap-2");
  root.replaceChildren(statusCard, modes, form, actions);
  armNfcSound();

  const leave = () => {
    abort.abort();
    void stopNfc();
  };
  document.addEventListener("astro:before-swap", leave, { once: true });
  window.addEventListener("pagehide", leave, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void stopNfc();
    else if (armed) void arm();
  }, { signal: abort.signal });

  function show(next: WritePhase | null, detail?: string): void {
    phase = next;
    phaseLabel.textContent = next ? PHASES[next] : "Prêt";
    phaseText.textContent = detail || (next ? DETAILS[next] : "Choisissez ce qu'il faut écrire, puis lancez l'écriture.");
    statusCard.className = `mt-6 rounded-2xl p-4 ring-1 ${next === "success" ? "bg-sand ring-line" : "bg-paper ring-line"}`;
  }

  function disarm(message?: string): void {
    armed = false;
    void stopNfc();
    show(null, message);
    paintActions();
  }

  function payload(): { records: ReturnType<typeof toolRecord>[]; error?: string } | { records?: undefined; error: string } {
    if (mode === "outil") {
      const id = (form.querySelector("select") as HTMLSelectElement | null)?.value ?? "";
      if (!id) return { error: "Choisissez un outil du parc." };
      return { records: [toolRecord(id)] };
    }
    const value = (form.querySelector("input, textarea") as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? "";
    if (mode === "avis") {
      const url = googleReviewUrl(value);
      if (!url) return { error: "Indiquez un identifiant de lieu Google, ou l'URL d'avis complète." };
      return { records: [ndefUriRecord(url)] };
    }
    if (mode === "texte") {
      const text = badgeText(value);
      if (!text) return { error: "Indiquez un texte libre, sans le préfixe d'un outil." };
      return { records: [ndefTextRecord(text)] };
    }
    const url = manualHttpUrl(value);
    if (!url) return { error: "Indiquez une adresse http ou https." };
    return { records: [ndefUriRecord(url)] };
  }

  async function arm(): Promise<void> {
    const next = payload();
    if (!next.records) {
      disarm(next.error);
      return;
    }
    armed = true;
    paintActions();
    await startNfcWrite(next.records, (nextPhase) => {
      if (abort.signal.aborted || !armed) return;
      show(nextPhase);
      if (nextPhase === "success") void signalNfc("ok");
      else if (nextPhase === "locked" || nextPhase === "incompatible" || nextPhase === "error") void signalNfc("error");
    });
  }

  function paintModes(): void {
    modes.replaceChildren();
    const choices: [Mode, string][] = [
      ["outil", "Outil"],
      ["avis", "Avis Google"],
      ["texte", "Texte"],
      ["url", "URL"],
    ];
    for (const [id, label] of choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = id === mode ? primary : secondary;
      button.textContent = label;
      button.setAttribute("aria-pressed", id === mode ? "true" : "false");
      button.addEventListener("click", () => {
        if (mode === id) return;
        mode = id;
        disarm();
        paintModes();
        paintForm();
      });
      modes.append(button);
    }
  }

  function paintForm(): void {
    form.replaceChildren();
    const changed = () => {
      if (armed) disarm("Le contenu a changé. Relancez l'écriture.");
    };
    if (mode === "outil") {
      const label = el("label", "block text-sm");
      label.append(el("span", "font-medium", "Outil du parc"));
      const select = document.createElement("select");
      select.className = "quote-field mt-1";
      select.addEventListener("change", changed);
      if (tools.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Aucun outil dans le parc";
        select.append(option);
        select.disabled = true;
      } else {
        for (const tool of tools) {
          const option = document.createElement("option");
          option.value = tool.id;
          option.textContent = tool.name;
          select.append(option);
        }
      }
      label.append(select);
      form.append(label, el("p", "text-xs leading-relaxed text-mute", "Écrit l'identifiant de l'outil. La checklist le reconnaîtra au scan."));
      return;
    }
    if (mode === "avis") {
      form.append(textField("Lieu Google", "ChIJ… ou URL d'avis", changed), el("p", "text-xs leading-relaxed text-mute", "Écrit le lien d'avis Google, comme une carte à déposer chez le client."));
      return;
    }
    if (mode === "texte") {
      const label = el("label", "block text-sm");
      label.append(el("span", "font-medium", "Texte du badge"));
      const area = document.createElement("textarea");
      area.className = "quote-field mt-1 min-h-24";
      area.maxLength = 180;
      area.addEventListener("input", changed);
      label.append(area);
      form.append(label);
      return;
    }
    form.append(textField("Adresse", "https://", changed));
  }

  function textField(labelText: string, placeholder: string, changed: () => void): HTMLLabelElement {
    const label = document.createElement("label");
    label.className = "block text-sm";
    label.append(el("span", "font-medium", labelText));
    const input = document.createElement("input");
    input.className = "quote-field mt-1";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.addEventListener("input", changed);
    label.append(input);
    return label;
  }

  function paintActions(): void {
    actions.replaceChildren();
    const start = document.createElement("button");
    start.type = "button";
    start.className = primary;
    start.textContent = armed ? "En attente d'une puce" : "Écrire la prochaine puce";
    start.disabled = armed;
    start.addEventListener("click", () => void arm());
    const stop = document.createElement("button");
    stop.type = "button";
    stop.className = secondary;
    stop.textContent = "Arrêter";
    stop.disabled = !armed && phase === null;
    stop.addEventListener("click", () => disarm("Écriture arrêtée."));
    actions.append(start, stop);
  }

  show(null, "Chargement…");

  void (async () => {
    const [sessionResponse, parcResponse] = await Promise.all([
      fetch("/api/auth/session", { credentials: "same-origin" }),
      fetch("/api/admin/parc", { credentials: "same-origin" }),
    ]);
    if (abort.signal.aborted) return;
    const session = (await sessionResponse.json().catch(() => ({}))) as { role?: string | null };
    const parc = (await parcResponse.json().catch(() => ({}))) as { ok?: boolean; tools?: Tool[]; message?: string };
    if (session.role !== "admin" || !parcResponse.ok || parc.ok === false) {
      modes.replaceChildren();
      form.replaceChildren();
      actions.replaceChildren();
      show(null, parc.message || "Réservé à l'administration.");
      return;
    }
    tools = parc.tools ?? [];
    show(null);
    paintModes();
    paintForm();
    paintActions();
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (Capacitor.isNativePlatform()) {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) void stopNfc();
          else if (armed) void arm();
        });
        abort.signal.addEventListener("abort", () => void handle.remove());
      }
    } catch {
      /* Navigateur. */
    }
  })();
}
