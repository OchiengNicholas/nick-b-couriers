import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { changeSeats } from "@/app/actions";
import { HoldTimer } from "@/components/hold-timer";
import { MpesaPay, TestPay } from "@/components/pay-forms";
import { getBooking } from "@/lib/bookings";
import { company } from "@/lib/company";
import { kes } from "@/lib/format";
import { promptState } from "@/lib/mpesa";
import { paymentMode } from "@/lib/payments";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Pay for your booking" };

export default async function Pay({ params }: PageProps<"/booking/[id]/pay">) {
  const { id } = await params;
  const mode = paymentMode();
  const prompt = mode === "mpesa" && (await getBooking(id)) ? await promptState(id) : { status: "none" as const };
  const booking = await getBooking(id);
  if (!booking) notFound();
  if (!booking.held && prompt.status !== "pending") redirect(`/booking/${id}`);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Pay for your booking</h1>
      <HoldTimer expiresAt={booking.hold_expires_at.toISOString()} />
      <div className="mt-8 grid items-start gap-6 md:grid-cols-[1.2fr_1fr]">
        <section className="panel p-5 sm:p-7">
          {mode === "mpesa" ? (
            <MpesaPay id={id} total={booking.total_kes} phone={booking.phone} till={company.mpesaTill} prompt={prompt} />
          ) : mode === "test" ? (
            <TestPay id={id} total={booking.total_kes} till={company.mpesaTill} />
          ) : (
            <p className="error">Payment is not set up yet, so this booking cannot be completed.</p>
          )}
        </section>
        <section className="panel p-5 sm:p-7" aria-label="Your trip">
          <h2 className="text-xl font-extrabold">{booking.from_name} to {booking.to_name}</h2>
          <p className="mt-1 text-slate">{formatDate(booking.travel_date)} at {booking.depart_time}</p>
          <ul className="mt-5 border-t border-line">
            {booking.seats.map((s) => (
              <li key={s.seat} className="flex justify-between gap-4 border-b border-line py-3">
                <span className="min-w-0 break-words"><strong>{s.seat}</strong> {s.name}</span>
                <span className="shrink-0 tabular-nums">{kes(s.fare)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-baseline justify-between"><span>Total</span><strong className="text-2xl font-extrabold tabular-nums">{kes(booking.total_kes)}</strong></p>
          {prompt.status !== "pending" && (
            <form action={changeSeats} className="mt-5">
              <input type="hidden" name="id" value={id} />
              <button className="link">Change seats</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
