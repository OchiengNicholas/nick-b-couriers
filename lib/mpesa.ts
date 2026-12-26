import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { confirmPayment, type Booking } from "./bookings";
import { db } from "./db";
import { mpesaConfig, type MpesaConfig } from "./mpesa-config";

const PROMPT_WAIT_SECONDS = 90; // how long before another prompt may be sent
const TIMEOUT_MS = 15_000;

function config(): MpesaConfig {
  const c = mpesaConfig();
  if (!c) throw new Error("M-Pesa settings are incomplete");
  return c;
}

let cachedToken: { value: string; expires: number } | null = null;

async function accessToken(c: MpesaConfig): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.value;
  const res = await fetch(`${c.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${Buffer.from(`${c.key}:${c.secret}`).toString("base64")}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`M-Pesa sign-in failed with status ${res.status}`);
  const body = (await res.json()) as { access_token: string; expires_in: string };
  cachedToken = { value: body.access_token, expires: Date.now() + (Number(body.expires_in) - 60) * 1000 };
  return body.access_token;
}

async function post(c: MpesaConfig, path: string, fields: object): Promise<Record<string, unknown>> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const timestamp = ["year", "month", "day", "hour", "minute", "second"].map(part).join("");
  const res = await fetch(`${c.baseUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken(c)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: c.shortCode,
      Password: Buffer.from(c.shortCode + c.passkey + timestamp).toString("base64"),
      Timestamp: timestamp,
      ...fields,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const reply = (await res.json()) as Record<string, unknown>;
  if (reply.errorCode === "404.001.03") cachedToken = null; // token no longer accepted: sign in again next time
  return reply;
}

// Each booking has its own unguessable callback address, so nobody can fake a payment.
export const callbackSignature = (bookingId: string) =>
  createHmac("sha256", config().secret).update(`callback:${bookingId}`).digest("hex");

export function isGenuineCallback(bookingId: string, signature: string): boolean {
  const expected = Buffer.from(callbackSignature(bookingId));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Sends the M-Pesa PIN prompt to a phone. Returns a message for the passenger if it could not be sent. */
export async function sendPrompt(booking: Booking, phone: string): Promise<string | null> {
  const c = config();
  // Claim the right to send first, so a double tap cannot send two prompts.
  // The hold is also stretched to leave time to answer, up to 20 minutes after booking.
  const claim = await db().query(
    `update nickb.bookings set prompt_sent_at = now(), hold_expires_at = greatest(hold_expires_at, now() + interval '3 minutes')
     where id = $1 and status = 'pending' and hold_expires_at > now() and created_at > now() - interval '20 minutes'
       and (prompt_sent_at is null or prompt_sent_at < now() - make_interval(secs => $2))`,
    [booking.id, PROMPT_WAIT_SECONDS],
  );
  if (!claim.rowCount) return "We have already sent a prompt to a phone. Answer that one, or wait a moment and try again.";

  let reply: Record<string, unknown>;
  try {
    reply = await post(c, "/mpesa/stkpush/v1/processrequest", {
      TransactionType: c.transactionType,
      Amount: booking.total_kes,
      PartyA: phone,
      PartyB: c.payTo,
      PhoneNumber: phone,
      CallBackURL: `${c.appUrl}/api/mpesa/callback/${booking.id}/${callbackSignature(booking.id)}`,
      AccountReference: booking.reference,
      TransactionDesc: "Bus ticket",
    });
  } catch (error) {
    // The prompt may still reach the phone, so the waiting time stays in place.
    console.error("M-Pesa prompt failed", error);
    return "M-Pesa did not answer. If a prompt reaches your phone you can still pay. Otherwise try again in two minutes.";
  }
  if (reply.ResponseCode !== "0" || typeof reply.CheckoutRequestID !== "string") {
    console.error("M-Pesa refused the prompt", reply.errorCode ?? reply.ResponseCode, reply.errorMessage ?? reply.ResponseDescription);
    await allowNewPrompt(booking.id);
    return "M-Pesa could not send the prompt. Check the number and try again.";
  }
  await db().query(
    `insert into nickb.mpesa_requests (checkout_request_id, booking_id, phone, amount_kes)
     values ($1, $2, $3, $4) on conflict do nothing`,
    [reply.CheckoutRequestID, booking.id, phone, booking.total_kes],
  );
  return null;
}

const allowNewPrompt = (bookingId: string) =>
  db().query("update nickb.bookings set prompt_sent_at = null where id = $1", [bookingId]);

/** Saves the outcome of a prompt. Used by both the callback and the status check. */
export async function settle(
  bookingId: string, checkoutId: string, result: { code: string; amount?: number; receipt?: string },
) {
  const { rows } = await db().query("select amount_kes from nickb.mpesa_requests where checkout_request_id = $1 and booking_id = $2", [checkoutId, bookingId]);
  if (result.code === "0") {
    const amount = result.amount ?? rows[0]?.amount_kes;
    if (amount === undefined) throw new Error("M-Pesa payment without an amount");
    const outcome = await confirmPayment(bookingId, config().provider, checkoutId, amount, result.receipt);
    if (outcome === "refund_due") console.error("Refund due for booking", bookingId, "M-Pesa receipt", result.receipt ?? "unknown");
  }
  const { rowCount } = await db().query(
    `update nickb.mpesa_requests set status = $2, result_code = $3
     where checkout_request_id = $1 and status <> 'succeeded' and status <> $2`,
    [checkoutId, result.code === "0" ? "succeeded" : "failed", result.code],
  );
  if (rowCount && result.code !== "0") await allowNewPrompt(bookingId);
}

export type PromptState = { status: "none" | "pending" | "failed"; message?: string };

/** The latest prompt for a booking. Asks M-Pesa directly if the callback is late. */
export async function promptState(bookingId: string): Promise<PromptState> {
  const latest = async () =>
    (await db().query(
      `select checkout_request_id as id, status, result_code, created_at < now() - interval '15 minutes' as stale
       from nickb.mpesa_requests where booking_id = $1 order by created_at desc limit 1`, [bookingId],
    )).rows[0];

  let request = await latest();
  if (!request) return { status: "none" };
  if (request.status === "pending") {
    const due = await db().query(
      `update nickb.mpesa_requests set checked_at = now() where checkout_request_id = $1
         and created_at < now() - interval '15 seconds'
         and (checked_at is null or checked_at < now() - interval '6 seconds')`, [request.id],
    );
    if (due.rowCount) {
      try {
        const reply = await post(config(), "/mpesa/stkpushquery/v1/query", { CheckoutRequestID: request.id });
        // While the passenger is still entering a PIN the reply is an error or code 4999.
        const code = reply.ResultCode === undefined ? "" : String(reply.ResultCode);
        if (reply.ResponseCode === "0" && code && code !== "4999") {
          await settle(bookingId, request.id, { code });
          request = await latest();
        }
      } catch (error) {
        console.error("M-Pesa status check failed", error);
      }
    }
  }
  if (request.status === "failed") return { status: "failed", message: failureMessage(request.result_code) };
  if (request.status === "pending" && !request.stale) return { status: "pending" };
  return { status: "none" };
}

function failureMessage(code: string): string {
  const messages: Record<string, string> = {
    "1": "There is not enough money in that M-Pesa account.",
    "1019": "The M-Pesa prompt ran out of time.",
    "1032": "The M-Pesa prompt was cancelled.",
    "1037": "We could not reach that phone. Check that it is on and has signal.",
    "2001": "The M-Pesa PIN was wrong.",
  };
  return `${messages[code] ?? "M-Pesa did not complete the payment."} No money was taken, so you can try again.`;
}
