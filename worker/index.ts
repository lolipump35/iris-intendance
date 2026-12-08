import { handleApi } from "../src/server/api";
import { canReadToolDocs, isToolDocsPath } from "../src/server/tool-docs-access";

interface Env {
  ASSETS: { fetch: typeof fetch };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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
