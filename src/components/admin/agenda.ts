interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
}

interface Prestation {
  id: string;
  title: string;
  clientName: string;
  address: string;
  notes: string;
  start: string;
  end: string;
  googleEventId: string | null;
}

interface ConflictBody {
  ok?: boolean;
  status?: "ok" | "conflict";
  message?: string;
  conflicts?: CalendarEvent[];
  events?: CalendarEvent[];
  prestations?: Prestation[];
  prestation?: Prestation;
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function when(value: string, allDay = false): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (allDay) return date.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short" });
  return date.toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function localInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function send(url: string, method: string, body?: unknown): Promise<ConflictBody> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = (await response.json().catch(() => ({}))) as ConflictBody;
  if (!response.ok || payload.ok === false) throw new Error(payload.message || "Action impossible.");
  return payload;
}

export function mountAgenda(): void {
  const root = document.querySelector<HTMLElement>("[data-agenda]");
  if (!root || root.dataset.bound === "true") return;
  root.dataset.bound = "true";

  const note = el("p", "mt-3 text-sm text-mute");
  note.setAttribute("role", "status");
  const form = document.createElement("form");
  form.className = "mt-8 grid gap-3 rounded-[1.5rem] bg-paper p-5 ring-1 ring-line sm:grid-cols-2";
  const fields: Array<[string, string, string]> = [
    ["title", "Titre", "text"],
    ["clientName", "Client", "text"],
    ["address", "Adresse", "text"],
    ["notes", "Notes", "text"],
    ["start", "Début", "datetime-local"],
    ["end", "Fin", "datetime-local"],
  ];
  const inputs = new Map<string, HTMLInputElement>();
  for (const [name, label, type] of fields) {
    const wrap = el("label", name === "notes" || name === "address" ? "block text-sm sm:col-span-2" : "block text-sm");
    wrap.append(el("span", "font-medium", label));
    const input = document.createElement("input");
    input.className = "quote-field mt-1";
    input.name = name;
    input.type = type;
    input.required = name !== "notes";
    wrap.append(input);
    inputs.set(name, input);
    form.append(wrap);
  }
  const editing = el("input", "hidden") as HTMLInputElement;
  editing.type = "hidden";
  editing.name = "id";
  form.append(editing);
  const actions = el("div", "flex flex-wrap gap-2 sm:col-span-2");
  const check = el("button", "rounded-full bg-paper px-4 py-2 text-sm ring-1 ring-line", "Vérifier le créneau") as HTMLButtonElement;
  check.type = "button";
  const save = el("button", "rounded-full bg-iris px-4 py-2 text-sm font-medium text-white", "Enregistrer la prestation") as HTMLButtonElement;
  save.type = "submit";
  actions.append(check, save);
  form.append(actions);
  form.append(note);

  const list = el("div", "mt-8 space-y-3");
  root.replaceChildren(form, list);

  const startInput = inputs.get("start");
  const endInput = inputs.get("end");
  const alignEnd = () => {
    if (!startInput || !endInput) return;
    const start = new Date(startInput.value);
    if (!startInput.value || Number.isNaN(start.getTime())) return;
    const end = new Date(endInput.value);
    if (!endInput.value || Number.isNaN(end.getTime()) || end <= start) {
      endInput.value = localInput(new Date(start.getTime() + 60 * 60 * 1000).toISOString());
    }
  };
  startInput?.addEventListener("input", alignEnd);
  startInput?.addEventListener("change", alignEnd);

  const payloadOf = (): {
    title: string;
    clientName: string;
    address: string;
    notes: string;
    start: string;
    end: string;
  } | null => {
    const start = new Date(startInput?.value ?? "");
    const end = new Date(endInput?.value ?? "");
    if (!startInput?.value || !endInput?.value || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      note.textContent = "Indiquez un début et une fin valides.";
      return null;
    }
    if (end <= start) {
      note.textContent = "La fin doit être après le début.";
      return null;
    }
    return {
      title: inputs.get("title")?.value.trim() ?? "",
      clientName: inputs.get("clientName")?.value.trim() ?? "",
      address: inputs.get("address")?.value.trim() ?? "",
      notes: inputs.get("notes")?.value.trim() ?? "",
      start: start.toISOString(),
      end: end.toISOString(),
    };
  };

  const owned = new Map<string, Prestation>();
  let known: Prestation[] = [];

  const draw = (events: CalendarEvent[], prestations: Prestation[]) => {
    known = prestations;
    owned.clear();
    for (const prestation of prestations) {
      if (prestation.googleEventId) owned.set(prestation.googleEventId, prestation);
    }
    list.replaceChildren();
    if (events.length === 0) {
      list.append(el("p", "text-sm text-mute", "Rien sur cette période dans l'agenda partagé."));
      return;
    }
    for (const event of events) {
      const prestation = owned.get(event.id);
      const card = el("article", "rounded-2xl bg-paper p-4 ring-1 ring-line");
      card.append(el("p", "text-xs font-medium tracking-[0.14em] text-brass uppercase", prestation ? "Prestation Iris" : event.allDay ? "Journée" : "Agenda"));
      card.append(el("h2", "mt-1 font-serif text-2xl", event.title));
      card.append(el("p", "mt-1 text-sm text-mute", event.allDay ? when(event.start, true) : `${when(event.start)} – ${when(event.end)}`));
      if (event.location) card.append(el("p", "mt-2 text-sm", event.location));
      if (prestation) {
        const row = el("div", "mt-3 flex flex-wrap gap-2");
        const edit = el("button", "rounded-full bg-paper px-3 py-1 text-sm ring-1 ring-line", "Modifier") as HTMLButtonElement;
        edit.type = "button";
        edit.addEventListener("click", () => {
          editing.value = prestation.id;
          inputs.get("title")!.value = prestation.title;
          inputs.get("clientName")!.value = prestation.clientName;
          inputs.get("address")!.value = prestation.address;
          inputs.get("notes")!.value = prestation.notes;
          inputs.get("start")!.value = localInput(prestation.start);
          inputs.get("end")!.value = localInput(prestation.end);
          save.textContent = "Mettre à jour";
          note.textContent = "Modification en cours. La marge de 30 minutes est revérifiée.";
        });
        const remove = el("button", "rounded-full bg-paper px-3 py-1 text-sm ring-1 ring-line", "Annuler") as HTMLButtonElement;
        remove.type = "button";
        remove.addEventListener("click", () => {
          note.textContent = "Suppression…";
          void send(`/api/admin/agenda/${encodeURIComponent(prestation.id)}`, "DELETE")
            .then(() => load())
            .catch((error: unknown) => {
              note.textContent = error instanceof Error ? error.message : "Suppression impossible.";
            });
        });
        row.append(edit, remove);
        card.append(row);
      }
      list.append(card);
    }
  };

  const load = async () => {
    const body = await send("/api/admin/agenda", "GET");
    draw(body.events ?? [], body.prestations ?? []);
  };

  check.addEventListener("click", () => {
    const data = payloadOf();
    if (!data) return;
    const current = known.find((item) => item.id === editing.value);
    note.textContent = "Vérification…";
    void send("/api/admin/agenda/conflicts", "POST", {
      ...data,
      excludeEventId: current?.googleEventId ?? undefined,
    })
      .then((body) => {
        note.textContent = body.status === "conflict"
          ? `Incompatible : ${(body.conflicts ?? []).map((event) => event.title).join(", ")}.`
          : "Créneau libre, marge de déplacement comprise.";
      })
      .catch((error: unknown) => {
        note.textContent = error instanceof Error ? error.message : "Vérification impossible.";
      });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = payloadOf();
    if (!data) return;
    const id = editing.value;
    note.textContent = id ? "Mise à jour…" : "Enregistrement…";
    const call = id ? send(`/api/admin/agenda/${encodeURIComponent(id)}`, "PATCH", data) : send("/api/admin/agenda", "POST", data);
    void call
      .then(() => {
        form.reset();
        editing.value = "";
        save.textContent = "Enregistrer la prestation";
        note.textContent = id ? "Prestation mise à jour dans l'agenda." : "Prestation ajoutée à l'agenda.";
        return load();
      })
      .catch((error: unknown) => {
        note.textContent = error instanceof Error ? error.message : "Enregistrement impossible.";
      });
  });

  void load().catch((error: unknown) => {
    note.textContent = error instanceof Error ? error.message : "Agenda indisponible.";
  });
}
