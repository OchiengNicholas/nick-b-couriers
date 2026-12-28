"use client";

import { useId, useRef, useState } from "react";
import type { Town } from "@/lib/trips";

/** A type-to-search list of towns. Typing a county finds the towns in it. */
export function TownField({ name, label, towns, value, onChange }: {
  name: string; label: string; towns: Town[]; value: Town | null; onChange: (town: Town | null) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string | null>(null); // null while not typing
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = (query ?? "").trim().toLowerCase();
  const starts = (t: Town) => t.name.toLowerCase().startsWith(q);
  const matches = towns
    .filter((t) => t.name.toLowerCase().includes(q) || t.county.toLowerCase().includes(q))
    .sort((a, b) => Number(starts(b)) - Number(starts(a)));

  function choose(town: Town) {
    onChange(town);
    setQuery(null);
    setOpen(false);
    input.current?.setCustomValidity("");
  }

  function move(to: number) {
    const next = (to + matches.length) % Math.max(matches.length, 1);
    setActive(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="label">{label}</label>
      <input
        ref={input} id={id} className="field" placeholder="Town or county" required autoComplete="off"
        role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${id}-${active}` : undefined}
        value={query ?? value?.name ?? ""}
        onFocus={(e) => { e.target.select(); setActive(0); setOpen(true); }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value); setActive(0); setOpen(true); onChange(null);
          e.target.setCustomValidity(e.target.value ? "Choose a town from the list." : "");
        }}
        onBlur={() => {
          setOpen(false);
          const exact = towns.find((t) => t.name.toLowerCase() === q);
          if (exact) choose(exact);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); if (open) move(active + 1); else setOpen(true); }
          else if (e.key === "ArrowUp") { e.preventDefault(); move(active - 1); }
          else if (e.key === "Enter" && open && !value && matches[active]) { e.preventDefault(); choose(matches[active]); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      <input type="hidden" name={name} value={value?.slug ?? ""} />
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Towns" onMouseDown={(e) => e.preventDefault()}
          className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {matches.map((t, i) => (
            <li key={t.slug} id={`${id}-${i}`} role="option" aria-selected={i === active} onClick={() => choose(t)} onMouseMove={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 ${i === active ? "bg-mist" : ""}`}>
              <span className="font-semibold">{t.name}</span>
              <span className="text-sm text-slate">{t.county} County</span>
            </li>
          ))}
          {!matches.length && <li className="px-3 py-3 text-slate">No other town matches “{query}”. Try the nearest larger town or your county.</li>}
        </ul>
      )}
    </div>
  );
}
