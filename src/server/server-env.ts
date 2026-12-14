/** Lecture serveur. Ne touche pas à `process` s'il n'existe pas (Cloudflare Workers). */
export function serverEnv(name: string): string {
  const fromFile = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  if (fromFile?.trim()) return fromFile.trim();
  if (typeof process !== "undefined" && process.env[name]?.trim()) return process.env[name].trim();
  return "";
}
