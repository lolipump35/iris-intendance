import { isEmail, isFrenchPhone, isPostalCode, passwordStrength } from "../lib/contact";
import { addressLabel } from "../lib/dossier-status";
import { invoicePdf } from "../lib/invoice-pdf";
import type { Cadence, LawnState, QuoteInput, WasteMode } from "../lib/quote";
import { settlementOf } from "../lib/quota";
import { json } from "../modules/http";
import { pricing, type ServiceId, type WasteVolume } from "../config/pricing";
import { authenticateAccount, registerAccount } from "./accounts";
import { resolveDistance } from "./distance";
import { devSeedEnabled } from "./dev-seed";
import {
  advanceDevParcours,
  createDossier,
  DEV_PARCOURS_ID,
  demoAccounts,
  emitDevis,
  findInvoice,
  gaugesOf,
  adminDossiers,
  invoiceDossier,
  openDossier,
  payInvoice,
  previewDossier,
  publicEntities,
  readyPilotage,
  resetDevParcours,
  signDevis,
  stepDevParcours,
  type DossierRecord,
} from "./pilotage-store";
import { payCash } from "./dossier-payment";
import { invoiceRecipient, sendDossierInvoices, sendInvoiceEmail, sendQuoteEmail } from "./mail";
import { isAdminEmail, issueUserCookie, readUserSession } from "./user-session";

function withCookie(response: Response, cookie: string): Response {
  const headers = new Headers(response.headers);
  headers.append("set-cookie", cookie);
  return new Response(response.body, { status: response.status, headers });
}

function asNumber(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function asServices(value: unknown): ServiceId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is ServiceId => typeof item === "string" && item in pricing.services);
}

function dossierView(dossier: DossierRecord) {
  return {
    ...dossier,
    settlement: settlementOf(dossier.invoices.map((invoice) => ({ status: invoice.status, amountCents: invoice.amountCents }))),
    entities: publicEntities(),
  };
}

async function requireUser(request: Request) {
  const user = await readUserSession(request.headers.get("cookie"));
  if (!user) return { user: null, denied: json({ ok: false, code: "FORBIDDEN", message: "Connexion nécessaire." }, 401) };
  return { user, denied: null };
}

async function requireAdmin(request: Request) {
  const session = await requireUser(request);
  if (session.denied || !session.user) return session;
  if (!isAdminEmail(session.user.email)) {
    return { user: null, denied: json({ ok: false, code: "FORBIDDEN", message: "Réservé à l'administration." }, 403) };
  }
  return session;
}

export async function handlePilotage(request: Request, path: string): Promise<Response | null> {
  if (path === "/api/devis/finaliser") return finalizeQuote(request);
  if (path === "/api/espace") return clientSpace(request);
  if (path === "/api/admin/pilotage") return adminPilotage(request);

  const open = /^\/api\/admin\/dossiers\/([^/]+)\/ouvrir$/.exec(path);
  if (open && request.method === "POST") return adminOpen(request, decodeURIComponent(open[1]));
  const preview = /^\/api\/admin\/dossiers\/([^/]+)\/repartir$/.exec(path);
  if (preview && request.method === "POST") return adminPreview(request, decodeURIComponent(preview[1]));
  const emit = /^\/api\/admin\/dossiers\/([^/]+)\/devis$/.exec(path);
  if (emit && request.method === "POST") return adminEmit(request, decodeURIComponent(emit[1]));
  const sign = /^\/api\/admin\/dossiers\/([^/]+)\/signer$/.exec(path);
  if (sign && request.method === "POST") return adminSign(request, decodeURIComponent(sign[1]));
  const bill = /^\/api\/admin\/dossiers\/([^/]+)\/facturer$/.exec(path);
  if (bill && request.method === "POST") return adminBill(request, decodeURIComponent(bill[1]));
  const cash = /^\/api\/admin\/dossiers\/([^/]+)\/especes$/.exec(path);
  if (cash && request.method === "POST") return adminCash(request, decodeURIComponent(cash[1]));
  const pay = /^\/api\/admin\/factures\/([^/]+)\/payer$/.exec(path);
  if (pay && request.method === "POST") return adminPay(request, decodeURIComponent(pay[1]));
  const resend = /^\/api\/admin\/factures\/([^/]+)\/renvoyer$/.exec(path);
  if (resend && request.method === "POST") return adminResendInvoice(request, decodeURIComponent(resend[1]));
  const clientSign = /^\/api\/espace\/dossiers\/([^/]+)\/signer$/.exec(path);
  if (clientSign && request.method === "POST") return clientSignDossier(request, decodeURIComponent(clientSign[1]));
  const clientPay = /^\/api\/espace\/factures\/([^/]+)\/payer$/.exec(path);
  if (clientPay && request.method === "POST") return clientPayInvoice(request, decodeURIComponent(clientPay[1]));
  if (path === "/api/admin/dev/parcours" && request.method === "POST") return adminDevParcours(request);
  if (path === "/api/espace/dev/parcours/reset" && request.method === "POST") return devParcours(request, "reset");
  if (path === "/api/espace/dev/parcours/valider" && request.method === "POST") return devParcours(request, "valider");

  const pdf = /^\/api\/factures\/([^/]+)\.pdf$/.exec(path);
  if (pdf && request.method === "GET") return invoiceDownload(request, decodeURIComponent(pdf[1]));
  return null;
}

async function finalizeQuote(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const firstName = String(body?.firstName ?? "").trim();
  const lastName = String(body?.lastName ?? "").trim();
  const email = String(body?.email ?? "").trim().toLowerCase();
  const phone = String(body?.phone ?? "").trim();
  const street = String(body?.street ?? "").trim();
  const complement = String(body?.complement ?? "").trim();
  const postalCode = String(body?.postalCode ?? "").trim();
  const city = String(body?.city ?? "").trim();
  const commune = String(body?.address ?? "").trim();
  const password = String(body?.password ?? "");
  const consent = body?.addressConsent === true;
  const services = asServices(body?.services);
  if (firstName.length < 1 || lastName.length < 1) return json({ ok: false, message: "Le nom et le prénom sont nécessaires." }, 400);
  if (!isEmail(email)) return json({ ok: false, message: "Cette adresse e-mail n'est pas valide." }, 400);
  if (!isFrenchPhone(phone)) return json({ ok: false, message: "Ce numéro n'est pas un téléphone français joignable (01 à 05, 06, 07, 09 ou +33)." }, 400);
  if (street.length < 3) return json({ ok: false, message: "Indiquez le numéro et le nom de la rue." }, 400);
  if (!isPostalCode(postalCode)) return json({ ok: false, message: "Le code postal doit comporter 5 chiffres." }, 400);
  if (city.length < 2) return json({ ok: false, message: "Indiquez la ville." }, 400);
  if (!consent) return json({ ok: false, message: "Le consentement pour l'usage de l'adresse est nécessaire." }, 400);
  if (services.length === 0) return json({ ok: false, message: "Choisissez au moins une prestation." }, 400);

  const session = await readUserSession(request.headers.get("cookie"));
  let cookie: string | null = null;
  if (!session) {
    const strength = passwordStrength(password);
    if (!strength.ok) return json({ ok: false, message: "Le mot de passe doit contenir 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial." }, 400);
    try {
      const known = await authenticateAccount(email, password);
      if (!known.ok && known.code === "GOOGLE") return json({ ok: false, code: known.code, message: known.message }, 409);
      if (!known.ok) {
        const created = await registerAccount(`${firstName} ${lastName}`, email, password);
        if (!created.ok) return json({ ok: false, code: created.code, message: created.message }, created.code === "EMAIL_TAKEN" ? 409 : 400);
      }
    } catch {
      return json({ ok: false, message: "La vérification du mot de passe n'a pas abouti. Réessayez dans un instant." }, 500);
    }
    cookie = await issueUserCookie(request, {
      email,
      name: `${firstName} ${lastName}`,
      subject: email,
      provider: "password",
    });
    if (!cookie) return json({ ok: false, message: "La session n'est pas configurée." }, 501);
  }

  const ownerEmail = session?.email ?? email;
  const note = String(body?.message ?? "").trim();
  const contactNote = session && email !== session.email ? `E-mail pour vous recontacter : ${email}` : "";
  const message = [contactNote, note].filter(Boolean).join("\n").slice(0, 2000);

  const distance = await resolveDistance(commune || `${postalCode} ${city}`);
  const cadence: Cadence = body?.cadence === "annuel" ? "annuel" : "ponctuel";
  const input: QuoteInput = {
    cadence,
    services,
    interieursM2: asNumber(body?.interieursM2),
    windows: asNumber(body?.windows),
    windowsHeight: asNumber(body?.windowsHeight),
    terrasseM2: asNumber(body?.terrasseM2),
    lawnM2: asNumber(body?.lawnM2),
    lawnState: (body?.lawnState === "haut" ? "haut" : "regulier") as LawnState,
    hedgeLengthM: asNumber(body?.hedgeLengthM),
    hedgeHeightM: asNumber(body?.hedgeHeightM),
    hedgeSides: body?.hedgeSides === 2 || body?.hedgeSides === "2" ? 2 : 1,
    shrubCount: asNumber(body?.shrubCount),
    shrubHeightM: asNumber(body?.shrubHeightM),
    waste: (body?.waste === "sur-place" || body?.waste === "compost" ? body.waste : "evacuation") as WasteMode,
    wasteVolume: (body?.wasteVolume === "leger" || body?.wasteVolume === "important" ? body.wasteVolume : "moyen") as WasteVolume,
    km: distance.km,
    minutes: distance.minutes,
    includeFixedFees: true,
  };
  try {
    const dossier = await createDossier({
      email: ownerEmail,
      fullName: `${firstName} ${lastName}`,
      phone,
      address: { street, complement, postalCode, city, commune: commune || city },
      message,
      cadence,
      input,
    });
    const response = json({ ok: true, id: dossier.id, addressLabel: addressLabel(dossier.address) });
    return cookie ? withCookie(response, cookie) : response;
  } catch {
    return json({ ok: false, message: "La demande n'a pas pu être enregistrée. Réessayez dans un instant." }, 500);
  }
}

async function clientSpace(request: Request): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const session = await requireUser(request);
  if (session.denied || !session.user) return session.denied!;
  const data = await readyPilotage();
  const vueClient = devSeedEnabled() && new URL(request.url).searchParams.get("vue") === "client";
  const email = vueClient ? demoAccounts.client.email : session.user.email.toLowerCase();
  const dossiers = data.dossiers.filter((dossier) => dossier.email === email).map(dossierView);
  return json({ ok: true, email, name: session.user.name, role: isAdminEmail(email) ? "admin" : "user", entities: publicEntities(), dossiers });
}

async function adminPilotage(request: Request): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
  const session = await requireAdmin(request);
  if (session.denied || !session.user) return session.denied!;
  if (devSeedEnabled()) {
    const current = await readyPilotage();
    if (!current.dossiers.some((dossier) => dossier.id === DEV_PARCOURS_ID)) await resetDevParcours();
  }
  const data = await readyPilotage();
  return json({
    ok: true,
    dev: devSeedEnabled(),
    gauges: gaugesOf(data),
    entities: publicEntities(),
    dossiers: adminDossiers(data).map(dossierView),
  });
}

async function adminOpen(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const dossier = await openDossier(id);
  if (!dossier) return json({ ok: false, message: "Demande introuvable." }, 404);
  return json({ ok: true, dossier: dossierView(dossier) });
}

async function adminPreview(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const preview = await previewDossier(id);
  if (!preview) return json({ ok: false, message: "Répartition impossible." }, 400);
  return json({ ok: true, allocation: preview.allocation, dossier: dossierView(preview.dossier) });
}

async function adminEmit(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const result = await emitDevis(id);
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  const mail = await sendQuoteEmail(result);
  const message = mail.error
    ? `Devis émis. E-mail non envoyé : ${mail.error}`
    : `Devis envoyé à ${invoiceRecipient(result.email)}.`;
  return json({ ok: true, dossier: dossierView(result), message });
}

async function adminSign(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const dossier = await signDevis(id);
  if (!dossier) return json({ ok: false, message: "Le devis doit d'abord être émis." }, 400);
  return json({ ok: true, dossier: dossierView(dossier) });
}

async function adminBill(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const result = await invoiceDossier(id);
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  const mail = await sendDossierInvoices(result);
  const message = mail.error
    ? `Factures émises. E-mail non envoyé : ${mail.error}`
    : `Factures envoyées à ${invoiceRecipient(result.email)}.`;
  return json({ ok: true, dossier: dossierView(result), message });
}

async function adminCash(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const result = await payCash(id);
  if (!result.ok) return json({ ok: false, message: result.error }, 400);
  return json({ ok: true, message: "Prestation réglée en espèces." });
}

async function adminResendInvoice(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const found = await findInvoice(id);
  if (!found) return json({ ok: false, message: "Facture introuvable." }, 404);
  try {
    await sendInvoiceEmail(found.dossier, found.invoice);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Envoi impossible";
    return json({ ok: false, message }, 400);
  }
  return json({ ok: true, message: `Facture ${found.invoice.number} renvoyée à ${invoiceRecipient(found.dossier.email)}.` });
}

function canActOn(email: string, dossier: DossierRecord): boolean {
  if (dossier.email === email) return true;
  return devSeedEnabled() && dossier.isDevSeed === true && dossier.id === DEV_PARCOURS_ID;
}

async function ownDossier(request: Request, id: string) {
  const session = await requireUser(request);
  if (session.denied || !session.user) return { session, dossier: null };
  const data = await readyPilotage();
  const dossier = data.dossiers.find((item) => item.id === id && canActOn(session.user!.email.toLowerCase(), item)) ?? null;
  return { session, dossier };
}

async function clientSignDossier(request: Request, id: string): Promise<Response> {
  const owned = await ownDossier(request, id);
  if (owned.session.denied) return owned.session.denied;
  if (!owned.dossier) return json({ ok: false, message: "Devis introuvable." }, 404);
  const body = (await request.json().catch(() => null)) as { entityId?: unknown } | null;
  const entityId = body?.entityId === "IRIS" || body?.entityId === "GREENWAVE" ? body.entityId : null;
  const dossier = await signDevis(id, entityId);
  if (!dossier) return json({ ok: false, message: "Ce devis n'est pas en attente de signature." }, 400);
  return json({ ok: true, dossier: dossierView(dossier) });
}

async function adminDevParcours(request: Request): Promise<Response> {
  if (!devSeedEnabled()) return json({ ok: false, message: "Indisponible hors développement." }, 404);
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  if (body?.action === "reset") {
    const result = await resetDevParcours();
    if ("error" in result) return json({ ok: false, message: result.error }, 400);
    return json({ ok: true, message: "Demande de test réinitialisée.", dossier: dossierView(result) });
  }
  const result = await stepDevParcours();
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  if (result.invoiced) {
    const mail = await sendDossierInvoices(result.dossier);
    const message = mail.error
      ? `Factures émises. E-mail non envoyé : ${mail.error}`
      : `Factures envoyées à ${invoiceRecipient(result.dossier.email)}.`;
    return json({ ok: true, message, dossier: dossierView(result.dossier) });
  }
  const quoted = result.dossier.status === "DEVIS_ENVOYE" ? await sendQuoteEmail(result.dossier) : null;
  const message =
    result.dossier.status === "EN_ATTENTE_VERIFICATION"
      ? "Demande de test créée."
      : result.dossier.status === "DEVIS_ENVOYE"
        ? quoted?.error
          ? `Devis proposé. E-mail non envoyé : ${quoted.error}`
          : `Devis envoyé à ${invoiceRecipient(result.dossier.email)}. Il reste à signer.`
        : result.dossier.status === "DEVIS_SIGNE"
          ? "Devis signé. L'étape suivante émet les factures."
          : result.dossier.status === "TERMINE"
            ? "Factures réglées. Le dossier est terminé."
            : result.dossier.invoices.some((invoice) => invoice.status === "PAYEE")
              ? "Un règlement est enregistré."
              : "Étape enregistrée.";
  return json({ ok: true, message, dossier: dossierView(result.dossier) });
}

async function devParcours(request: Request, action: "reset" | "valider"): Promise<Response> {
  if (!devSeedEnabled()) return json({ ok: false, message: "Indisponible hors développement." }, 404);
  const session = await requireUser(request);
  if (session.denied) return session.denied;
  const result = action === "reset" ? await resetDevParcours() : await advanceDevParcours();
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  const quoted = result.status === "DEVIS_ENVOYE" ? await sendQuoteEmail(result) : null;
  const message =
    result.status === "DEVIS_ENVOYE"
      ? quoted?.error
        ? `La demande est confirmée. E-mail non envoyé : ${quoted.error}`
        : `Devis envoyé à ${invoiceRecipient(result.email)}. Chaque devis est à signer.`
      : result.status === "EN_COURS_EXECUTION"
        ? "Les factures sont émises."
        : "La demande de test est de nouveau en attente de confirmation.";
  return json({ ok: true, message, dossier: dossierView(result) });
}

async function clientPayInvoice(request: Request, id: string): Promise<Response> {
  const session = await requireUser(request);
  if (session.denied || !session.user) return session.denied!;
  const found = await findInvoice(id);
  if (!found || !canActOn(session.user.email.toLowerCase(), found.dossier)) return json({ ok: false, message: "Facture introuvable." }, 404);
  const result = await payInvoice(id);
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  return json({ ok: true, invoice: result });
}

async function adminPay(request: Request, id: string): Promise<Response> {
  const session = await requireAdmin(request);
  if (session.denied) return session.denied;
  const result = await payInvoice(id);
  if ("error" in result) return json({ ok: false, message: result.error }, 400);
  return json({ ok: true, invoice: result });
}

async function invoiceDownload(request: Request, id: string): Promise<Response> {
  const session = await requireUser(request);
  if (session.denied || !session.user) return session.denied!;
  const found = await findInvoice(id);
  if (!found) return json({ ok: false, message: "Facture introuvable." }, 404);
  const allowed = isAdminEmail(session.user.email) || found.dossier.email === session.user.email.toLowerCase();
  if (!allowed) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const bytes = invoicePdf(found.dossier, found.invoice);
  return new Response(bytes, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${found.invoice.number}.pdf"`,
      "cache-control": "no-store",
    },
  });
}
