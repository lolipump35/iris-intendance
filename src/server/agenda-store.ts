export interface PlannedPrestation {
  id: string;
  dossierId: string | null;
  title: string;
  clientName: string;
  address: string;
  notes: string;
  start: string;
  end: string;
  googleEventId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AgendaFile {
  version: 1;
  prestations: PlannedPrestation[];
}

type Io = { read: (path: string) => Promise<string>; write: (path: string, body: string) => Promise<void> };

let io: Io | null = null;
let memory: AgendaFile | null = null;

export function setAgendaIo(next: Io): void {
  io = next;
  memory = null;
}

function storeFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/data/agenda.json`;
}

async function load(): Promise<AgendaFile> {
  if (memory) return memory;
  const path = storeFile();
  if (path && io) {
    try {
      const parsed = JSON.parse(await io.read(path)) as AgendaFile;
      if (parsed?.version === 1 && Array.isArray(parsed.prestations)) {
        memory = parsed;
        return memory;
      }
    } catch {
      /* Fichier absent : premier enregistrement. */
    }
  }
  memory = { version: 1, prestations: [] };
  return memory;
}

async function persist(data: AgendaFile): Promise<boolean> {
  memory = data;
  const path = storeFile();
  if (!path || !io) return false;
  await io.write(path, `${JSON.stringify(data, null, 2)}\n`);
  return true;
}

export async function listPrestations(): Promise<PlannedPrestation[]> {
  const data = await load();
  return data.prestations.slice().sort((left, right) => left.start.localeCompare(right.start));
}

export async function findPrestation(id: string): Promise<PlannedPrestation | null> {
  const data = await load();
  return data.prestations.find((item) => item.id === id) ?? null;
}

export async function savePrestation(entry: PlannedPrestation): Promise<{ prestation: PlannedPrestation; persisted: boolean }> {
  const data = await load();
  const prestations = data.prestations.some((item) => item.id === entry.id)
    ? data.prestations.map((item) => (item.id === entry.id ? entry : item))
    : [entry, ...data.prestations];
  const persisted = await persist({ version: 1, prestations });
  return { prestation: entry, persisted };
}

export async function removePrestation(id: string): Promise<boolean> {
  const data = await load();
  const persisted = await persist({ version: 1, prestations: data.prestations.filter((item) => item.id !== id) });
  return persisted;
}
