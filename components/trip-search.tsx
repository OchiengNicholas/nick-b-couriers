"use client";

import Form from "next/form";
import { useState } from "react";
import type { Town } from "@/lib/trips";
import { kes } from "@/lib/format";
import { formatDuration } from "@/lib/time";
import { RouteMap } from "./route-map";
import { TownField } from "./town-field";

export function TripSearch({ towns, today, defaultDate, lastDate }: {
  towns: Town[]; today: string; defaultDate: string; lastDate: string;
}) {
  const [town, setTown] = useState<Town | null>(null);
  return (
    <section className="bg-navy text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:pt-6">
        <div>
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">All roads lead to Nairobi</h1>
          <p className="mt-4 max-w-md text-lg text-mist">
            Book your seat from any county in Kenya, pay by <span className="whitespace-nowrap">M-Pesa</span> and print your ticket.
          </p>
          <Form action="/trips" className="panel mt-8 space-y-4 p-5 text-ink sm:p-6">
            <TownField towns={towns} value={town} onChange={setTown} />
            <div>
              <label htmlFor="date" className="label">Travel date</label>
              <input id="date" name="date" type="date" required min={today} max={lastDate} defaultValue={defaultDate} className="field" />
            </div>
            <button className="btn btn-primary w-full">Show buses to Nairobi</button>
          </Form>
        </div>
        <div>
          <RouteMap towns={towns} selected={town} onSelect={setTown} />
          <p className="mt-2 min-h-12 text-center text-mist" aria-live="polite">
            {town ? (
              <><strong className="text-white">{town.name} to Nairobi</strong><br />
                about {town.road_km} km, {formatDuration(town.duration_min)}, from {kes(town.fare_from)}</>
            ) : "Choose a town on the map or type it in the form."}
          </p>
        </div>
      </div>
    </section>
  );
}
