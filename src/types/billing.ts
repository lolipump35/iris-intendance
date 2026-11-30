export type BillingCadence = "annuel" | "bisannuel";

export type SubscriptionStatus = "brouillon" | "actif" | "suspendu" | "resilie";

export interface Subscription {
  id: string;
  customerId: string;
  cadence: BillingCadence;
  status: SubscriptionStatus;
  startedOn?: string;
  renewsOn?: string;
  amountCents?: number;
  currency: "EUR";
}

export type InvoiceStatus = "brouillon" | "emise" | "payee" | "annulee";

export interface Invoice {
  id: string;
  number: string;
  customerId: string;
  subscriptionId?: string;
  issuedOn: string;
  dueOn?: string;
  amountCents: number;
  currency: "EUR";
  status: InvoiceStatus;
  pdfUrl?: string;
}

export type PaymentProvider = "stripe" | "autre";

export interface PaymentWebhookEvent {
  provider: PaymentProvider;
  type: string;
  receivedAt: string;
}
