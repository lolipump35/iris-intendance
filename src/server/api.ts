import { estimationModule } from "../modules/estimation";
import { json, notConfigured } from "../modules/http";
import { devisModule } from "../modules/devis";
import { paymentModule } from "../modules/billing/paiement";
import { resendModule } from "../modules/notifications/resend";
import { clearAdminCookie, issueAdminCookie, readAdminAccess } from "./admin-session";
import { authenticateAccount, registerAccount, rememberGoogleAccount } from "./accounts";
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
import { resolveDistance, resolveLocality, resolvePlaces } from "./distance";
import { agendaFailureResponse, handleAgenda } from "./agenda-api";
import { handleParc } from "./parc-api";
import { handlePilotage } from "./pilotage-api";
import { ensureDemoAccounts, findClientProfile } from "./pilotage-store";
import { saveQuoteRequest } from "./quote-inbox";
import { emptyChecklistStore, parseChecklistStore, readChecklistFile, writeChecklistFile } from "./lab-checklist";
import { createCardIntent, createCheckoutSession, paymentStatus } from "./dossier-payment";
import { createCardPresentIntent, createConnectionToken, createPaymentLink } from "./stripe";
import { planQuotes, priceQuote, type QuoteInput } from "../lib/quote";
import { pricing, type ServiceId, type WasteVolume } from "../config/pricing";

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
  if (!created.ok) return json({ ok: false, code: created.code, message: created.message }, created.code === "EMAIL_TAKEN" ? 409 : 400);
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
  let account: Awaited<ReturnType<typeof authenticateAccount>>;
  try {
    account = await authenticateAccount(String(body?.email ?? ""), String(body?.password ?? ""));
  } catch {
    return json({ ok: false, code: "INVALID", message: "Adresse e-mail ou mot de passe incorrect." }, 401);
  }
  if (!account.ok) return json({ ok: false, code: account.code, message: account.message }, account.code === "GOOGLE" ? 409 : 401);
  const cookie = await issueUserCookie(request, { email: account.email, name: account.name, subject: account.email, provider: "password" });
  if (!cookie) return json({ ok: false, code: "NOT_CONFIGURED", message: "La session n'est pas configurée." }, 501);
  return withCookie(json({ ok: true, name: account.name }), cookie);
}

async function handleSession(request: Request): Promise<Response> {
  if (request.method === "DELETE" || request.method === "POST") {
    return withCookie(json({ ok: true, user: null }), clearUserCookie());
  }
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const user = await readUserSession(request.headers.get("cookie"));
  const profile = user ? await findClientProfile(user.email).catch(() => null) : null;
  return json({
    ok: true,
    user,
    role: user && isAdminEmail(user.email) ? "admin" : user ? "user" : null,
    profile: profile
      ? { fullName: profile.fullName, phone: profile.phone, address: profile.address }
      : null,
  });
}

function authNextCookie(request: Request): string {
  const suite = new URL(request.url).searchParams.get("suite");
  const next = suite === "devis" ? "/devis" : "";
  return `iris_auth_next=${next}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${next ? 600 : 0}`;
}

function authNextPath(cookie: string | null): string {
  const value = cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith("iris_auth_next="))?.slice("iris_auth_next=".length);
  return value === "/devis" ? "/devis" : "/espace-client";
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
  return redirect(url.toString(), [issued.cookie, authNextCookie(request)]);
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
  if (!cookie) return redirect("/compte?erreur=google", [clearStateCookie(), authNextCookie(request)]);
  await rememberGoogleAccount(profile.email, profile.name?.trim() || profile.email).catch(() => undefined);
  const next = authNextPath(request.headers.get("cookie"));
  return redirect(next, [cookie, clearStateCookie(), authNextCookie(request)]);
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

function asCadence(value: unknown): QuoteInput["cadence"] {
  return value === "annuel" ? "annuel" : "ponctuel";
}

function asServices(value: unknown): ServiceId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is ServiceId => typeof item === "string" && item in pricing.services);
}

function asWaste(value: unknown): QuoteInput["waste"] {
  if (value === "evacuation" || value === "compost") return value;
  return "sur-place";
}

function asLawn(value: unknown): QuoteInput["lawnState"] {
  return value === "haut" ? "haut" : "regulier";
}

function asSides(value: unknown): 1 | 2 {
  return Number(value) === 2 ? 2 : 1;
}

function asVolume(value: unknown): WasteVolume {
  return value === "leger" || value === "important" ? value : "moyen";
}

function asNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

async function handleDistance(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  const address = String(body?.address ?? "").trim();
  if (address.length < 2) return json({ ok: false, code: "INVALID", message: "Indiquez une commune ou une adresse." }, 400);
  return json(await resolveDistance(address));
}

async function handleGeocode(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as { lat?: unknown; lng?: unknown } | null;
  const place = await resolveLocality(Number(body?.lat), Number(body?.lng));
  if (!place.ok) return json({ ok: false, code: "UNAVAILABLE", message: place.message }, 200);
  return json(place);
}

async function handlePlaces(request: Request): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return json({ ok: true, suggestions: await resolvePlaces(query) });
}

async function handleQuote(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const firstName = String(body?.firstName ?? "").trim();
  const lastName = String(body?.lastName ?? "").trim();
  const email = String(body?.email ?? "").trim();
  const phone = String(body?.phone ?? "").trim();
  const address = String(body?.address ?? "").trim();
  const services = asServices(body?.services);
  if (firstName.length < 1 || lastName.length < 1) {
    return json({ ok: false, code: "INVALID", message: "Le nom et le prénom sont nécessaires." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, code: "INVALID", message: "L'e-mail n'est pas lisible." }, 400);
  }
  if (phone.replace(/\D/g, "").length < 8) {
    return json({ ok: false, code: "INVALID", message: "Le téléphone est nécessaire pour vous joindre." }, 400);
  }
  if (address.length < 2) {
    return json({ ok: false, code: "INVALID", message: "Indiquez la commune de la propriété." }, 400);
  }
  if (services.length === 0) {
    return json({ ok: false, code: "INVALID", message: "Choisissez au moins une prestation." }, 400);
  }
  const distance = await resolveDistance(address);
  const quoteInput: QuoteInput = {
    cadence: asCadence(body?.cadence),
    services,
    interieursM2: asNumber(body?.interieursM2),
    windows: asNumber(body?.windows),
    windowsHeight: asNumber(body?.windowsHeight),
    terrasseM2: asNumber(body?.terrasseM2),
    jardinM2: asNumber(body?.jardinM2),
    lawnM2: asNumber(body?.lawnM2),
    lawnState: asLawn(body?.lawnState),
    hedgeLengthM: asNumber(body?.hedgeLengthM),
    hedgeHeightM: asNumber(body?.hedgeHeightM),
    hedgeSides: asSides(body?.hedgeSides),
    shrubCount: asNumber(body?.shrubCount),
    shrubHeightM: asNumber(body?.shrubHeightM),
    waste: asWaste(body?.waste),
    wasteVolume: asVolume(body?.wasteVolume),
    km: distance.km,
    minutes: distance.minutes,
  };
  const totals = priceQuote({ ...quoteInput, cadence: "ponctuel" });
  const now = new Date();
  const quotedOn = new Date(String(body?.quotedOn ?? ""));
  const closeEnough = !Number.isNaN(quotedOn.getTime()) && Math.abs(quotedOn.getTime() - now.getTime()) < 48 * 60 * 60 * 1000;
  const plan = planQuotes(quoteInput, closeEnough ? quotedOn : now);
  const saved = await saveQuoteRequest({
    at: new Date().toISOString(),
    firstName,
    lastName,
    email,
    phone,
    address,
    message: String(body?.message ?? "").trim().slice(0, 2000),
    quoteInput,
    distance,
    totals,
    plan,
    indicative: true,
    contractual: false,
  });
  return json({
    ok: true,
    id: saved.id,
    indicative: true,
    contractual: false,
    distance,
    totals,
    plan,
  });
}

async function handleIrisCheckout(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { dossierId?: unknown; kind?: unknown } | null;
  const dossierId = typeof body?.dossierId === "string" ? body.dossierId : "";
  if (!dossierId) return json({ ok: false, error: "Commande invalide" }, 400);
  const origin = new URL(request.url).origin;
  const created = body?.kind === "terminal" ? await createCardIntent(dossierId) : await createCheckoutSession(dossierId, origin);
  if (!created.ok) return json({ ok: false, error: created.error }, 400);
  return json({ ok: true, ...created });
}

async function handleIrisPaymentStatus(request: Request): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
  const result = await paymentStatus(sessionId);
  if (!result.ok) return json({ ok: false, error: result.error }, 400);
  return json({ ok: true, status: result.status, orderId: result.orderId });
}

async function handleStripe(request: Request, path: string): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as {
    label?: unknown;
    amountCents?: unknown;
    customerEmail?: unknown;
    reference?: unknown;
  } | null;
  try {
    if (path === "/api/terminal/connection-token") return json({ ok: true, ...(await createConnectionToken()) });
    const label = typeof body?.label === "string" ? body.label.trim() : "";
    const amountCents = typeof body?.amountCents === "number" ? Math.round(body.amountCents) : 0;
    if (!label || amountCents < 50) {
      return json({ ok: false, code: "INVALID", message: "Indique un libellé et un montant d'au moins 0,50 €." }, 400);
    }
    const input = {
      label,
      amountCents,
      customerEmail: typeof body?.customerEmail === "string" ? body.customerEmail : undefined,
      reference: typeof body?.reference === "string" ? body.reference : undefined,
    };
    if (path === "/api/stripe/terminal-intent") return json({ ok: true, ...(await createCardPresentIntent(input)) });
    return json({ ok: true, ...(await createPaymentLink(input)) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Stripe indisponible";
    return json({ ok: false, code: "STRIPE", message }, 400);
  }
}

async function handleLabChecklist(request: Request): Promise<Response> {
  if (!import.meta.env?.DEV) return json({ ok: false, code: "NOT_FOUND" }, 404);
  if (request.method === "GET") {
    return json({ ok: true, store: (await readChecklistFile()) ?? emptyChecklistStore() });
  }
  if (request.method === "PUT") {
    const body = await request.json().catch(() => null);
    const store = parseChecklistStore(body);
    try {
      const persisted = await writeChecklistFile(store);
      return json({ ok: persisted }, persisted ? 200 : 500);
    } catch {
      return json({ ok: false }, 500);
    }
  }
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}

/** Point d'entrée des routes /api, partagé par le dev local et le Worker Cloudflare. */
export async function handleApi(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
  if (path.startsWith("/api/auth") || path.startsWith("/api/admin") || path.startsWith("/api/espace") || path.startsWith("/api/devis") || path.startsWith("/api/factures")) {
    await ensureDemoAccounts();
  }
  try {
    const agenda = await handleAgenda(request, path);
    if (agenda) return agenda;
  } catch (error) {
    return agendaFailureResponse(error);
  }
  const parc = await handleParc(request, path);
  if (parc) return parc;
  const piloted = await handlePilotage(request, path);
  if (piloted) return piloted;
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
  if (path === "/api/distance") return handleDistance(request);
  if (path === "/api/places") return handlePlaces(request);
  if (path === "/api/geocode") return handleGeocode(request);
  if (path === "/api/devis") return handleQuote(request);
  if (path === "/api/lab/checklist") return handleLabChecklist(request);
  if (path === "/api/stripe/create-checkout-session") return handleIrisCheckout(request);
  if (path === "/api/stripe/payment-status") return handleIrisPaymentStatus(request);
  if (path === "/api/stripe/payment-link" || path === "/api/terminal/connection-token" || path === "/api/stripe/terminal-intent") {
    return handleStripe(request, path);
  }
  const route = routes[path];
  if (!route) return json({ ok: false, code: "NOT_FOUND" }, 404);
  if (request.method === "GET") return json(route.info);
  if (request.method === "POST") return notConfigured(route.pending);
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}
