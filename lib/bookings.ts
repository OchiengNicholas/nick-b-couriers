import "server-only";
import { randomInt } from "node:crypto";
import { db, transaction } from "./db";
import type { Trip } from "./trips";

export const HOLD_MINUTES = 10;

export type Booking = {
  id: string; reference: string; status: "pending" | "paid" | "expired" | "cancelled";
  schedule_id: number; travel_date: string; phone: string; seat_count: number; total_kes: number;
  hold_expires_at: Date; paid_at: Date | null; held: boolean;
  depart_time: string; bus_class: Trip["bus_class"]; from_name: string; to_name: string; duration_min: number;
  seats: { seat: string; name: string; fare: number }[];
  payment: { provider: string; ref: string; receipt: string | null } | null;
  refund_due: boolean;
};

// No 0/O or 1/I, so a reference can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const newReference = () => "NB" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function createBooking(input: {
  trip: Trip; date: string; phone: string; passengers: { seat: string; name: string }[];
}): Promise<{ id: string } | { seatsTaken: true }> {
  const { trip, date, phone } = input;
  // Always the same order, so two overlapping bookings cannot deadlock.
  const passengers = [...input.passengers].sort((a, b) => a.seat.localeCompare(b.seat));
  try {
    return await transaction(async (tx) => {
      // Free seats on this bus whose unpaid hold has run out.
      const expired = await tx.query(
        `update nickb.bookings set status = 'expired'
         where schedule_id = $1 and travel_date = $2 and status = 'pending' and hold_expires_at <= now()
         returning id`,
        [trip.schedule_id, date],
      );
      if (expired.rowCount) {
        await tx.query("delete from nickb.booking_seats where booking_id = any($1)", [expired.rows.map((r) => r.id)]);
      }
      const { rows } = await tx.query(
        `insert into nickb.bookings (reference, schedule_id, travel_date, phone, seat_count, total_kes, hold_expires_at)
         values ($1, $2, $3, $4, $5, $6, now() + make_interval(mins => $7)) returning id`,
        [newReference(), trip.schedule_id, date, phone, passengers.length, trip.fare_kes * passengers.length, HOLD_MINUTES],
      );
      for (const p of passengers) {
        await tx.query(
          `insert into nickb.booking_seats (booking_id, schedule_id, travel_date, seat, passenger_name, fare_kes)
           values ($1, $2, $3, $4, $5, $6)`,
          [rows[0].id, trip.schedule_id, date, p.seat, p.name, trip.fare_kes],
        );
      }
      return { id: rows[0].id as string };
    });
  } catch (error) {
    const e = error as { code?: string; constraint?: string };
    if (e.code === "23505" && e.constraint === "booking_seats_pkey") return { seatsTaken: true };
    throw error;
  }
}

export async function getBooking(id: string): Promise<Booking | null> {
  if (!isUuid(id)) return null;
  const { rows } = await db().query(
    `select b.id, b.reference, b.status, b.schedule_id, b.travel_date, b.phone, b.seat_count, b.total_kes,
       b.hold_expires_at, b.paid_at, b.status = 'pending' and b.hold_expires_at > now() as held,
       to_char(s.depart_time, 'HH24:MI') as depart_time, s.bus_class, f.name as from_name, t.name as to_name, s.duration_min,
       (select coalesce(json_agg(json_build_object('seat', seat, 'name', passenger_name, 'fare', fare_kes)
          order by length(seat), seat), '[]') from nickb.booking_seats where booking_id = b.id) as seats,
       (select json_build_object('provider', provider, 'ref', provider_ref, 'receipt', receipt_no) from nickb.payments
          where booking_id = b.id and status = 'succeeded' limit 1) as payment,
       exists (select 1 from nickb.payments where booking_id = b.id and status = 'refund_due') as refund_due
     from nickb.bookings b join nickb.schedules s on s.id = b.schedule_id 
     join nickb.towns f on f.id = s.town_id join nickb.towns t on t.id = s.to_town_id
     where b.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findPaidBooking(reference: string, phone: string): Promise<string | null> {
  const { rows } = await db().query(
    "select id from nickb.bookings where reference = $1 and phone = $2 and status = 'paid'",
    [reference, phone],
  );
  return rows[0]?.id ?? null;
}

/** Gives the seats back. Returns false if the booking is no longer unpaid. */
export async function cancelHold(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return transaction(async (tx) => {
    const { rowCount } = await tx.query(
      "update nickb.bookings set status = 'cancelled' where id = $1 and status = 'pending'", [id],
    );
    if (!rowCount) return false;
    await tx.query("delete from nickb.booking_seats where booking_id = $1", [id]);
    return true;
  });
}

export async function recordFailedPayment(bookingId: string, provider: string, ref: string, amount: number) {
  await db().query(
    `insert into nickb.payments (booking_id, provider, provider_ref, amount_kes, status)
     values ($1, $2, $3, $4, 'failed') on conflict do nothing`,
    [bookingId, provider, ref, amount],
  );
}

/**
 * Records money received and issues the ticket. A real provider's callback should call this
 * after checking that the callback is genuine. Calling it twice with one payment is harmless.
 * If the seats have gone, or the amount is wrong, the payment is kept as "refund_due".
 */
export async function confirmPayment(bookingId: string, provider: string, ref: string, amount: number, receipt?: string) {
  return transaction(async (tx) => {
    const { rows } = await tx.query("select status, total_kes, seat_count from nickb.bookings where id = $1 for update", [bookingId]);
    const booking = rows[0];
    if (!booking) throw new Error("Booking not found");
    const seen = await tx.query("select status from nickb.payments where provider = $1 and provider_ref = $2", [provider, ref]);
    if (seen.rows[0]) {
      // The M-Pesa code can arrive after a status check has already confirmed the payment.
      if (receipt) {
        await tx.query("update nickb.payments set receipt_no = $3 where provider = $1 and provider_ref = $2", [provider, ref, receipt]);
      }
      return seen.rows[0].status as "succeeded" | "failed" | "refund_due";
    }

    const seats = await tx.query("select count(*)::int as n from nickb.booking_seats where booking_id = $1", [bookingId]);
    const ok = booking.status === "pending" && seats.rows[0].n === booking.seat_count && amount === booking.total_kes;
    const status = ok ? "succeeded" : "refund_due";
    await tx.query(
      "insert into nickb.payments (booking_id, provider, provider_ref, amount_kes, status, receipt_no) values ($1, $2, $3, $4, $5, $6)",
      [bookingId, provider, ref, amount, status, receipt ?? null],
    );
    if (ok) await tx.query("update nickb.bookings set status = 'paid', paid_at = now() where id = $1", [bookingId]);
    return status;
  });
}
