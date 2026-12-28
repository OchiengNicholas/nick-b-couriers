"use client";

import Form from "next/form";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Fare, Town } from "@/lib/trips";
import { kes } from "@/lib/format";
import { formatDuration } from "@/lib/time";
import { RouteMap } from "./route-map";
import { TownField } from "./town-field";

export function TripSearch({ towns, nairobiFares, today, defaultDate, lastDate }: {
  towns: Town[]; nairobiFares: Fare[]; today: string; defaultDate: string; lastDate: string;
}) {
  const [from, setFrom] = useState<Town | null>(null);
  const [to, setTo] = useState<Town | null>(null);
  const [fares, setFares] = useState({ from: "nairobi", list: nairobiFares });

  // Until a town is chosen, the fares and the map show Nairobi.
  const origin = from ?? towns.find((t) => t.slug === "nairobi") ?? towns[0];
  useEffect(() => {
    if (fares.from === origin.slug) return;
    const request = new AbortController();
    fetch(`/api/fares/${origin.slug}`, { signal: request.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`Fares: ${res.status}`))))
      .then((list: Fare[]) => setFares({ from: origin.slug, list }))
      .catch((error) => { if (!request.signal.aborted) console.error(error); });
    return () => request.abort();
  }, [origin.slug, fares.from]);
  const loaded = fares.from === origin.slug;
  const route = from && to && loaded ? fares.list.find((f) => f.slug === to.slug) : undefined;

  // On the map, the first tap is where you leave from and the second is where you go.
  function pickOnMap(town: Town) {
    if (from && to) { setFrom(town); setTo(null); }
    else if (!from) { if (town.slug !== to?.slug) setFrom(town); }
    else if (town.slug !== from.slug) setTo(town);
  }

  return (
    <>
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:pt-6">
          <div>
            <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">Where are you going?</h1>
            <p className="mt-4 max-w-md text-lg text-mist">
              Book a bus between towns in every county of Kenya, pay by <span className="whitespace-nowrap">M-Pesa</span> and print your ticket.
            </p>
            <Form action="/trips" className="panel mt-8 space-y-4 p-5 text-ink sm:p-6">
              <TownField name="from" label="From" towns={towns.filter((t) => t.slug !== to?.slug)} value={from} onChange={setFrom} />
              <div className="relative">
                <TownField name="to" label="To" towns={towns.filter((t) => t.slug !== from?.slug)} value={to} onChange={setTo} />
                <button type="button" onClick={() => { setFrom(to); setTo(from); }} disabled={!from && !to}
                  className="absolute -top-1.5 right-0 rounded-sm px-1 text-sm font-semibold text-navy underline underline-offset-4 disabled:text-slate disabled:no-underline">
                  Swap towns
                </button>
              </div>
              <div>
                <label htmlFor="date" className="label">Travel date</label>
                <input id="date" name="date" type="date" required min={today} max={lastDate} defaultValue={defaultDate} className="field" />
              </div>
              <button className="btn btn-primary w-full">Show buses</button>
            </Form>
          </div>
          <div>
            <RouteMap towns={towns} origin={origin} from={from} to={to} onPick={pickOnMap} />
            <p className="mt-2 min-h-12 text-center text-mist" aria-live="polite">
              {from && to ? (
                <><strong className="text-white">{from.name} to {to.name}</strong><br />
                  {route ? `about ${route.road_km} km, ${formatDuration(route.duration_min)}, from ${kes(route.fare_from)}` : loaded && "No buses on this route"}</>
              ) : from ? `Leaving from ${from.name}. Now choose where you are going.`
                : "Tap a town to leave from, then where you are going."}
            </p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-8 sm:px-6">
        <h2 className="text-2xl font-extrabold">Fares from {origin.name}</h2>
        <p className="mt-1 text-slate">
          The lowest fare for one seat. {from ? "Choose a town to see tomorrow’s buses." : "Choose a “From” town above to see its fares."}
        </p>
        <ul className={`mt-6 grid gap-x-10 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loaded ? "" : "pointer-events-none opacity-40"}`} aria-busy={!loaded}>
          {fares.list.map((f) => (
            <li key={f.slug} className="border-b border-line">
              <Link href={`/trips?from=${fares.from}&to=${f.slug}&date=${defaultDate}`} prefetch={false}
                className="flex items-baseline justify-between gap-4 py-2.5 hover:text-navy hover:underline">
                <span className="font-semibold">{f.name}</span>
                <span className="tabular-nums text-slate">{kes(f.fare_from)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
