import { armNfcSound, signalNfc } from "../../lib/nfc-feedback";
import { toolIdFromRecords, type NdefRecord } from "../../lib/nfc-ndef";
import { startNfcRead, stopNfc, type NfcAvailability } from "../../lib/nfc-session";
import type { Tool } from "../../server/parc-store";

const primary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-iris px-4 py-2 text-sm font-medium text-white";
const secondary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-paper px-4 py-2 text-sm font-medium text-iris ring-1 ring-line";
const quiet = "cursor-pointer text-sm font-medium text-mute underline decoration-line underline-offset-2";

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function field(label: string, input: HTMLInputElement): HTMLLabelElement {
  const wrap = document.createElement("label");
  wrap.className = "block text-sm";
  wrap.append(el("span", "font-medium", label), input);
  input.className = "quote-field mt-1";
  return wrap;
}

async function send(url: string, method: string, body?: unknown): Promise<{ tools: Tool[]; message?: string }> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; tools?: Tool[]; message?: string };
  if (!response.ok || payload.ok === false) throw new Error(payload.message || "Action impossible.");
  return { tools: payload.tools ?? [] };
}

function availabilityText(state: NfcAvailability): string {
  if (state === "waiting") return "NFC actif. Approchez une puce pour cocher l'outil.";
  if (state === "disabled") return "Activez le NFC dans les réglages du téléphone.";
  return "Le scan NFC fonctionne dans l'application Android, lorsque cette page est au premier plan.";
}

export function mountChecklist(): void {
  const root = document.querySelector<HTMLElement>("[data-checklist]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  const abort = new AbortController();
  let tools: Tool[] = [];
  let admin = false;
  let checked = new Set<string>();
  let query = "";
  let managing = false;
  let editing: string | null = null;
  let scanNote = "Chargement du parc…";
  let highlighted = "";
  let highlightTimer = 0;
  let appListener: { remove: () => Promise<void> } | null = null;
  let listening = false;

  const status = el("p", "text-sm leading-relaxed text-iris");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const count = el("p", "mt-4 text-sm font-medium text-ink");
  const bar = el("div", "mt-2 h-1.5 overflow-hidden rounded-full bg-sand");
  const barFill = el("div", "h-full bg-iris");
  bar.append(barFill);
  const actions = el("div", "mt-4 flex flex-wrap gap-2");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Rechercher un outil";
  search.className = "quote-field mt-4";
  search.setAttribute("aria-label", "Rechercher un outil");
  search.autocomplete = "off";
  const list = el("ul", "mt-2 divide-y divide-line");
  const empty = el("p", "mt-4 text-sm text-mute");
  const manage = el("div", "mt-8");
  const formNote = el("p", "mt-3 text-sm text-mute");
  formNote.setAttribute("role", "status");

  root.replaceChildren(status, count, bar, actions, search, empty, list, manage, formNote);
  armNfcSound();

  const leave = () => {
    abort.abort();
    window.clearTimeout(highlightTimer);
    void appListener?.remove();
    appListener = null;
    void stopNfc();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void listen();
    else void stopNfc();
  }, { signal: abort.signal });
  document.addEventListener("astro:before-swap", leave, { once: true });
  window.addEventListener("pagehide", leave, { once: true });

  search.addEventListener("input", () => {
    query = search.value;
    paintList();
  });

  function visible(): Tool[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return tools;
    return tools.filter((tool) =>
      `${tool.name} ${tool.category} ${tool.id}`.toLowerCase().includes(needle),
    );
  }

  function paintStatus(): void {
    status.textContent = scanNote;
    const present = tools.filter((tool) => checked.has(tool.id)).length;
    const missing = tools.length - present;
    const presentLabel = present > 1 ? "présents" : "présent";
    const missingLabel = missing > 1 ? "manquants" : "manquant";
    count.textContent = tools.length === 0 ? "Aucun outil dans le parc." : `${present} ${presentLabel} · ${missing} ${missingLabel}`;
    const ratio = tools.length === 0 ? 0 : present / tools.length;
    bar.hidden = tools.length === 0;
    barFill.style.width = `${Math.round(ratio * 100)}%`;
    count.hidden = false;
  }

  function paintList(): void {
    const rows = visible();
    list.replaceChildren();
    empty.textContent = tools.length === 0 ? "" : rows.length === 0 ? "Aucun outil ne correspond à la recherche." : "";
    search.hidden = tools.length === 0;
    for (const tool of rows) {
      const present = checked.has(tool.id);
      const item = el(
        "li",
        `flex items-center gap-3 py-3 ${present ? "opacity-70" : ""} ${highlighted === tool.id ? "rounded-xl bg-sand px-2" : ""}`,
      );
      const mark = el(
        "span",
        `grid size-7 shrink-0 place-items-center rounded-full text-sm ${present ? "bg-iris text-white" : "bg-paper text-mute ring-1 ring-line"}`,
        present ? "✓" : "",
      );
      mark.setAttribute("aria-hidden", "true");
      const text = el("span", "min-w-0 flex-1");
      text.append(el("span", "block text-sm font-medium", tool.name));
      const detail = [tool.category, present ? "Présent" : "Manquant"].filter(Boolean).join(" · ");
      text.append(el("span", "mt-0.5 block text-xs text-mute", detail));
      item.append(mark, text);
      list.append(item);
    }
  }

  function paintActions(): void {
    actions.replaceChildren();
    if (!admin) return;
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = secondary;
    reset.textContent = "Nouvelle session";
    reset.addEventListener("click", () => {
      checked = new Set();
      highlighted = "";
      scanNote = "Session remise à zéro. Approchez une puce.";
      paintStatus();
      paintList();
    });
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = managing ? primary : secondary;
    toggle.textContent = managing ? "Fermer le parc" : "Gérer le parc";
    toggle.addEventListener("click", () => {
      managing = !managing;
      editing = null;
      formNote.textContent = "";
      paintActions();
      paintManage();
    });
    const encode = el("a", secondary, "Encoder une puce");
    encode.setAttribute("href", "/admin/checklist/encoder");
    actions.append(reset, toggle, encode);
  }

  function input(value: string, placeholder: string, label: string): HTMLInputElement {
    const node = document.createElement("input");
    node.value = value;
    node.placeholder = placeholder;
    node.setAttribute("aria-label", label);
    node.autocomplete = "off";
    node.className = "quote-field mt-1";
    return node;
  }

  function paintManage(): void {
    manage.replaceChildren();
    if (!admin || !managing) return;
    manage.append(el("h2", "font-serif text-2xl font-medium tracking-tight", "Parc d'outils"));
    manage.append(el("p", "mt-2 text-sm leading-relaxed text-mute", "Le nom, la catégorie et les notes se modifient librement. L'identifiant écrit sur la puce ne change pas."));

    const form = document.createElement("form");
    form.className = "mt-4 space-y-3 rounded-2xl bg-paper p-4 ring-1 ring-line";
    const name = input("", "Souffleur", "Nom du nouvel outil");
    const id = input("", "souffleur", "Identifiant unique");
    const category = input("", "Thermique", "Catégorie");
    const notes = input("", "Dans le fourgon", "Notes");
    const add = document.createElement("button");
    add.type = "submit";
    add.className = primary;
    add.textContent = "Ajouter l'outil";
    form.append(
      field("Nom", name),
      field("Identifiant", id),
      el("p", "mt-1 text-xs leading-relaxed text-mute", "Laissé vide, il est créé à partir du nom."),
      field("Catégorie", category),
      field("Notes", notes),
      add,
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void run(async () => {
        const body = await send("/api/admin/parc", "POST", {
          name: name.value,
          id: id.value,
          category: category.value,
          notes: notes.value,
        });
        tools = body.tools;
        form.reset();
        formNote.textContent = "Outil ajouté.";
        paintStatus();
        paintList();
        paintManage();
      });
    });
    manage.append(form);

    const editor = el("ul", "mt-4 divide-y divide-line");
    tools.forEach((tool, index) => {
      const item = el("li", "py-4");
      if (editing === tool.id) {
        const editForm = document.createElement("form");
        editForm.className = "space-y-3";
        const editName = input(tool.name, "", "Nom");
        const editCategory = input(tool.category, "", "Catégorie");
        const editNotes = input(tool.notes, "", "Notes");
        const save = document.createElement("button");
        save.type = "submit";
        save.className = primary;
        save.textContent = "Enregistrer";
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = secondary;
        cancel.textContent = "Annuler";
        cancel.addEventListener("click", () => {
          editing = null;
          paintManage();
        });
        const row = el("div", "flex flex-wrap gap-2");
        row.append(save, cancel);
        editForm.append(el("p", "text-xs text-mute", tool.id), field("Nom", editName), field("Catégorie", editCategory), field("Notes", editNotes), row);
        editForm.addEventListener("submit", (event) => {
          event.preventDefault();
          void run(async () => {
            const body = await send(`/api/admin/parc/${encodeURIComponent(tool.id)}`, "PATCH", {
              name: editName.value,
              category: editCategory.value,
              notes: editNotes.value,
            });
            tools = body.tools;
            editing = null;
            formNote.textContent = "Outil modifié.";
            paintStatus();
            paintList();
            paintManage();
          });
        });
        item.append(editForm);
      } else {
        const head = el("div", "flex items-start justify-between gap-3");
        const text = el("div", "min-w-0");
        text.append(el("p", "text-sm font-medium", tool.name));
        text.append(el("p", "mt-0.5 text-xs text-mute", [tool.id, tool.category, tool.notes].filter(Boolean).join(" · ")));
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = quiet;
        remove.textContent = "Supprimer";
        remove.addEventListener("click", () => {
          if (!window.confirm(`Supprimer ${tool.name} du parc ?`)) return;
          void run(async () => {
            const body = await send(`/api/admin/parc/${encodeURIComponent(tool.id)}`, "DELETE");
            tools = body.tools;
            checked.delete(tool.id);
            formNote.textContent = "Outil supprimé.";
            paintStatus();
            paintList();
            paintManage();
          });
        });
        head.append(text, remove);
        const moves = el("div", "mt-3 flex flex-wrap gap-2");
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = secondary;
        edit.textContent = "Modifier";
        edit.addEventListener("click", () => {
          editing = tool.id;
          paintManage();
        });
        moves.append(edit, moveButton("Monter", index > 0, index - 1), moveButton("Descendre", index < tools.length - 1, index + 1));
        item.append(head, moves);
      }
      editor.append(item);

      function moveButton(label: string, enabled: boolean, to: number): HTMLButtonElement {
        const button = document.createElement("button");
        button.type = "button";
        button.className = secondary;
        button.textContent = label;
        button.disabled = !enabled;
        if (!enabled) button.classList.add("opacity-40");
        button.addEventListener("click", () => {
          const ids = tools.map((entry) => entry.id);
          const [moved] = ids.splice(index, 1);
          if (!moved) return;
          ids.splice(to, 0, moved);
          void run(async () => {
            const body = await send("/api/admin/parc/ordre", "POST", { ids });
            tools = body.tools;
            formNote.textContent = "";
            paintList();
            paintManage();
          });
        });
        return button;
      }
    });
    manage.append(editor);
  }

  async function run(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      formNote.textContent = error instanceof Error ? error.message : "Action impossible.";
    }
  }

  function applyScan(records: NdefRecord[]): void {
    const id = toolIdFromRecords(records);
    const tool = id ? tools.find((item) => item.id === id) : undefined;
    if (!tool) {
      scanNote = "Puce inconnue. Elle ne correspond à aucun outil du parc.";
      void signalNfc("unknown");
    } else if (checked.has(tool.id)) {
      scanNote = `${tool.name} est déjà coché.`;
      highlighted = tool.id;
      void signalNfc("again");
    } else {
      checked.add(tool.id);
      scanNote = `${tool.name} coché.`;
      highlighted = tool.id;
      void signalNfc("ok");
    }
    window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => {
      highlighted = "";
      paintList();
    }, 1600);
    paintStatus();
    paintList();
  }

  async function listen(): Promise<void> {
    if (abort.signal.aborted || !admin) return;
    if (document.visibilityState === "hidden") {
      listening = false;
      scanNote = "Le scan NFC reprend lorsque cette page est au premier plan.";
      paintStatus();
      return;
    }
    listening = true;
    await startNfcRead(
      (tag) => {
        if (abort.signal.aborted) return;
        applyScan(tag.records);
      },
      (state) => {
        if (abort.signal.aborted || !listening) return;
        scanNote = availabilityText(state);
        paintStatus();
      },
    );
  }

  async function attachAppState(): Promise<void> {
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return;
      const { App } = await import("@capacitor/app");
      appListener = await App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) void listen();
        else void stopNfc();
      });
    } catch {
      /* Navigateur. */
    }
  }

  void (async () => {
    const [sessionResponse, parcResponse] = await Promise.all([
      fetch("/api/auth/session", { credentials: "same-origin" }),
      fetch("/api/admin/parc", { credentials: "same-origin" }),
    ]);
    if (abort.signal.aborted) return;
    const session = (await sessionResponse.json().catch(() => ({}))) as { role?: string | null };
    const parc = (await parcResponse.json().catch(() => ({}))) as { ok?: boolean; tools?: Tool[]; message?: string };
    if (!parcResponse.ok || parc.ok === false) {
      admin = false;
      scanNote = parc.message || "Réservé à l'administration.";
      search.hidden = true;
      bar.hidden = true;
      count.hidden = true;
      paintStatus();
      return;
    }
    admin = session.role === "admin";
    tools = parc.tools ?? [];
    scanNote = admin ? "Préparation du NFC…" : "Réservé à l'administration.";
    paintActions();
    paintStatus();
    paintList();
    if (!admin) return;
    await attachAppState();
    await listen();
  })();
}
