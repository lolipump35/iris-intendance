import Stripe from "stripe";

function envValue(name: string): string {
  const fromFile = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  return (fromFile ?? process.env[name] ?? "").trim();
}

/** Même règle qu'Avis Google : une clé live, le mode test est refusé. */
export function stripeClient() {
  const key = envValue("STRIPE_SECRET_KEY");
  if (!key.startsWith("sk_live_")) throw new Error("STRIPE_SECRET_KEY live manquante");
  return new Stripe(key);
}

export function terminalLocationId() {
  const id = envValue("STRIPE_TERMINAL_LOCATION_ID");
  if (!id.startsWith("tml_")) throw new Error("STRIPE_TERMINAL_LOCATION_ID live manquant");
  return id;
}

export function stripeAccountEmail() {
  return envValue("STRIPE_ACCOUNT_EMAIL");
}

export function stripeMerchantName() {
  return envValue("STRIPE_MERCHANT_NAME") || "Iris";
}

export function stripeFees() {
  const percent = Number(envValue("STRIPE_FEE_PERCENT") || "0.015");
  const fixed = Number(envValue("STRIPE_FEE_FIXED_CENTS") || "25");
  return {
    percent: Number.isFinite(percent) ? percent : 0.015,
    fixedCents: Number.isFinite(fixed) ? fixed : 25,
  };
}
