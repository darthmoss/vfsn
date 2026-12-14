"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  MANAGERS_OPTIONS,
  SCOPE_OPTIONS,
  WINDOW_OPTIONS,
  type MatchupRecordManagers,
  type MatchupRecordScope,
  type MatchupRecordWindow,
} from "@/types/matchup-records";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
} from "./styles";

interface MatchupRecordsHeaderProps {
  scope: MatchupRecordScope;
  window: MatchupRecordWindow;
  managers: MatchupRecordManagers;
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  ariaLabel: string;
  options: { value: T; label: string }[];
  active: T;
  onSelect: (value: T, label: string) => void;
}

function SegmentedToggle<T extends string>({
  label,
  ariaLabel,
  options,
  active,
  onSelect,
}: SegmentedToggleProps<T>) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
        {label}
      </span>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
        style={{ backgroundColor: INSET_DEEP_BG }}
      >
        {options.map((option) => {
          const isActive = active === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(option.value, option.label)}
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
  );
}

export default function MatchupRecordsHeader({
  scope,
  window: recordWindow,
  managers,
}: MatchupRecordsHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync (no setState inside useEffect)
  const [optimisticScope, setOptimisticScope] = useState(scope);
  const [syncedScope, setSyncedScope] = useState(scope);
  if (scope !== syncedScope) {
    setSyncedScope(scope);
    setOptimisticScope(scope);
  }

  const [optimisticWindow, setOptimisticWindow] = useState(recordWindow);
  const [syncedWindow, setSyncedWindow] = useState(recordWindow);
  if (recordWindow !== syncedWindow) {
    setSyncedWindow(recordWindow);
    setOptimisticWindow(recordWindow);
  }

  const [optimisticManagers, setOptimisticManagers] = useState(managers);
  const [syncedManagers, setSyncedManagers] = useState(managers);
  if (managers !== syncedManagers) {
    setSyncedManagers(managers);
    setOptimisticManagers(managers);
  }

  const pushParam = (key: string, value: string, loadingLabel: string) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set(key, value);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  const scopeLabel =
    SCOPE_OPTIONS.find((o) => o.value === optimisticScope)?.label ?? "VFFL";
  const windowLabel =
    WINDOW_OPTIONS.find((o) => o.value === optimisticWindow)?.label ??
    "Regular Season";

  return (
    <header
      className={`${CONFIG_CARD_CLASS} w-full flex flex-row flex-wrap items-center justify-between gap-8`}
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
          Hall of Fame : Matchup Records
        </h1>
        <div className="flex flex-row items-center gap-2 text-xs font-bold opacity-80 pt-0.5">
          <span>{optimisticScope === "vffl" ? "All-League (VFFL)" : scopeLabel}</span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>{windowLabel}</span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>
            {optimisticManagers === "active" ? "Active Managers" : "All Managers"}
          </span>
        </div>
      </div>

      {/* Right: URL-synced filter toggles */}
      <div className="flex flex-row flex-wrap items-center gap-4 shrink-0">
        <SegmentedToggle
          label="Scope"
          ariaLabel="Record Scope"
          options={SCOPE_OPTIONS}
          active={optimisticScope}
          onSelect={(value, label) => {
            setOptimisticScope(value);
            pushParam("scope", value, `Filtering ${label}...`);
          }}
        />
        <SegmentedToggle
          label="Window"
          ariaLabel="Season Window"
          options={WINDOW_OPTIONS}
          active={optimisticWindow}
          onSelect={(value, label) => {
            setOptimisticWindow(value);
            pushParam("window", value, `Loading ${label}...`);
          }}
        />
        <SegmentedToggle
          label="Managers"
          ariaLabel="Manager Filter"
          options={MANAGERS_OPTIONS}
          active={optimisticManagers}
          onSelect={(value, label) => {
            setOptimisticManagers(value);
            pushParam("managers", value, `Loading ${label} Managers...`);
          }}
        />
      </div>
    </header>
  );
}
