import Link from "next/link";
import { TripSearch } from "@/components/trip-search";
import { kes } from "@/lib/format";
import { addDays, BOOKING_WINDOW_DAYS, today } from "@/lib/time";
import { getTowns } from "@/lib/trips";

export default async function Home() {
  const towns = await getTowns();
  const tomorrow = addDays(today(), 1);
  return (
    <>
      <TripSearch towns={towns} today={today()} defaultDate={tomorrow} lastDate={addDays(today(), BOOKING_WINDOW_DAYS)} />
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-8 sm:px-6">
        <h2 className="text-2xl font-extrabold">Fares to Nairobi</h2>
        <p className="mt-1 text-slate">The lowest fare for one seat. Choose a town to see tomorrow’s buses.</p>
        <ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {towns.map((t) => (
            <li key={t.slug} className="border-b border-line">
              <Link href={`/trips?from=${t.slug}&date=${tomorrow}`} className="flex items-baseline justify-between gap-4 py-2.5 hover:text-navy hover:underline">
                <span className="font-semibold">{t.name}</span>
                <span className="tabular-nums text-slate">{kes(t.fare_from)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
