import Link from "next/link";
import { TripSearch } from "@/components/trip-search";
import { databaseUrl } from "@/lib/database-url.mjs";
import { kes } from "@/lib/format";
import { addDays, BOOKING_WINDOW_DAYS, today } from "@/lib/time";
import { getTowns, type Town } from "@/lib/trips";

function NoDatabase({ reason }: { reason: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <h1 className="text-3xl font-extrabold">Booking is not available right now</h1>
      <p className="mt-3 text-slate">Please try again in a few minutes.</p>
      <p className="mt-8 border-t border-line pt-4 text-sm text-slate">
        For the site owner: {reason} In Vercel, check that a Postgres database is connected under Storage and that
        DATABASE_URL is its address, then redeploy.
      </p>
    </div>
  );
}

export default async function Home() {
  if (!databaseUrl()) return <NoDatabase reason="No database is connected." />;
  let towns: Town[];
  try {
    towns = await getTowns();
  } catch (error) {
    console.error("Could not read the towns", error);
    const code = (error as { code?: string }).code;
    // 42P01: the database answers, but the tables have not been created.
    return <NoDatabase reason={code === "42P01" ? "The database is empty." : `The database did not answer${code ? ` (${code})` : ""}.`} />;
  }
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
