"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cancelHold, confirmPayment, createBooking, findPaidBooking, getBooking, recordFailedPayment } from "@/lib/bookings";
import { normalisePhone } from "@/lib/format";
import { paymentMode } from "@/lib/payments";
import { sendPrompt } from "@/lib/mpesa";
import { MAX_SEATS, seatsIn } from "@/lib/seats";
import { isOpen } from "@/lib/time";
import { getTrip } from "@/lib/trips";

export type FormState = { error?: string; seatsTaken?: boolean };

export async function reserveSeats(_: FormState, form: FormData): Promise<FormState> {
  const date = String(form.get("date"));
  const scheduleId = Number(form.get("scheduleId"));
  const trip = Number.isSafeInteger(scheduleId) && scheduleId > 0 && scheduleId < 2 ** 31 ? await getTrip(scheduleId) : null;
  if (!trip || !isOpen(date, trip.depart_time)) return { error: "Booking for this bus has closed. Please choose another departure." };

  const seats = form.getAll("seat").map(String);
  const names = form.getAll("name").map((n) => String(n).trim().replace(/\s+/g, " "));
  const valid = new Set(seatsIn(trip.bus_class));
  if (!seats.length || seats.length > MAX_SEATS || new Set(seats).size !== seats.length || !seats.every((s) => valid.has(s))) {
    return { error: `Choose between 1 and ${MAX_SEATS} seats.` };
  }
  if (names.length !== seats.length || names.some((n) => n.length < 2 || n.length > 80)) {
    return { error: "Enter the full name of each passenger." };
  }
  const phone = normalisePhone(String(form.get("phone")));
  if (!phone) return { error: "Enter a valid phone number, for example 0712 345 678." };

  const result = await createBooking({ trip, date, phone, passengers: seats.map((seat, i) => ({ seat, name: names[i] })) });
  if ("seatsTaken" in result) {
    return { error: "Someone else has just taken one of those seats. Please choose again.", seatsTaken: true };
  }
  redirect(`/booking/${result.id}/pay`);
}

export async function changeSeats(form: FormData) {
  const booking = await getBooking(String(form.get("id")));
  if (!booking) redirect("/");
  if (booking.status === "pending") await cancelHold(booking.id);
  redirect(booking.status === "paid" ? `/booking/${booking.id}` : `/trips/${booking.schedule_id}/${booking.travel_date}`);
}

export async function payWithTest(_: FormState, form: FormData): Promise<FormState> {
  if (paymentMode() !== "test") return { error: "Test payments are switched off." };
  const booking = await getBooking(String(form.get("id")));
  if (!booking) return { error: "We could not find this booking." };
  if (booking.held) {
    const ref = `TEST-${randomUUID().slice(0, 8).toUpperCase()}`;
    if (form.get("outcome") === "fail") {
      await recordFailedPayment(booking.id, "test", ref, booking.total_kes);
      return { error: "The test payment was declined. Your seats are still held, so you can try again." };
    }
    await confirmPayment(booking.id, "test", ref, booking.total_kes);
  }
  redirect(`/booking/${booking.id}`);
}

export async function payWithMpesa(_: FormState, form: FormData): Promise<FormState> {
  if (paymentMode() !== "mpesa") return { error: "M-Pesa payments are not switched on yet." };
  const booking = await getBooking(String(form.get("id")));
  if (!booking) return { error: "We could not find this booking." };
  if (!booking.held) redirect(`/booking/${booking.id}`);
  const phone = normalisePhone(String(form.get("phone")));
  if (!phone?.startsWith("+254")) return { error: "Enter the Safaricom number that will pay, for example 0712 345 678." };
  const error = await sendPrompt(booking, phone.slice(1));
  if (error) return { error };
  refresh();
  return {};
}

export async function findBooking(_: FormState, form: FormData): Promise<FormState> {
  const reference = String(form.get("reference")).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const phone = normalisePhone(String(form.get("phone")));
  const id = phone && (await findPaidBooking(reference, phone));
  if (!id) return { error: "No paid booking matches that reference and phone number. Check both and try again." };
  redirect(`/booking/${id}`);
}
