import { handleApi } from "../src/server/api";
import { canReadToolDocs, isToolDocsPath } from "../src/server/tool-docs-access";

interface Env {
  ASSETS: { fetch: typeof fetch };
  AUTH_SECRET?: string;
  ADMIN_EMAILS?: string;
  ADMIN_SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_MAPS_API_KEY?: string;
  GOOGLE_CALENDAR_ID?: string;
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
  STRIPE_FEE_PERCENT?: string;
  STRIPE_FEE_FIXED_CENTS?: string;
  STRIPE_TERMINAL_LOCATION_ID?: string;
  STRIPE_ACCOUNT_EMAIL?: string;
  STRIPE_MERCHANT_NAME?: string;
}

const serverSecrets = [
  "AUTH_SECRET",
  "ADMIN_EMAILS",
  "ADMIN_SESSION_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_MAPS_API_KEY",
  "GOOGLE_CALENDAR_ID",
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_FEE_PERCENT",
  "STRIPE_FEE_FIXED_CENTS",
  "STRIPE_TERMINAL_LOCATION_ID",
  "STRIPE_ACCOUNT_EMAIL",
  "STRIPE_MERCHANT_NAME",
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

function failure(request: Request): Response {
  const api = new URL(request.url).pathname.startsWith("/api/");
  if (api) {
    return new Response(JSON.stringify({ ok: false, code: "WORKER", message: "Le serveur n'a pas pu traiter la requête." }), {
      status: 500,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response("Erreur interne", { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      bindServerEnv(env);
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) return await handleApi(request);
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
      return await env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return failure(request);
    }
  },
};
