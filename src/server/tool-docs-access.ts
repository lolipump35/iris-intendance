import { isAdminEmail, readUserSession } from "./user-session";

/** Pages de la documentation outils, y compris les variantes servies en fichier statique. */
export function isToolDocsPath(pathname: string): boolean {
  let decoded = pathname.split("?")[0] ?? pathname;
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* Le chemin brut reste le critère. */
  }
  const path = decoded.replace(/\/index\.html$/, "").replace(/\.html$/, "").replace(/\/$/, "") || "/";
  return path === "/documentation" || path.startsWith("/documentation/");
}

export async function canReadToolDocs(cookieHeader: string | null): Promise<boolean> {
  const user = await readUserSession(cookieHeader);
  return Boolean(user && isAdminEmail(user.email));
}
