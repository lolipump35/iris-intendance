/** Lecture serveur. `import.meta.env` et `process` peuvent être absents sur le Worker. */
export function serverEnv(name: string): string {
  const fromFile = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  if (fromFile?.trim()) return fromFile.trim();
  const fromMeta = (import.meta.env as Record<string, string | undefined> | undefined)?.[name];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta.trim();
  if (typeof process !== "undefined" && process.env[name]?.trim()) return process.env[name].trim();
  return "";
}

export function isDev(): boolean {
  return Boolean(import.meta.env?.DEV);
}
