import type { ContactMessage } from "../../types/contact";
import type { QuoteRequest } from "../../types/quote";

export const devisModule = {
  id: "devis",
  status: "scaffold" as const,
  route: "/devis",
  apiRoute: "/api/contact",
  notice: "L'envoi partira par Resend une fois la clé API posée sur le Worker.",
};

export type { ContactMessage, QuoteRequest };
