"use client";

import type { Town } from "@/lib/trips";

const SCALE = 62;
const x = (t: Town) => (t.lng - 33.7) * SCALE;
const y = (t: Town) => (4.4 - t.lat) * SCALE;
const LABELLED = new Set(["nairobi", "mombasa", "kisumu", "garissa", "lodwar", "mandera", "marsabit", "wajir", "lamu-mokowe", "moyale"]);

/** Every town drawn at its real position. The form offers the same choice to keyboard and screen reader users. */
export function RouteMap({ towns, origin, from, to, onPick }: {
  towns: Town[]; origin: Town; from: Town | null; to: Town | null; onPick: (town: Town) => void;
}) {
  // Chosen towns go last so nothing covers them.
  const rank = (t: Town) => (t.slug === from?.slug || t.slug === to?.slug ? 1 : 0);
  return (
    <svg viewBox="0 0 535 555" className="mx-auto w-full max-w-[520px]" aria-hidden="true">
      {towns.map((t) => (
        <line key={t.slug} x1={x(origin)} y1={y(origin)} x2={x(t)} y2={y(t)} stroke="var(--color-sky)" strokeOpacity={from && to ? 0.25 : 0.65} strokeWidth="1.25" />
      ))}
      {from && to && (
        <line key={`${from.slug}-${to.slug}`} className="route-line" pathLength={1} x1={x(from)} y1={y(from)} x2={x(to)} y2={y(to)}
          stroke="var(--color-orange)" strokeWidth="4" strokeLinecap="round" />
      )}
      {[...towns].sort((a, b) => rank(a) - rank(b)).map((t) => {
        const isFrom = t.slug === from?.slug;
        const isTo = t.slug === to?.slug;
        const on = isFrom || isTo;
        // Labels sit away from the other end of the route, and inside the map's edges.
        const other = isFrom ? to : isTo ? from : null;
        const left = t.lng > 40 || (other !== null && other.lng > t.lng && t.lng > 35.5);
        return (
          <g key={t.slug} onClick={() => onPick(t)} className="group cursor-pointer">
            <title>{t.name}</title>
            <circle cx={x(t)} cy={y(t)} r="11" fill="transparent" />
            {on
              ? <circle cx={x(t)} cy={y(t)} r="8" stroke="#fff" strokeWidth="3" className={isTo ? "fill-orange" : "fill-navy"} />
              : <circle cx={x(t)} cy={y(t)} r="4" className="fill-mist group-hover:fill-orange" />}
            {(on || (!(from && to) && LABELLED.has(t.slug))) && (
              <text x={x(t) + (left ? -14 : 14)} y={y(t) + 5} textAnchor={left ? "end" : "start"} strokeWidth="5" paintOrder="stroke"
                className={`fill-white stroke-navy ${on ? "text-[18px] font-extrabold" : "text-[15px] font-semibold"}`}>{t.name}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
