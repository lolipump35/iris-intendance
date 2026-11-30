import type { Invoice, Subscription } from "../../types/billing";

export const clientSpaceModule = {
  id: "espace-client",
  status: "scaffold" as const,
  route: "/espace-client",
  invoicesRoute: "/espace-client/factures",
  subscriptionRoute: "/espace-client/abonnement",
  notice: "Factures et abonnement annuel ou bisannuel seront branchés ici.",
};

export type { Invoice, Subscription };
