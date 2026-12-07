"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import { ChevronIcon } from "@/components/vffl/manager-profiles/ui";
import {
  ACCENT,
  INSET_BG,
  OPTION_HOVER_CSS,
  SURFACE,
  TEXT,
} from "./theme";

interface DefenseAnalysisHeaderProps {
  season: number;
  seasons: number[];
  defenseCount: number;
}

/**
 * Page header with left-aligned custom listbox Season selector (?season=YYYY).
 * No native <select> elements — dynamically themed with VFSN CSS variables.
 */
export default function DefenseAnalysisHeader({
  season,
  seasons,
  defenseCount,
}: DefenseAnalysisHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const options = seasons.length > 0 ? seasons : [season];

  const handleSelectSeason = (nextSeason: number) => {
    setOpen(false);
    if (nextSeason === season) return;

    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("season", String(nextSeason));
    const nextStr = params.toString();

    triggerVfsnFilterLoading(
      nextStr,
      currentStr,
      `Loading ${nextSeason} Defense Analysis...`
    );
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <header className="w-full flex flex-row items-center justify-between gap-6">
      <style dangerouslySetInnerHTML={{ __html: OPTION_HOVER_CSS }} />

      {/* Left: Season Dropdown + Broadcast Title */}
      <div className="flex flex-row items-center gap-6">
        <div ref={dropdownRef} className="relative w-52 shrink-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label="Select Season"
            onClick={() => setOpen((prev) => !prev)}
            className="w-full inline-flex items-center justify-between gap-3 pl-4 pr-2.5 py-2.5 rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_4px_20px_rgba(0,0,0,0.25)] cursor-pointer transition-colors duration-200"
            style={{ backgroundColor: SURFACE, color: TEXT }}
          >
            <span className="flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: ACCENT }}
              />
              <span className="text-sm font-black uppercase tracking-[0.14em] tabular-nums">
                {season} Season
              </span>
            </span>
            <span
              className="inline-flex w-7 h-7 items-center justify-center rounded-lg border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_BG, color: ACCENT }}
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
                  <li
                    key={`da-season-${yr}`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSeason(yr)}
                      className="vfsn-da-option w-full text-left px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-[0.14em] tabular-nums transition-colors cursor-pointer"
                      style={
                        isSelected
                          ? { backgroundColor: ACCENT, color: SURFACE }
                          : { color: TEXT }
                      }
                    >
                      {yr} Season
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-0.5">
          <h1
            className="text-2xl font-black uppercase tracking-[0.08em] leading-none m-0"
            style={{ color: "var(--vfsn-text)" }}
          >
            Defense Analysis
          </h1>
          <span className="text-xs font-bold uppercase tracking-[0.14em] opacity-65">
            Positional Matchup Matrix &amp; Points Allowed
          </span>
        </div>
      </div>

      {/* Right: Compact Scale Legend */}
      <div
        className="flex flex-row items-center gap-4 px-4 py-2.5 rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_4px_20px_rgba(0,0,0,0.25)]"
        style={{ backgroundColor: SURFACE, color: TEXT }}
      >
        <span className="text-[11px] font-black uppercase tracking-[0.14em] tabular-nums opacity-75">
          {defenseCount} Defenses
        </span>
        <span className="opacity-30 font-light">|</span>
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] opacity-85">
            Tough
          </span>
          <span
            className="w-20 h-3 rounded-sm border border-[var(--vfsn-border)]"
            style={{
              background:
                "linear-gradient(90deg, rgba(34, 197, 94, 0.55) 0%, rgba(250, 204, 21, 0.55) 33%, rgba(249, 115, 22, 0.55) 67%, rgba(239, 68, 68, 0.55) 100%)",
            }}
          />
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] opacity-85">
            Easy
          </span>
        </div>
      </div>
    </header>
  );
}
