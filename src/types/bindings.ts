/** Secrets Cloudflare prévus. À poser dans .dev.vars ou les variables du Worker. */
export interface IrisBindings {
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_CALENDAR_ID?: string;
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
  STRIPE_FEE_PERCENT?: string;
  STRIPE_FEE_FIXED_CENTS?: string;
  STRIPE_TERMINAL_LOCATION_ID?: string;
  STRIPE_ACCOUNT_EMAIL?: string;
  STRIPE_MERCHANT_NAME?: string;
}
