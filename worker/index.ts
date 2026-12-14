import { handleApi } from "../src/server/api";
import { canReadToolDocs, isToolDocsPath } from "../src/server/tool-docs-access";

interface Env {
  ASSETS: { fetch: typeof fetch };
  GOOGLE_CALENDAR_ID?: string;
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
}

const serverSecrets = [
  "GOOGLE_CALENDAR_ID",
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "RESEND_API_KEY",
  "RESEND_FROM",
] as const;

function bindServerEnv(env: Env): void {
  const current = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv ?? {};
  const next = { ...current };
  for (const name of serverSecrets) {
    const value = env[name];
    if (typeof value === "string" && value.trim()) next[name] = value;
  }
  (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv = next;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    bindServerEnv(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request);
    if (isToolDocsPath(url.pathname)) {
      const allowed = await canReadToolDocs(request.headers.get("cookie"));
      if (!allowed) {
        const notFound = await env.ASSETS.fetch(new Request(new URL("/404", url.origin), { headers: request.headers }));
        return new Response(notFound.body, { status: 404, headers: notFound.headers });
      }
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set("cache-control", "private, no-store");
      headers.set("x-robots-tag", "noindex, nofollow");
      return new Response(asset.body, { status: asset.status, headers });
    }
    return env.ASSETS.fetch(request);
  },
};
