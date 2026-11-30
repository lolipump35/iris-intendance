import { estimationModule } from "../modules/estimation";
import { json, notConfigured } from "../modules/http";
import { devisModule } from "../modules/devis";
import { paymentModule } from "../modules/billing/paiement";
import { resendModule } from "../modules/notifications/resend";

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

/** Point d'entrée des routes /api, partagé par le dev local et le Worker Cloudflare. */
export async function handleApi(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
  const route = routes[path];
  if (!route) return json({ ok: false, code: "NOT_FOUND" }, 404);
  if (request.method === "GET") return json(route.info);
  if (request.method === "POST") return notConfigured(route.pending);
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}
