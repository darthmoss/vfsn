"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  RECORD_SCOPES,
  SEASON_TYPES,
  type RecordScope,
  type SeasonTypeParam,
} from "@/app/vffl/records/season/mockData";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
} from "@/app/vffl/records/season/recordSpecs";

interface SeasonRecordsHeaderProps {
  scope: RecordScope;
  seasonType: SeasonTypeParam;
}

export default function SeasonRecordsHeader({
  scope,
  seasonType,
}: SeasonRecordsHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync (no useEffect setState)
  const [optimisticScope, setOptimisticScope] = useState<RecordScope>(scope);
  const [syncedScope, setSyncedScope] = useState<RecordScope>(scope);
  if (scope !== syncedScope) {
    setSyncedScope(scope);
    setOptimisticScope(scope);
  }

  const [optimisticSeasonType, setOptimisticSeasonType] =
    useState<SeasonTypeParam>(seasonType);
  const [syncedSeasonType, setSyncedSeasonType] =
    useState<SeasonTypeParam>(seasonType);
  if (seasonType !== syncedSeasonType) {
    setSyncedSeasonType(seasonType);
    setOptimisticSeasonType(seasonType);
  }

  const activeScopeMeta =
    RECORD_SCOPES.find((s) => s.id === optimisticScope) ?? RECORD_SCOPES[0];
  const activeSeasonTypeMeta =
    SEASON_TYPES.find((t) => t.id === optimisticSeasonType) ?? SEASON_TYPES[0];

  const handleScopeSelect = (nextScope: RecordScope, label: string) => {
    setOptimisticScope(nextScope);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("scope", nextScope);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, `Filtering ${label}...`);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  const handleSeasonTypeSelect = (
    nextSeasonType: SeasonTypeParam,
    label: string
  ) => {
    setOptimisticSeasonType(nextSeasonType);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("seasonType", nextSeasonType);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <header
      className={`${CONFIG_CARD_CLASS} w-full flex flex-row items-center justify-between gap-8`}
      style={CONFIG_CARD_STYLE}
    >
      {/* Left: Eyebrow + Title + Active Filter Summary */}
      <div className="flex flex-col gap-1.5 min-w-0">
        <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
          VFFL Record Book
        </span>
        <h1
          className="text-3xl font-black uppercase tracking-tight leading-none"
          style={{ color: HIGHLIGHT }}
        >
          Hall of Fame : Season Records
        </h1>
        <div className="flex flex-row items-center gap-2 text-xs font-bold opacity-80 pt-0.5">
          <span>
            {activeScopeMeta.id === "vffl"
              ? "All-League (VFFL)"
              : activeScopeMeta.label}
          </span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>
            {activeSeasonTypeMeta.label} ({activeSeasonTypeMeta.weeksLabel})
          </span>
        </div>
      </div>

      {/* Right: Scope & Season Type URL Controls */}
      <div className="flex flex-row items-center gap-4 shrink-0">
        {/* 1. Scope Segmented Pill Toggle */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Scope
          </span>
          <div
            role="tablist"
            aria-label="Record Scope"
            className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {RECORD_SCOPES.map((option) => {
              const isActive = optimisticScope === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleScopeSelect(option.id, option.label)}
                  className="px-4 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap"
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

        {/* 2. Season Type Segmented Pill Toggle */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Window
          </span>
          <div
            role="tablist"
            aria-label="Season Type"
            className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {SEASON_TYPES.map((option) => {
              const isActive = optimisticSeasonType === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  title={option.weeksLabel}
                  onClick={() =>
                    handleSeasonTypeSelect(option.id, option.label)
                  }
                  className="px-4 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap"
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
      </div>
    </header>
  );
}
