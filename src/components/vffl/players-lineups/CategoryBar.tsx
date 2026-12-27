"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  CATEGORY_OPTIONS,
  TIMEFRAME_OPTIONS,
  type HofCategory,
  type HofTimeframe,
} from "@/types/hof-players-lineups";
import {
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
} from "./styles";

export interface CategoryBarProps {
  category: HofCategory;
  timeframe: HofTimeframe;
}

export default function CategoryBar({ category, timeframe }: CategoryBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync
  const [optimisticCategory, setOptimisticCategory] = useState(category);
  const [syncedCategory, setSyncedCategory] = useState(category);
  if (category !== syncedCategory) {
    setSyncedCategory(category);
    setOptimisticCategory(category);
  }

  const [optimisticTimeframe, setOptimisticTimeframe] = useState(timeframe);
  const [syncedTimeframe, setSyncedTimeframe] = useState(timeframe);
  if (timeframe !== syncedTimeframe) {
    setSyncedTimeframe(timeframe);
    setOptimisticTimeframe(timeframe);
  }

  const showTimeframe =
    optimisticCategory === "team-raw" || optimisticCategory === "player-raw";

  const updateParams = (
    updates: Record<string, string>,
    loadingLabel: string
  ) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    for (const [k, v] of Object.entries(updates)) {
      params.set(k, v);
    }
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    router.replace(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <nav
      aria-label="Hall of Fame Categories"
      className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-3.5"
      style={CONFIG_CARD_STYLE}
    >
      {/* Primary Category Row: 4 evenly spread buttons */}
      <div
        role="tablist"
        aria-label="Record Category"
        className="grid grid-cols-2 md:grid-cols-4 gap-3"
      >
        {CATEGORY_OPTIONS.map((option) => {
          const isActive = optimisticCategory === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setOptimisticCategory(option.value);
                updateParams(
                  {
                    category: option.value,
                    timeframe: optimisticTimeframe,
                  },
                  `Loading ${option.label}...`
                );
              }}
              className="w-full px-4 py-3 rounded-[9px] border text-xs font-black uppercase tracking-[0.14em] transition-all duration-150 cursor-pointer text-center"
              style={{
                backgroundColor: isActive ? HIGHLIGHT : INSET_BG,
                color: isActive ? SURFACE : TEXT,
                borderColor: isActive ? HIGHLIGHT : "var(--vfsn-border)",
                opacity: isActive ? 1 : 0.85,
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* Timeframe Sub-Toggle: Shown only for Team Raw Stats & Player Raw Stats */}
      {showTimeframe && (
        <div className="flex flex-row flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--vfsn-border)]">
          <span className="text-[11px] font-black uppercase tracking-[0.16em] opacity-65 pl-1">
            Stat Timeframe
          </span>
          <div
            role="tablist"
            aria-label="Raw Stat Timeframe"
            className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {TIMEFRAME_OPTIONS.map((option) => {
              const isActive = optimisticTimeframe === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setOptimisticTimeframe(option.value);
                    updateParams(
                      {
                        category: optimisticCategory,
                        timeframe: option.value,
                      },
                      `Loading ${option.label} Stats...`
                    );
                  }}
                  className="px-4 py-1.5 rounded-[7px] text-xs font-black uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap"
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
      )}
    </nav>
  );
}
