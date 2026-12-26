import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { kes } from "@/lib/format";
import { busClasses, seatsIn } from "@/lib/seats";
import { addDays, arrival, formatDate, formatDuration, formatShortDate, inBookingWindow, isOpen, today } from "@/lib/time";
import { getTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Choose a bus" };

export default async function Trips({ searchParams }: PageProps<"/trips">) {
  const params = await searchParams;
  const from = String(params.from ?? "");
  const date = String(params.date ?? "");
  if (!from) redirect("/");
  if (!inBookingWindow(date)) redirect(`/trips?from=${encodeURIComponent(from)}&date=${addDays(today(), 1)}`);

  const trips = await getTrips(from, date);
  if (!trips.length) notFound();
  const { town, county, duration_min, road_km } = trips[0];
  const firstDay = [addDays(date, -3), today()].sort().at(-1)!;
  const days = Array.from({ length: 7 }, (_, i) => addDays(firstDay, i)).filter(inBookingWindow);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/" className="link">Change town</Link>
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{town} to Nairobi</h1>
      <p className="mt-1 text-slate">{county} County, about {road_km} km and {formatDuration(duration_min)} by road</p>

      <nav aria-label="Travel date" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {days.map((d) => (
          <Link key={d} href={`/trips?from=${from}&date=${d}`} aria-current={d === date ? "date" : undefined}
            className={`shrink-0 rounded-md px-4 pt-2.5 pb-2 font-semibold ${d === date ? "bg-navy text-white" : "bg-white hover:bg-line"}`}>
            {formatShortDate(d)}
          </Link>
        ))}
      </nav>

      <h2 className="mt-6 font-bold">{formatDate(date)}</h2>
      <ul className="mt-3 space-y-3">
        {trips.map((t) => {
          const left = seatsIn(t.bus_class).length - t.taken;
          const open = isOpen(date, t.depart_time);
          const arrives = arrival(date, t.depart_time, t.duration_min);
          return (
            <li key={t.schedule_id} className="panel grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-4 p-5 sm:grid-cols-[1.3fr_1fr_auto_auto]">
              <div>
                <p className="text-3xl font-extrabold tabular-nums">{t.depart_time}</p>
                <p className="text-sm text-slate">Arrives about {arrives.clock}{arrives.nextDay && " the next day"}</p>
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
