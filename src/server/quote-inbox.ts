type QuoteIo = {
  read: (path: string) => Promise<string>;
  write: (path: string, body: string) => Promise<void>;
};

let io: QuoteIo | null = null;
let items: unknown[] = [];

export function setQuoteIo(next: QuoteIo): void {
  io = next;
}

function inboxFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/data/devis-inbox.json`;
}

export async function saveQuoteRequest(entry: unknown): Promise<{ id: string; persisted: boolean }> {
  const id = `iris-${Date.now().toString(36)}`;
  items = [...items, { id, entry }];
  const path = inboxFile();
  if (!path || !io) return { id, persisted: false };
  try {
    await io.write(path, `${JSON.stringify(items, null, 2)}\n`);
    return { id, persisted: true };
  } catch {
    return { id, persisted: false };
  }
}
