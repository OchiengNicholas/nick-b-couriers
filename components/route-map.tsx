"use client";

import type { Town } from "@/lib/trips";

const NAIROBI = { lat: -1.286, lng: 36.817 };
const SCALE = 62;
const x = (lng: number) => (lng - 33.7) * SCALE;
const y = (lat: number) => (4.4 - lat) * SCALE;
const LABELLED = new Set(["mombasa", "kisumu", "garissa", "lodwar", "mandera", "marsabit", "wajir", "lamu-mokowe", "moyale"]);

/** Every town drawn at its real position. The form offers the same choice to keyboard and screen reader users. */
export function RouteMap({ towns, selected, onSelect }: {
  towns: Town[]; selected: Town | null; onSelect: (town: Town) => void;
}) {
  const nx = x(NAIROBI.lng);
  const ny = y(NAIROBI.lat);
  return (
    <svg viewBox="0 0 535 555" className="mx-auto w-full max-w-[520px]" aria-hidden="true">
      {towns.map((t) => (
        <line key={t.slug} x1={x(t.lng)} y1={y(t.lat)} x2={nx} y2={ny} stroke="var(--color-sky)" strokeOpacity={selected ? 0.3 : 0.65} strokeWidth="1.25" />
      ))}
      {selected && (
        <line key={selected.slug} className="route-line" pathLength={1} x1={x(selected.lng)} y1={y(selected.lat)} x2={nx} y2={ny}
          stroke="var(--color-orange)" strokeWidth="4" strokeLinecap="round" />
      )}
      {towns.map((t) => {
        const on = selected?.slug === t.slug;
        const left = t.lng > 40;
        return (
          <g key={t.slug} onClick={() => onSelect(t)} className="group cursor-pointer">
            <title>{t.name}</title>
            <circle cx={x(t.lng)} cy={y(t.lat)} r="11" fill="transparent" />
            <circle cx={x(t.lng)} cy={y(t.lat)} r={on ? 7 : 4} className={on ? "fill-orange" : "fill-mist group-hover:fill-orange"} />
            {(on || (!selected && LABELLED.has(t.slug))) && (
              <text x={x(t.lng) + (left ? -12 : 12)} y={y(t.lat) + 5} textAnchor={left ? "end" : "start"}
                className="fill-white stroke-navy text-[15px] font-semibold" strokeWidth="5" paintOrder="stroke">{t.name}</text>
            )}
          </g>
        );
      })}
      <circle cx={nx} cy={ny} r="10" fill="var(--color-orange)" stroke="#fff" strokeWidth="3" />
      <text x={nx + 16} y={ny + 7} className="fill-white stroke-navy text-[20px] font-extrabold" strokeWidth="6" paintOrder="stroke">Nairobi</text>
    </svg>
  );
}
