"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { reserveSeats, type FormState } from "@/app/actions";
import { kes } from "@/lib/format";
import { busClasses, MAX_SEATS, type BusClass } from "@/lib/seats";

export function SeatPicker({ scheduleId, date, busClass, fare, taken }: {
  scheduleId: number; date: string; busClass: BusClass; fare: number; taken: string[];
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState("");
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await reserveSeats(prev, form);
    if (result?.seatsTaken) router.refresh();
    return result;
  }, {});

  const unavailable = new Set(taken);
  const chosen = picked.filter((s) => !unavailable.has(s)); // a refresh can show that a seat has gone
  const full = chosen.length >= MAX_SEATS;
  const toggle = (seat: string) =>
    setPicked(chosen.includes(seat) ? chosen.filter((s) => s !== seat) : full ? chosen : [...chosen, seat]);

  return (
    <div className="mt-8 grid items-start gap-8 md:grid-cols-[20rem_1fr]">
      <section aria-label="Seat map" className="mx-auto w-full max-w-xs">
        <div className="rounded-t-[2.5rem] rounded-b-xl border-2 border-navy bg-white px-5 pt-5 pb-6">
          <p className="mb-5 flex justify-between border-b border-line pb-3 text-sm text-slate"><span>Door</span><span>Driver</span></p>
          <div className="space-y-2">
            {busClasses[busClass].rows.map((row, i) => (
              <div key={i} className="flex justify-between">
                {row.map((seat, j) => {
                  if (!seat) return <span key={j} className="w-10" />;
                  const gone = unavailable.has(seat);
                  const on = chosen.includes(seat);
                  return (
                    <button key={seat} type="button" disabled={gone || (full && !on)} aria-pressed={on} onClick={() => toggle(seat)}
                      aria-label={`Seat ${seat}${gone ? ", taken" : ""}`}
                      className={`h-10 w-11 rounded-t-lg rounded-b-sm border pt-0.5 text-sm font-bold tabular-nums transition-colors ${
                        gone ? "border-line bg-line text-slate line-through"
                          : on ? "border-orange bg-orange text-ink"
                            : "border-sky bg-white text-navy hover:bg-mist disabled:opacity-50"}`}>
                      {seat}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <ul className="mt-4 flex justify-center gap-5 text-sm">
          {[["Free", "border-sky bg-white"], ["Yours", "border-orange bg-orange"], ["Taken", "border-line bg-line"]].map(([label, look]) => (
            <li key={label} className="flex items-center gap-2"><span className={`size-4 rounded-sm border ${look}`} /><span className="pt-0.5">{label}</span></li>
          ))}
        </ul>
      </section>

      <form action={submit} className="panel space-y-5 p-5 sm:p-7 md:sticky md:top-6">
        <input type="hidden" name="scheduleId" value={scheduleId} />
        <input type="hidden" name="date" value={date} />
        <h2 className="text-xl font-extrabold">Passenger details</h2>
        {!chosen.length && <p className="text-slate">Tap a free seat on the bus to begin. You can book up to {MAX_SEATS} seats at once.</p>}
        {chosen.map((seat) => (
          <div key={seat}>
            <input type="hidden" name="seat" value={seat} />
            <label htmlFor={`name-${seat}`} className="label">Full name for seat {seat}</label>
            <input id={`name-${seat}`} name="name" className="field" required minLength={2} maxLength={80} autoComplete="off"
              value={names[seat] ?? ""} onChange={(e) => setNames({ ...names, [seat]: e.target.value })} />
          </div>
        ))}
        {chosen.length > 0 && (
          <>
            <div>
              <label htmlFor="phone" className="label">Phone number</label>
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required className="field" placeholder="0712 345 678"
                aria-describedby="phone-hint" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <p id="phone-hint" className="mt-1.5 text-sm text-slate">You will need this number to find your ticket again.</p>
            </div>
            <p className="flex items-baseline justify-between border-t border-line pt-5">
              <span>{chosen.length} {chosen.length === 1 ? "seat" : "seats"} at {kes(fare)}</span>
              <strong className="text-2xl font-extrabold tabular-nums">{kes(fare * chosen.length)}</strong>
            </p>
          </>
        )}
        {state?.error && <p role="alert" className="error">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={!chosen.length || pending}>
          {pending ? "Holding your seats…" : "Continue to payment"}
        </button>
      </form>
    </div>
  );
}
