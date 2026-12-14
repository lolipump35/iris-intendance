import { registerPlugin } from "@capacitor/core";

export interface StripeTerminalPlugin {
  ensureLocation(): Promise<void>;
  disconnectReader(): Promise<void>;
  connectLocalMobileReader(options: {
    connectionToken: string;
    locationId: string;
    simulated: boolean;
    force?: boolean;
  }): Promise<{ simulated: boolean }>;
  collectPaymentMethod(options: { clientSecret: string }): Promise<TerminalPayment>;
  confirmPaymentIntent(): Promise<TerminalPayment>;
  processPaymentIntent(): Promise<TerminalPayment>;
}

export type TerminalPayment = {
  paymentIntentId?: string;
  status?: string;
  paymentIntent?: { id?: string; status?: string };
};

export const StripeTerminal = registerPlugin<StripeTerminalPlugin>("StripeTerminal");
