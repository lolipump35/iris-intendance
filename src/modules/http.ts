export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function notConfigured(message: string): Response {
  return json({ ok: false, code: "NOT_CONFIGURED", message }, 501);
}
