"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  ALL_PRO_AGG_OPTIONS,
  type AllProAggMode,
} from "@/types/hof-all-pro";

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.28)";

export interface AllProSeasonControlsProps {
  availableSeasons: number[];
  selectedSeason: number | null;
  agg: AllProAggMode;
}

export default function AllProSeasonControls({
  availableSeasons,
  selectedSeason,
  agg,
}: AllProSeasonControlsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  // Render-time optimistic state sync (avoids setState inside useEffect)
  const [optimisticSeason, setOptimisticSeason] = useState<number | null>(
    selectedSeason
  );
  const [syncedSeason, setSyncedSeason] = useState<number | null>(
    selectedSeason
  );
  if (selectedSeason !== syncedSeason) {
    setSyncedSeason(selectedSeason);
    setOptimisticSeason(selectedSeason);
  }

  const [optimisticAgg, setOptimisticAgg] = useState<AllProAggMode>(agg);
  const [syncedAgg, setSyncedAgg] = useState<AllProAggMode>(agg);
  if (agg !== syncedAgg) {
    setSyncedAgg(agg);
    setOptimisticAgg(agg);
  }

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hoveredSeason, setHoveredSeason] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  const navigateWithParams = (
    nextSeason: number | null,
    nextAgg: AllProAggMode,
    loadingLabel: string
  ) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    if (nextSeason !== null) {
      params.set("season", String(nextSeason));
    } else {
      params.delete("season");
    }
    params.set("agg", nextAgg);

    const nextStr = params.toString();
    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    startTransition(() => {
      router.push(`${pathname}?${nextStr}`, { scroll: false });
    });
  };

  const handleSelectSeason = (season: number) => {
    setDropdownOpen(false);
    if (season === optimisticSeason) return;
    setOptimisticSeason(season);
    navigateWithParams(
      season,
      optimisticAgg,
      `Loading ${season} All-Pro Teams...`
    );
  };

  const handleSelectAgg = (nextAgg: AllProAggMode) => {
    if (nextAgg === optimisticAgg) return;
    setOptimisticAgg(nextAgg);
    const modeLabel = nextAgg === "avg" ? "Per-Game Avg" : "Season Totals";
    navigateWithParams(
      optimisticSeason,
      nextAgg,
      `Loading ${modeLabel}...`
    );
  };

  return (
    <div className="flex flex-row flex-wrap items-center gap-4 shrink-0">
      {/* Season Custom Dropdown */}
      {availableSeasons.length > 0 && (
        <div
          ref={dropdownRef}
          className="relative flex flex-row items-center gap-2.5"
        >
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-60 whitespace-nowrap">
            Season
          </span>

          <div className="relative min-w-[126px]">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              aria-label="Select Season"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="w-full h-[38px] px-3.5 rounded-[10px] border flex flex-row items-center justify-between gap-2.5 text-xs font-black tracking-[0.06em] tabular-nums transition-colors cursor-pointer"
              style={{
                backgroundColor: INSET_DEEP_BG,
                color: HIGHLIGHT,
                borderColor: dropdownOpen ? HIGHLIGHT : "var(--vfsn-border)",
              }}
            >
              <span>
                {optimisticSeason !== null
                  ? String(optimisticSeason)
                  : "Season"}
              </span>

              <svg
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {dropdownOpen && (
              <ul
                role="listbox"
                aria-label="Select Season"
                className="absolute top-full right-0 left-0 mt-1.5 z-40 max-h-72 overflow-y-auto rounded-[10px] border border-[var(--vfsn-border)] p-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.5)] flex flex-col gap-0.5"
                style={{ backgroundColor: SURFACE, color: TEXT }}
              >
                {availableSeasons.map((season) => {
                  const isSelected = season === optimisticSeason;
                  const isHovered = hoveredSeason === season;
                  return (
                    <li
                      key={season}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHoveredSeason(season)}
                      onMouseLeave={() => setHoveredSeason(null)}
                      onClick={() => handleSelectSeason(season)}
                      className="px-3 py-2 rounded-[7px] text-xs font-black tracking-[0.06em] tabular-nums cursor-pointer transition-colors flex items-center justify-between"
                      style={{
                        backgroundColor: isSelected
                          ? HIGHLIGHT
                          : isHovered
                            ? INSET_BG
                            : "transparent",
                        color: isSelected
                          ? SURFACE
                          : isHovered
                            ? HIGHLIGHT
                            : TEXT,
                      }}
                    >
                      <span>{String(season)}</span>
                      {isSelected && (
                        <span className="text-[10px] font-black uppercase tracking-[0.08em]">
                          Active
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Total | Avg Segmented Toggle */}
      <div
        role="tablist"
        aria-label="Aggregation Mode"
        className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
        style={{ backgroundColor: INSET_DEEP_BG }}
      >
        {ALL_PRO_AGG_OPTIONS.map((option) => {
          const isActive = optimisticAgg === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectAgg(option.value)}
              className="px-3.5 py-1.5 text-xs rounded-[7px] font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: isActive ? HIGHLIGHT : "transparent",
                color: isActive ? SURFACE : TEXT,
                opacity: isActive ? 1 : 0.78,
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
