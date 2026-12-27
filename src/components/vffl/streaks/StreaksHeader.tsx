"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  STREAK_LEAGUE_OPTIONS,
  STREAK_WINDOW_OPTIONS,
  type StreakFilters,
  type StreakManagerOption,
} from "@/types/hof-streaks";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
} from "./styles";

const WINDOW_DISABLED_TOOLTIP =
  "Season-level streaks span entire seasons and ignore the Regular/Full Season toggle";

export interface StreaksHeaderProps {
  filters: StreakFilters;
  managers: StreakManagerOption[];
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  ariaLabel: string;
  options: { value: T; label: string }[];
  active: T;
  disabled?: boolean;
  disabledTitle?: string;
  onSelect: (value: T, label: string) => void;
}

function SegmentedToggle<T extends string>({
  label,
  ariaLabel,
  options,
  active,
  disabled = false,
  disabledTitle,
  onSelect,
}: SegmentedToggleProps<T>) {
  return (
    <div
      className={`flex flex-col gap-1 transition-opacity duration-150 ${
        disabled ? "opacity-40" : ""
      }`}
      title={disabled ? disabledTitle : undefined}
    >
      <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-60 pl-1">
        {label}
      </span>
      <div
        role="tablist"
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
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
              disabled={disabled}
              title={disabled ? disabledTitle : undefined}
              onClick={() => {
                if (!disabled) onSelect(option.value, option.label);
              }}
              className={`px-3.5 py-1.5 text-xs rounded-[7px] font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap ${
                disabled ? "cursor-not-allowed" : "cursor-pointer"
              }`}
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

interface ListboxOption {
  value: string;
  label: string;
}

interface ManagerListboxProps {
  options: ListboxOption[];
  active: string;
  onSelect: (value: string, label: string) => void;
}

function ManagerListbox({ options, active, onSelect }: ManagerListboxProps) {
  const [open, setOpen] = useState(false);
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedOption = options.find((o) => o.value === active) ?? options[0];

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col gap-1 min-w-[220px] flex-1 max-w-[320px]"
    >
      <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-60 pl-1">
        Manager
      </span>

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Manager Filter"
        onClick={() => setOpen((prev) => !prev)}
        className="h-[38px] px-3.5 rounded-[10px] border border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-3 text-xs font-black tracking-[0.06em] transition-colors cursor-pointer"
        style={{
          backgroundColor: INSET_DEEP_BG,
          color: active !== "all" ? HIGHLIGHT : TEXT,
          borderColor: open ? HIGHLIGHT : "var(--vfsn-border)",
        }}
      >
        <span className="truncate">{selectedOption?.label ?? "All"}</span>
        <svg
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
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

      {open && (
        <ul
          role="listbox"
          aria-label="Manager Filter"
          className="absolute top-full left-0 right-0 mt-1.5 z-40 max-h-72 overflow-y-auto rounded-[10px] border border-[var(--vfsn-border)] p-1 shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
          style={{ backgroundColor: SURFACE, color: TEXT }}
        >
          {options.map((option) => {
            const isSelected = option.value === active;
            const isHovered = hoveredValue === option.value;
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHoveredValue(option.value)}
                onMouseLeave={() => setHoveredValue(null)}
                onClick={() => {
                  setOpen(false);
                  onSelect(option.value, option.label);
                }}
                className="px-3 py-2 rounded-[7px] text-xs font-bold tracking-[0.04em] cursor-pointer transition-colors truncate"
                style={{
                  backgroundColor: isSelected
                    ? HIGHLIGHT
                    : isHovered
                      ? INSET_BG
                      : "transparent",
                  color: isSelected ? SURFACE : isHovered ? HIGHLIGHT : TEXT,
                }}
              >
                {option.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function StreaksHeader({
  filters,
  managers,
}: StreaksHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync (avoids setState inside useEffect)
  const [optimistic, setOptimistic] = useState(filters);
  const [synced, setSynced] = useState(filters);
  if (
    filters.league !== synced.league ||
    filters.manager !== synced.manager ||
    filters.window !== synced.window ||
    filters.category !== synced.category
  ) {
    setSynced(filters);
    setOptimistic(filters);
  }

  const isSeasonStreaks = optimistic.category === "season-streaks";
  const isDroughts = optimistic.category === "droughts";

  const replaceParam = (key: string, value: string, loadingLabel: string) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set(key, value);
    if (!params.has("category") && optimistic.category) {
      params.set("category", optimistic.category);
    }
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    router.replace(`${pathname}?${nextStr}`, { scroll: false });
  };

  const managerOptions: ListboxOption[] = [
    { value: "all", label: "All" },
    ...managers.map((m) => ({
      value: String(m.id),
      label: m.name,
    })),
  ];

  const leagueLabel =
    STREAK_LEAGUE_OPTIONS.find((o) => o.value === optimistic.league)?.label ??
    "VFFL";
  const windowLabel =
    STREAK_WINDOW_OPTIONS.find((o) => o.value === optimistic.window)?.label ??
    "Regular Season";
  const selectedManagerName =
    optimistic.manager === "all"
      ? null
      : managers.find((m) => String(m.id) === optimistic.manager)?.name ?? null;

  return (
    <header
      className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-6`}
      style={CONFIG_CARD_STYLE}
    >
      {/* Top Row: Eyebrow, Title, Subtitle & Scope Summary */}
      <div className="flex flex-row flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
            VFFL Record Book
          </span>
          <h1
            className="text-3xl font-black uppercase tracking-tight leading-none"
            style={{ color: HIGHLIGHT }}
          >
            Hall of Fame: Streaks
          </h1>
          <p className="text-xs font-semibold opacity-75 pt-0.5">
            Longest heaters, toughest droughts, and multi-season dynasties across VFFL history.
          </p>
        </div>

        <div className="flex flex-row flex-wrap items-center gap-2 text-xs font-bold opacity-85 shrink-0">
          <span>
            {optimistic.league === "vffl" ? "All-League (VFFL)" : leagueLabel}
          </span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>{isSeasonStreaks ? "Season-Level" : windowLabel}</span>
          {selectedManagerName && (
            <>
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: HIGHLIGHT }}
              />
              <span style={{ color: HIGHLIGHT }}>{selectedManagerName}</span>
            </>
          )}
        </div>
      </div>

      {/* Filter Bar Row */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-row flex-wrap items-end gap-4 w-full">
          <SegmentedToggle
            label="League"
            ariaLabel="League Filter"
            options={STREAK_LEAGUE_OPTIONS}
            active={optimistic.league}
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, league: value }));
              replaceParam("league", value, `Filtering ${label}...`);
            }}
          />

          <ManagerListbox
            options={managerOptions}
            active={optimistic.manager}
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, manager: value }));
              replaceParam(
                "manager",
                value,
                value === "all" ? "Loading All Managers..." : `Loading ${label}...`
              );
            }}
          />

          <SegmentedToggle
            label="Window"
            ariaLabel="Season Window Filter"
            options={STREAK_WINDOW_OPTIONS}
            active={optimistic.window}
            disabled={isSeasonStreaks}
            disabledTitle={WINDOW_DISABLED_TOOLTIP}
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, window: value }));
              replaceParam("window", value, `Loading ${label}...`);
            }}
          />
        </div>

        {isSeasonStreaks && (
          <div className="flex justify-start">
            <span
              className="px-3 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-[11px] font-bold opacity-75"
              style={{ backgroundColor: INSET_BG }}
            >
              Season-level streaks ignore the Regular Season / Full Season window toggle.
            </span>
          </div>
        )}

        {isDroughts && (
          <div className="flex justify-start">
            <span
              className="px-3 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-[11px] font-bold opacity-75"
              style={{ backgroundColor: INSET_BG }}
            >
              Window applies to weekly droughts. Playoff &amp; Championship Droughts are season-level records.
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
