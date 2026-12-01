import { estimationModule } from "../modules/estimation";
import { json, notConfigured } from "../modules/http";
import { devisModule } from "../modules/devis";
import { paymentModule } from "../modules/billing/paiement";
import { resendModule } from "../modules/notifications/resend";
import { clearAdminCookie, issueAdminCookie, readAdminAccess } from "./admin-session";
import { authenticateAccount, registerAccount } from "./accounts";
import { cleanPlaybackId, cleanPosterUrl } from "../lib/arrival-video";
import {
  clearStateCookie,
  clearUserCookie,
  googleClient,
  issueStateCookie,
  issueUserCookie,
  readState,
  readUserSession,
} from "./user-session";
import { loadArrivalVideoFromDisk, readArrivalVideo, writeArrivalVideo } from "./video-store";
import { loadImagesFromDisk, normalizeImage, readImages, saveUploadedImage, writeImage } from "./images";
import { mediaEditorSource } from "./media-editor";
import { isAdminEmail, readUserSession } from "./user-session";

interface Route {
  info: Record<string, unknown>;
  pending: string;
}

const routes: Record<string, Route> = {
  [devisModule.apiRoute]: {
    info: { ok: true, status: devisModule.status, route: devisModule.apiRoute, note: devisModule.notice },
    pending: "L'envoi d'e-mails via Resend n'est pas encore activé.",
  },
  [estimationModule.apiRoute]: {
    info: {
      ok: true,
      status: estimationModule.status,
      route: estimationModule.apiRoute,
      note: estimationModule.notice,
    },
    pending: "Le calcul d'estimation indicative n'est pas encore activé.",
  },
  [resendModule.webhookRoute]: {
    info: { ok: true, status: resendModule.status, route: resendModule.webhookRoute },
    pending: "Le webhook Resend n'est pas encore activé.",
  },
  [paymentModule.webhookRoute]: {
    info: {
      ok: true,
      status: paymentModule.status,
      route: paymentModule.webhookRoute,
      note: paymentModule.notice,
    },
    pending: "Le webhook de paiement n'est pas encore activé.",
  },
};

let videoLoaded = false;

async function ensureVideoLoaded(): Promise<void> {
  if (videoLoaded) return;
  videoLoaded = true;
  await loadArrivalVideoFromDisk();
}

function withCookie(response: Response, cookie: string): Response {
  const headers = new Headers(response.headers);
  headers.append("set-cookie", cookie);
  return new Response(response.body, { status: response.status, headers });
}

async function handleAdminSession(request: Request): Promise<Response> {
  if (request.method === "GET") {
    const access = await readAdminAccess(request.headers.get("cookie"));
    if (!access) return json({ ok: true, role: null, editMode: false });
    return json({ ok: true, role: access.role, editMode: access.editMode, email: access.email });
  }
  if (request.method === "DELETE") {
    return withCookie(json({ ok: true, role: null, editMode: false }), clearAdminCookie());
  }
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as { email?: unknown; editMode?: unknown } | null;
  const current = await readAdminAccess(request.headers.get("cookie"));
  const email = typeof body?.email === "string" && body.email.trim() ? body.email : current?.email;
  const editMode = body?.editMode === true;
  if (!email) return json({ ok: false, code: "FORBIDDEN", message: "Aucun compte administrateur." }, 403);
  const cookie = await issueAdminCookie(email, editMode);
  if (!cookie) {
    return json(
      { ok: false, code: "FORBIDDEN", message: "Ce compte n'est pas autorisé à ouvrir une session administrateur." },
      403,
    );
  }
  return withCookie(json({ ok: true, role: "admin", editMode }), cookie);
}

async function requireAdmin(request: Request): Promise<Response | null> {
  const user = await readUserSession(request.headers.get("cookie"));
  if (!user || !isAdminEmail(user.email)) {
    return json({ ok: false, code: "FORBIDDEN", message: "Édition réservée à un compte administrateur." }, 403);
  }
  return null;
}

async function handleMediaEditor(request: Request): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return new Response(mediaEditorSource(), {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
  });
}

async function handleArrivalVideo(request: Request): Promise<Response> {
  await ensureVideoLoaded();
  if (request.method === "GET") return json({ ok: true, ...readArrivalVideo() });
  if (request.method !== "PUT") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { playbackId?: unknown; poster?: unknown } | null;
  const playbackId = cleanPlaybackId(body?.playbackId ?? "");
  const poster = cleanPosterUrl(body?.poster ?? "");
  if (playbackId === null) {
    return json({ ok: false, code: "INVALID", message: "Le Playback ID ne contient que des lettres et des chiffres." }, 400);
  }
  if (poster === null) {
    return json({ ok: false, code: "INVALID", message: "La miniature doit être une URL https ou un chemin du site." }, 400);
  }
  const saved = await writeArrivalVideo({ playbackId, poster });
  return json({ ok: true, ...readArrivalVideo(), persisted: saved.persisted });
}

function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ location });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 302, headers });
}

async function handleRegister(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as { name?: unknown; email?: unknown; password?: unknown } | null;
  const created = await registerAccount(String(body?.name ?? ""), String(body?.email ?? ""), String(body?.password ?? ""));
  if (!created.ok) return json({ ok: false, code: "INVALID", message: created.message }, 400);
  const cookie = await issueUserCookie(request, {
    email: String(body?.email ?? "").trim().toLowerCase(),
    name: String(body?.name ?? "").trim(),
    subject: String(body?.email ?? "").trim().toLowerCase(),
    provider: "password",
  });
  if (!cookie) return json({ ok: false, code: "NOT_CONFIGURED", message: "La session n'est pas configurée." }, 501);
  return withCookie(json({ ok: true }), cookie);
}

async function handleLogin(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const account = await authenticateAccount(String(body?.email ?? ""), String(body?.password ?? ""));
  if (!account) return json({ ok: false, code: "FORBIDDEN", message: "Adresse ou mot de passe incorrect." }, 401);
  const cookie = await issueUserCookie(request, { ...account, subject: account.email, provider: "password" });
  if (!cookie) return json({ ok: false, code: "NOT_CONFIGURED", message: "La session n'est pas configurée." }, 501);
  return withCookie(json({ ok: true, name: account.name }), cookie);
}

async function handleSession(request: Request): Promise<Response> {
  if (request.method === "DELETE" || request.method === "POST") {
    return withCookie(json({ ok: true, user: null }), clearUserCookie());
  }
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const user = await readUserSession(request.headers.get("cookie"));
  return json({ ok: true, user, role: user && isAdminEmail(user.email) ? "admin" : user ? "user" : null });
}

async function handleGoogleStart(request: Request): Promise<Response> {
  const client = googleClient();
  if (!client) return json({ ok: false, code: "NOT_CONFIGURED", message: "La connexion Google n'est pas configurée." }, 501);
  const issued = await issueStateCookie(request);
  if (!issued) return json({ ok: false, code: "NOT_CONFIGURED", message: "La session n'est pas configurée." }, 501);
  const redirectUri = new URL("/api/auth/google/callback", request.url).href;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", client.id);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", issued.state);
  url.searchParams.set("prompt", "select_account");
  return redirect(url.toString(), [issued.cookie]);
}

async function handleGoogleCallback(request: Request): Promise<Response> {
  const client = googleClient();
  const current = new URL(request.url);
  const expected = await readState(request.headers.get("cookie"));
  const code = current.searchParams.get("code");
  const state = current.searchParams.get("state");
  if (!client || !expected || !code || !state || state !== expected) {
    return redirect("/compte?erreur=google", [clearStateCookie()]);
  }
  const redirectUri = new URL("/api/auth/google/callback", request.url).href;
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: client.id,
      client_secret: client.secret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const token = (await tokenResponse.json().catch(() => null)) as { access_token?: string } | null;
  if (!tokenResponse.ok || !token?.access_token) return redirect("/compte?erreur=google", [clearStateCookie()]);
  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  const profile = (await profileResponse.json().catch(() => null)) as { sub?: string; email?: string; name?: string } | null;
  if (!profileResponse.ok || !profile?.email) return redirect("/compte?erreur=google", [clearStateCookie()]);
  const cookie = await issueUserCookie(request, {
    email: profile.email.toLowerCase(),
    name: profile.name?.trim() || profile.email,
    subject: profile.sub || profile.email,
    provider: "google",
  });
  if (!cookie) return redirect("/compte?erreur=google", [clearStateCookie()]);
  return redirect("/espace-client", [cookie, clearStateCookie()]);
}

let imagesLoaded = false;

async function ensureImagesLoaded(): Promise<void> {
  if (imagesLoaded) return;
  imagesLoaded = true;
  await loadImagesFromDisk();
}

async function handleImages(request: Request): Promise<Response> {
  await ensureImagesLoaded();
  if (request.method === "GET") return json({ ok: true, images: readImages() });
  if (request.method !== "PUT") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: unknown } & Record<string, unknown> | null;
  const id = String(body?.id ?? "");
  const image = normalizeImage(id, {
    src: String(body?.src ?? ""),
    alt: String(body?.alt ?? ""),
    x: Number(body?.x),
    y: Number(body?.y),
    scale: Number(body?.scale),
  });
  if (!image) return json({ ok: false, code: "INVALID", message: "L'image doit être une URL https ou un fichier du site." }, 400);
  const saved = await writeImage(id, image);
  return json({ ok: true, id, ...image, persisted: saved.persisted });
}

async function handleUpload(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { dataUrl?: unknown } | null;
  const url = await saveUploadedImage(String(body?.dataUrl ?? ""));
  if (!url) return json({ ok: false, code: "INVALID", message: "Le fichier doit être une image jpg, png ou webp de moins de 4 Mo." }, 400);
  return json({ ok: true, url });
}

/** Point d'entrée des routes /api, partagé par le dev local et le Worker Cloudflare. */
export async function handleApi(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
  if (path === "/api/auth/register") return handleRegister(request);
  if (path === "/api/auth/login") return handleLogin(request);
  if (path === "/api/auth/session") return handleSession(request);
  if (path === "/api/auth/google") return handleGoogleStart(request);
  if (path === "/api/auth/google/callback") return handleGoogleCallback(request);
  if (path === "/api/admin/session") return handleAdminSession(request);
  if (path === "/api/admin/media-editor") return handleMediaEditor(request);
  if (path === "/api/media/images") return handleImages(request);
  if (path === "/api/media/upload") return handleUpload(request);
  if (path === "/api/media/accueil") return handleArrivalVideo(request);
  const route = routes[path];
  if (!route) return json({ ok: false, code: "NOT_FOUND" }, 404);
  if (request.method === "GET") return json(route.info);
  if (request.method === "POST") return notConfigured(route.pending);
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}
