import { isDev, serverEnv } from "./server-env";

function envValue(name: string): string {
  return serverEnv(name);
}

/** Jeu de démonstration. `DEV_SEED=0` le coupe, y compris en local. Absent : actif seulement en développement. */
export function devSeedEnabled(): boolean {
  const raw = envValue("DEV_SEED").toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "on") return true;
  return isDev();
}
