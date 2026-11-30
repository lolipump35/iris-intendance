import type { AdminSession } from "../../types/auth";

export const adminModule = {
  id: "admin",
  status: "scaffold" as const,
  route: "/admin",
  provider: "google" as const,
  notice: "L'accès admin sera limité à des comptes Google autorisés.",
};

export type { AdminSession };
