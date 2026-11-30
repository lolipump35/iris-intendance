import type { IrisBindings } from "../../types/bindings";
import type { OutboundEmail } from "../../types/contact";

export const resendModule = {
  id: "resend",
  status: "scaffold" as const,
  sendRoute: "/api/contact",
  webhookRoute: "/api/webhooks/resend",
  secret: "RESEND_API_KEY" as const satisfies keyof IrisBindings,
};

export type { OutboundEmail };
