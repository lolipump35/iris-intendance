function envValue(name: string): string {
  const fromDev = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  if (fromDev?.trim()) return fromDev.trim();
  const fromMeta = (import.meta.env as Record<string, string | undefined>)[name];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta.trim();
  if (typeof process !== "undefined" && process.env[name]?.trim()) return process.env[name].trim();
  return "";
}

/** Jeu de démonstration. `DEV_SEED=0` le coupe, y compris en local. Absent : actif seulement en développement. */
export function devSeedEnabled(): boolean {
  const raw = envValue("DEV_SEED").toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "on") return true;
  return import.meta.env.DEV;
}
