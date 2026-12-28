import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { kes } from "@/lib/format";
import { busClasses, seatsIn } from "@/lib/seats";
import { addDays, arrival, formatDate, formatDuration, formatShortDate, inBookingWindow, isOpen, today } from "@/lib/time";
import { getTowns, getTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Choose a bus" };

export default async function Trips({ searchParams }: PageProps<"/trips">) {
  const params = await searchParams;
  const from = String(params.from ?? "");
  const date = String(params.date ?? "");
  const to = String(params.to ?? "");
  if (!from || !to || from === to) redirect("/");
  if (!inBookingWindow(date)) redirect(`/trips?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${addDays(today(), 1)}`);

  const [towns, trips] = await Promise.all([getTowns(), getTrips(from, to, date)]);
  const origin = towns.find((t) => t.slug === from);
  const destination = towns.find((t) => t.slug === to);
  if (!origin || !destination) notFound();
  const firstDay = [addDays(date, -3), today()].sort().at(-1)!;
  const days = Array.from({ length: 7 }, (_, i) => addDays(firstDay, i)).filter(inBookingWindow);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/" className="link">Change towns</Link>
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{origin.name} to {destination.name}</h1>
      {trips.length > 0 && (
        <p className="mt-1 text-slate">About {trips[0].road_km} km and {formatDuration(trips[0].duration_min)} by road</p>
      )}

      <nav aria-label="Travel date" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {days.map((d) => (
          <Link key={d} href={`/trips?from=${from}&to=${to}&date=${d}`} aria-current={d === date ? "date" : undefined}
            className={`shrink-0 rounded-md px-4 pt-2.5 pb-2 font-semibold ${d === date ? "bg-navy text-white" : "bg-white hover:bg-line"}`}>
            {formatShortDate(d)}
          </Link>
        ))}
      </nav>

      <h2 className="mt-6 font-bold">{formatDate(date)}</h2>
      {!trips.length && <p className="panel mt-3 p-5">We have no buses on this route. Try a larger town nearby.</p>}
      <ul className="mt-3 space-y-3">
        {trips.map((t) => {
          const left = seatsIn(t.bus_class).length - t.taken;
          const open = isOpen(date, t.depart_time);
          const arrives = arrival(date, t.depart_time, t.duration_min);
          return (
            <li key={t.schedule_id} className="panel grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-4 p-5 sm:grid-cols-[1.3fr_1fr_auto_auto]">
              <div>
                <p className="text-3xl font-extrabold tabular-nums">{t.depart_time}</p>
                <p className="text-sm text-slate">Arrives about {arrives.clock}{arrives.laterDay && ` on ${arrives.laterDay}`}</p>
              </div>
              <div className="order-3 sm:order-none">
                <p className="font-bold">{busClasses[t.bus_class].label}</p>
                <p className="text-sm text-slate">{!open ? "Booking closed" : left > 0 ? `${left} ${left === 1 ? "seat" : "seats"} left` : "Sold out"}</p>
              </div>
              <p className="text-right text-xl font-extrabold tabular-nums">{kes(t.fare_kes)}</p>
              <div className="order-4 text-right sm:order-none">
                {open && left > 0
                  ? <Link href={`/trips/${t.schedule_id}/${date}`} className="btn btn-primary" aria-label={`Choose seats on the ${t.depart_time} bus`}>Choose seats</Link>
                  : <span className="btn bg-mist text-slate">{open ? "Sold out" : "Closed"}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
