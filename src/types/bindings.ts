/** Secrets Cloudflare prévus. À poser dans .dev.vars ou les variables du Worker. */
export interface IrisBindings {
  RESEND_API_KEY?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}
