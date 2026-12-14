import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface ChecklistStore {
  checks: string[];
  answers: Record<string, "oui" | "non">;
  fields: Record<string, string>;
}

export function emptyChecklistStore(): ChecklistStore {
  return { checks: [], answers: {}, fields: {} };
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.length > 0) : [];
}

function stringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return Object.fromEntries(entries);
}

export function parseChecklistStore(value: unknown): ChecklistStore {
  if (Array.isArray(value)) return { checks: stringList(value), answers: {}, fields: {} };
  if (!value || typeof value !== "object") return emptyChecklistStore();
  const record = value as { checks?: unknown; answers?: unknown; fields?: unknown };
  const answers: Record<string, "oui" | "non"> = {};
  if (record.answers && typeof record.answers === "object" && !Array.isArray(record.answers)) {
    for (const [key, answer] of Object.entries(record.answers)) {
      if (answer === "oui" || answer === "non") answers[key] = answer;
    }
  }
  return { checks: stringList(record.checks), answers, fields: stringMap(record.fields) };
}

function checklistFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/data/lab-checklist.json`;
}

export async function readChecklistFile(): Promise<ChecklistStore | null> {
  const path = checklistFile();
  if (!path) return null;
  try {
    return parseChecklistStore(JSON.parse(await readFile(path, "utf8")));
  } catch {
    return null;
  }
}

export async function writeChecklistFile(store: ChecklistStore): Promise<boolean> {
  const path = checklistFile();
  if (!path) return false;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  return true;
}
