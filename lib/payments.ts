import "server-only";
import { mpesaConfig } from "./mpesa-config";

/** "test" moves no money. null means payment is not set up, so nobody can complete a booking. */
export function paymentMode(): "test" | "mpesa" | null {
  if (process.env.PAYMENT_PROVIDER === "test") return "test";
  if (process.env.PAYMENT_PROVIDER === "mpesa" && mpesaConfig()) return "mpesa";
  return null;
}

/** Only tickets bought with real money are valid for travel. */
export const isRealPayment = (provider: string) => provider === "mpesa";
