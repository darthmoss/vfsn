"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronIcon } from "@/components/vffl/manager-profiles/ui";
import { ACCENT, INSET_BG, OPTION_HOVER_CSS, SURFACE, TEXT } from "./theme";

interface SeasonDropdownProps {
  season: number;
  seasons: number[];
  onSelect: (season: number) => void;
}

/** Custom listbox season selector (no native <select>). */
export default function SeasonDropdown({ season, seasons, onSelect }: SeasonDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const options = seasons.length > 0 ? seasons : [season];

  return (
    <div ref={ref} className="relative w-full">
      <style dangerouslySetInnerHTML={{ __html: OPTION_HOVER_CSS }} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full inline-flex items-center justify-between gap-3 pl-4 pr-2 py-2 rounded-[10px] border border-[var(--vfsn-border)] cursor-pointer transition-colors"
        style={{ backgroundColor: INSET_BG, color: TEXT }}
      >
        <span className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: ACCENT }} />
          <span className="text-sm font-black uppercase tracking-[0.14em] tabular-nums">
            {season} Season
          </span>
        </span>
        <span
          className="inline-flex w-7 h-7 items-center justify-center rounded-lg border border-[var(--vfsn-border)]"
          style={{ color: ACCENT }}
        >
          <ChevronIcon open={open} />
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Select Season"
          className="z-40 absolute left-0 right-0 top-full mt-2 max-h-72 overflow-y-auto rounded-xl border border-[var(--vfsn-border)] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col gap-0.5 m-0 list-none"
          style={{ backgroundColor: SURFACE, color: TEXT }}
        >
          {options.map((yr) => {
            const isSelected = yr === season;
            return (
              <li key={`season-${yr}`} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (yr !== season) onSelect(yr);
                  }}
                  className="vfsn-pa-option w-full text-left px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-[0.14em] tabular-nums transition-colors cursor-pointer"
                  style={isSelected ? { backgroundColor: ACCENT, color: SURFACE } : { color: TEXT }}
                >
                  {yr} Season
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
