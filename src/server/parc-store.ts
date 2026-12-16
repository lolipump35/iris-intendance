export interface Tool {
  id: string;
  name: string;
  category: string;
  notes: string;
}

interface ParcFile {
  version: 1;
  tools: Tool[];
}

type Io = { read: (path: string) => Promise<string>; write: (path: string, body: string) => Promise<void> };

let io: Io | null = null;
let memory: ParcFile | null = null;

const shared = globalThis as { __irisParcIo?: Io | null };

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function setParcIo(next: Io | null): void {
  io = next;
  shared.__irisParcIo = next;
  memory = null;
}

/** Le rechargement du module en dev oublie l'injection faite au démarrage. */
async function ensureIo(): Promise<void> {
  if (io) return;
  if (shared.__irisParcIo) {
    io = shared.__irisParcIo;
    return;
  }
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    io = {
      read: (file) => fs.readFile(file, "utf8"),
      write: async (file, body) => {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, body, "utf8");
      },
    };
    shared.__irisParcIo = io;
  } catch {
    /* Worker sans disque. */
  }
}

function storeFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/data/parc-outils.json`;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

export function slugifyToolId(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

function copy(tools: Tool[]): Tool[] {
  return tools.map((tool) => ({ ...tool }));
}

function parse(value: unknown): ParcFile | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { version?: unknown; tools?: unknown };
  if (record.version !== 1 || !Array.isArray(record.tools)) return null;
  const tools: Tool[] = [];
  for (const item of record.tools) {
    if (!item || typeof item !== "object") continue;
    const tool = item as Partial<Tool>;
    const id = typeof tool.id === "string" ? tool.id : "";
    const name = clean(tool.name, 80);
    if (!ID_RE.test(id) || id.length > 48 || !name) continue;
    tools.push({
      id,
      name,
      category: clean(tool.category, 60),
      notes: clean(tool.notes, 400),
    });
  }
  return { version: 1, tools };
}

async function load(): Promise<ParcFile> {
  if (memory) return memory;
  await ensureIo();
  const path = storeFile();
  if (path && io) {
    try {
      const parsed = parse(JSON.parse(await io.read(path)));
      if (parsed) {
        memory = parsed;
        return memory;
      }
    } catch {
      /* Fichier absent : parc vide. */
    }
  }
  memory = { version: 1, tools: [] };
  return memory;
}

function emptyParc(): ParcFile {
  return { version: 1, tools: [] };
}

/** Sur le site publié, il n'y a pas de fichier : le parc voyage dans le cookie du navigateur. */
export async function adoptDisklessParc(raw: string | null): Promise<void> {
  await ensureIo();
  if (storeFile() && io) return;
  if (!raw) {
    memory = memory ?? emptyParc();
    return;
  }
  try {
    memory = parse(JSON.parse(raw)) ?? emptyParc();
  } catch {
    memory = memory ?? emptyParc();
  }
}

async function persist(data: ParcFile): Promise<void> {
  await ensureIo();
  const path = storeFile();
  if (!path || !io) {
    memory = data;
    return;
  }
  await io.write(path, `${JSON.stringify(data, null, 2)}\n`);
  memory = data;
}

export async function listTools(): Promise<Tool[]> {
  return copy((await load()).tools);
}

function uniqueId(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`.slice(0, 48).replace(/-+$/g, "");
}

export async function createTool(input: {
  name?: unknown;
  id?: unknown;
  category?: unknown;
  notes?: unknown;
}): Promise<{ ok: true; tool: Tool; tools: Tool[] } | { ok: false; message: string }> {
  const name = clean(input.name, 80);
  if (!name) return { ok: false, message: "Indiquez un nom." };
  const explicit = clean(input.id, 48);
  const data = await load();
  const taken = new Set(data.tools.map((tool) => tool.id));
  let id: string;
  if (explicit) {
    id = slugifyToolId(explicit);
    if (!ID_RE.test(id)) return { ok: false, message: "L'identifiant doit contenir des minuscules, des chiffres et des tirets." };
    if (taken.has(id)) return { ok: false, message: "Cet identifiant est déjà utilisé." };
  } else {
    const base = slugifyToolId(name);
    if (!ID_RE.test(base)) return { ok: false, message: "Indiquez un identifiant : le nom n'en fournit pas." };
    id = uniqueId(base, taken);
    if (!ID_RE.test(id) || taken.has(id)) return { ok: false, message: "Indiquez un identifiant." };
  }
  const tool: Tool = { id, name, category: clean(input.category, 60), notes: clean(input.notes, 400) };
  const tools = [...data.tools, tool];
  await persist({ version: 1, tools });
  return { ok: true, tool, tools: copy(tools) };
}

export async function updateTool(
  id: string,
  input: { name?: unknown; category?: unknown; notes?: unknown },
): Promise<{ ok: true; tools: Tool[] } | { ok: false; message: string }> {
  const data = await load();
  const current = data.tools.find((tool) => tool.id === id);
  if (!current) return { ok: false, message: "Cet outil n'existe pas." };
  const name = clean(input.name, 80);
  if (!name) return { ok: false, message: "Indiquez un nom." };
  const tools = data.tools.map((tool) =>
    tool.id === id ? { id: tool.id, name, category: clean(input.category, 60), notes: clean(input.notes, 400) } : tool,
  );
  await persist({ version: 1, tools });
  return { ok: true, tools: copy(tools) };
}

export async function deleteTool(id: string): Promise<{ ok: true; tools: Tool[] } | { ok: false; message: string }> {
  const data = await load();
  if (!data.tools.some((tool) => tool.id === id)) return { ok: false, message: "Cet outil n'existe pas." };
  const tools = data.tools.filter((tool) => tool.id !== id);
  await persist({ version: 1, tools });
  return { ok: true, tools: copy(tools) };
}

export async function reorderTools(ids: unknown): Promise<{ ok: true; tools: Tool[] } | { ok: false; message: string }> {
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
    return { ok: false, message: "La liste ne correspond pas au parc." };
  }
  const data = await load();
  const current = data.tools.map((tool) => tool.id);
  if (ids.length !== current.length || new Set(ids).size !== ids.length || ids.some((id) => !current.includes(id))) {
    return { ok: false, message: "La liste ne correspond pas au parc." };
  }
  const byId = new Map(data.tools.map((tool) => [tool.id, tool]));
  const tools = ids.map((id) => byId.get(id as string)!);
  await persist({ version: 1, tools });
  return { ok: true, tools: copy(tools) };
}
