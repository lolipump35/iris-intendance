import { json } from "../modules/http";
import { adoptDisklessParc, createTool, deleteTool, listTools, reorderTools, updateTool, type Tool } from "./parc-store";
import { isAdminEmail, readUserSession } from "./user-session";

const PARC_COOKIE = "iris_parc";

function readParcCookie(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== PARC_COOKIE) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      return null;
    }
  }
  return null;
}

function withParcCookie(response: Response, tools: Tool[]): Response {
  const value = encodeURIComponent(JSON.stringify({ version: 1, tools }));
  if (value.length > 3800) return response;
  const headers = new Headers(response.headers);
  headers.append("set-cookie", `${PARC_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return new Response(response.body, { status: response.status, headers });
}

async function requireAdmin(request: Request): Promise<Response | null> {
  const user = await readUserSession(request.headers.get("cookie"));
  if (!user) return json({ ok: false, code: "FORBIDDEN", message: "Connexion nécessaire." }, 401);
  if (!isAdminEmail(user.email)) return json({ ok: false, code: "FORBIDDEN", message: "Réservé à l'administration." }, 403);
  return null;
}

export async function handleParc(request: Request, path: string): Promise<Response | null> {
  if (path !== "/api/admin/parc" && !path.startsWith("/api/admin/parc/")) return null;
  const denied = await requireAdmin(request);
  if (denied) return denied;
  await adoptDisklessParc(readParcCookie(request.headers.get("cookie")));

  try {
    if (path === "/api/admin/parc" && request.method === "GET") return withParcCookie(json({ ok: true, tools: await listTools() }), await listTools());
    if (path === "/api/admin/parc" && request.method === "POST") return await stamp(await create(request));
    if (path === "/api/admin/parc/ordre" && request.method === "POST") return await stamp(await reorder(request));
    const item = /^\/api\/admin\/parc\/([^/]+)$/.exec(path);
    if (item && request.method === "PATCH") return await stamp(await update(request, decodeURIComponent(item[1])));
    if (item && request.method === "DELETE") return await stamp(await remove(decodeURIComponent(item[1])));
  } catch (error) {
    console.error(error);
    return json({ ok: false, code: "PARC", message: "Le parc n'a pas pu être enregistré." }, 500);
  }
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}

async function stamp(response: Response): Promise<Response> {
  if (!response.ok) return response;
  return withParcCookie(response, await listTools());
}

async function create(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await createTool(body ?? {});
  if (!result.ok) return json({ ok: false, message: result.message }, 400);
  return json({ ok: true, tool: result.tool, tools: result.tools });
}

async function update(request: Request, id: string): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await updateTool(id, body ?? {});
  if (!result.ok) return json({ ok: false, message: result.message }, 400);
  return json({ ok: true, tools: result.tools });
}

async function remove(id: string): Promise<Response> {
  const result = await deleteTool(id);
  if (!result.ok) return json({ ok: false, message: result.message }, 400);
  return json({ ok: true, tools: result.tools });
}

async function reorder(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  const result = await reorderTools(body?.ids);
  if (!result.ok) return json({ ok: false, message: result.message }, 400);
  return json({ ok: true, tools: result.tools });
}
