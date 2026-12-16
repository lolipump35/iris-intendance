import { formatCents } from "../lib/money";
import { stripeClient, stripeMerchantName, terminalLocationId } from "../lib/stripe";
import { invoiceRecipient, sendPaymentLinkEmail } from "./mail";
import {
  attachStripePayment,
  findByStripePayment,
  readyPilotage,
  settleDossier,
  type DossierInvoice,
  type DossierRecord,
} from "./pilotage-store";

function unpaid(dossier: DossierRecord): DossierInvoice[] {
  return dossier.invoices.filter((invoice) => invoice.status !== "PAYEE" && invoice.amountCents > 0);
}

export function dueCents(dossier: DossierRecord): number {
  return unpaid(dossier).reduce((sum, invoice) => sum + invoice.amountCents, 0);
}

async function dossierOrError(id: string): Promise<DossierRecord | { error: string }> {
  const data = await readyPilotage();
  const dossier = data.dossiers.find((item) => item.id === id);
  if (!dossier) return { error: "Dossier introuvable." };
  if (unpaid(dossier).length === 0) return { error: "Cette prestation est déjà réglée." };
  return dossier;
}

export async function payCash(dossierId: string) {
  const found = await dossierOrError(dossierId);
  if ("error" in found) return { ok: false as const, error: found.error };
  const settled = await settleDossier(dossierId);
  if ("error" in settled) return { ok: false as const, error: settled.error };
  return { ok: true as const, orderId: dossierId, totalCents: dueCents(found) };
}

export async function createCheckoutSession(dossierId: string, origin: string) {
  const found = await dossierOrError(dossierId);
  if ("error" in found) return { ok: false as const, error: found.error };
  const totalCents = dueCents(found);
  if (totalCents < 50) return { ok: false as const, error: "Stripe demande au moins 0,50 €" };
  const lines = unpaid(found);
  try {
    const session = await (await stripeClient()).checkout.sessions.create({
      mode: "payment",
      customer_email: found.email,
      line_items: lines.map((invoice) => ({
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: invoice.amountCents,
          product_data: { name: `Facture ${invoice.number}` },
        },
      })),
      metadata: { dossier_id: found.id },
      payment_intent_data: {
        description: `Prestation — ${found.fullName}`,
        metadata: { dossier_id: found.id },
      },
      success_url: `${origin}/admin#facturation`,
      cancel_url: `${origin}/admin#facturation`,
    });
    if (!session.url || !session.id) return { ok: false as const, error: "Stripe n’a pas renvoyé de lien" };
    const saved = await attachStripePayment(found.id, session.id, totalCents);
    if (!saved) return { ok: false as const, error: "Dossier introuvable." };
    const sent = await sendPaymentLinkEmail(found, session.url, formatCents(totalCents));
    return {
      ok: true as const,
      kind: "checkout" as const,
      url: session.url,
      sessionId: session.id,
      orderId: found.id,
      totalCents,
      emailError: sent.error ?? "",
      recipient: invoiceRecipient(found.email),
    };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Stripe indisponible" };
  }
}

export async function createCardIntent(dossierId: string) {
  const found = await dossierOrError(dossierId);
  if ("error" in found) return { ok: false as const, error: found.error };
  const totalCents = dueCents(found);
  if (totalCents < 50) return { ok: false as const, error: "Stripe demande au moins 0,50 €" };
  let locationId: string;
  try {
    locationId = terminalLocationId();
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Terminal live manquant" };
  }
  try {
    const intent = await (await stripeClient()).paymentIntents.create({
      amount: totalCents,
      currency: "eur",
      allowed_payment_method_types: ["card_present"],
      capture_method: "automatic",
      description: `Prestation — ${found.fullName}`,
      metadata: { dossier_id: found.id },
    });
    if (!intent.client_secret) return { ok: false as const, error: "Stripe n’a pas renvoyé de secret" };
    const saved = await attachStripePayment(found.id, intent.id, totalCents);
    if (!saved) return { ok: false as const, error: "Dossier introuvable." };
    return {
      ok: true as const,
      kind: "terminal" as const,
      orderId: found.id,
      paymentIntentId: intent.id,
      clientSecret: intent.client_secret,
      locationId,
      simulated: false as const,
      merchantDisplayName: stripeMerchantName(),
      totalCents,
    };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Stripe indisponible" };
  }
}

export async function paymentStatus(sessionId: string) {
  if (!sessionId.startsWith("cs_") && !sessionId.startsWith("pi_")) return { ok: false as const, error: "Paiement invalide" };
  const dossier = await findByStripePayment(sessionId);
  if (!dossier) return { ok: false as const, error: "Paiement inconnu" };
  if (unpaid(dossier).length === 0) return { ok: true as const, status: "paid" as const, orderId: dossier.id };
  const expected = dossier.stripeAmountCents ?? dueCents(dossier);
  try {
    const stripe = await stripeClient();
    if (sessionId.startsWith("cs_")) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const paid = session.payment_status === "paid" && session.amount_total === expected && session.currency === "eur";
      if (!paid) return { ok: true as const, status: "unpaid" as const, orderId: dossier.id };
    } else {
      const intent = await stripe.paymentIntents.retrieve(sessionId);
      const paid = intent.status === "succeeded" && intent.amount === expected && intent.currency === "eur";
      if (!paid) return { ok: true as const, status: "unpaid" as const, orderId: dossier.id };
    }
    const settled = await settleDossier(dossier.id);
    if ("error" in settled) return { ok: false as const, error: settled.error };
    return { ok: true as const, status: "paid" as const, orderId: dossier.id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Stripe indisponible" };
  }
}
