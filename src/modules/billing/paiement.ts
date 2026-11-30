import type { IrisBindings } from "../../types/bindings";
import type { PaymentWebhookEvent } from "../../types/billing";

export const paymentModule = {
  id: "paiement",
  status: "scaffold" as const,
  webhookRoute: "/api/webhooks/paiement",
  secret: "PAYMENT_WEBHOOK_SECRET" as const satisfies keyof IrisBindings,
  notice: "Vérifier la signature du webhook avant toute mise à jour de facture ou d'abonnement.",
};

export type { PaymentWebhookEvent };
