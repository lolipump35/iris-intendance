import { stripeAccountEmail, stripeClient, stripeMerchantName, terminalLocationId } from "../lib/stripe";

export async function createConnectionToken() {
  const locationId = terminalLocationId();
  const token = await (await stripeClient()).terminal.connectionTokens.create();
  return { secret: token.secret, locationId, simulated: false as const };
}

/** Lien de paiement, mêmes options que le projet Avis Google. */
export async function createPaymentLink(input: { label: string; amountCents: number; customerEmail?: string; reference?: string }) {
  const email = input.customerEmail?.trim() || stripeAccountEmail();
  const metadata: Record<string, string> = {};
  if (input.reference) metadata.reference = input.reference;
  if (email) metadata.customer_email = email;
  const link = await (await stripeClient()).paymentLinks.create({
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: input.amountCents,
          product_data: { name: input.label },
        },
      },
    ],
    customer_creation: "always",
    restrictions: { completed_sessions: { limit: 1 } },
    metadata,
    payment_intent_data: {
      description: input.label,
      metadata,
    },
    after_completion: { type: "hosted_confirmation" },
  });
  const url = email && link.url ? `${link.url}?prefilled_email=${encodeURIComponent(email)}` : link.url;
  return { id: link.id, url };
}

/** Encaissement Tap to Pay : carte présente, capture automatique, emplacement live. */
export async function createCardPresentIntent(input: { label: string; amountCents: number; customerEmail?: string; reference?: string }) {
  const locationId = terminalLocationId();
  const email = input.customerEmail?.trim() || "";
  const metadata: Record<string, string> = {};
  if (input.reference) metadata.reference = input.reference;
  if (email) metadata.customer_email = email;
  const intent = await (await stripeClient()).paymentIntents.create({
    amount: input.amountCents,
    currency: "eur",
    allowed_payment_method_types: ["card_present"],
    capture_method: "automatic",
    description: input.label,
    metadata,
  });
  return {
    paymentIntentId: intent.id,
    clientSecret: intent.client_secret,
    locationId,
    simulated: false as const,
    merchantDisplayName: stripeMerchantName(),
    amountCents: input.amountCents,
  };
}
