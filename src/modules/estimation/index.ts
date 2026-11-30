import type { EstimateInput, EstimateResult } from "../../types/quote";

export const estimationModule = {
  id: "estimation",
  status: "scaffold" as const,
  route: "/estimation",
  apiRoute: "/api/estimation",
  notice:
    "Le calculateur devra toujours rendre une fourchette indicative, jamais un prix contractuel.",
};

export type { EstimateInput, EstimateResult };
