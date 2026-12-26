import "server-only";
import { company } from "./company";

export type MpesaConfig = NonNullable<ReturnType<typeof mpesaConfig>>;

/** Reads the Daraja settings. Returns null until every one of them is filled in. */
export function mpesaConfig() {
  const env = process.env;
  const host = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  const { MPESA_CONSUMER_KEY: key, MPESA_CONSUMER_SECRET: secret, MPESA_PASSKEY: passkey, MPESA_STORE_NUMBER: store } = env;
  if (!key || !secret || !passkey || !store || !host) return null;

  const live = env.MPESA_ENV === "production";
  return {
    live, key, secret, passkey,
    appUrl: host.replace(/\/$/, ""),
    baseUrl: live ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    // For a till, Daraja signs in with the store number and pays into the till number.
    // The sandbox has no tills, so there the money goes to its shared paybill.
    shortCode: store,
    payTo: live ? company.mpesaTill : store,
    transactionType: live ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
    provider: live ? "mpesa" : "mpesa-sandbox",
  };
}
