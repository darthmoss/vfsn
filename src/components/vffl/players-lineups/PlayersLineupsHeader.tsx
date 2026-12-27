"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  LEAGUE_OPTIONS,
  POSITION_OPTIONS,
  SCOPE_OPTIONS,
  WINDOW_OPTIONS,
  type HofFilterOptions,
  type HofPlayersLineupsFilters,
} from "@/types/hof-players-lineups";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
} from "./styles";

const DISABLED_TOOLTIP = "Applies to player & roster records only";

export interface PlayersLineupsHeaderProps {
  filters: HofPlayersLineupsFilters;
  filterOptions: HofFilterOptions;
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  ariaLabel: string;
  options: { value: T; label: string }[];
  active: T;
  disabled?: boolean;
  disabledTitle?: string;
  compact?: boolean;
  onSelect: (value: T, label: string) => void;
}

function SegmentedToggle<T extends string>({
  label,
  ariaLabel,
  options,
  active,
  disabled = false,
  disabledTitle,
  compact = false,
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
              className={`${
                compact ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-1.5 text-xs"
              } rounded-[7px] font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap ${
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

interface FilterListboxProps {
  label: string;
  ariaLabel: string;
  options: ListboxOption[];
  active: string;
  disabled?: boolean;
  disabledTitle?: string;
  minWidthClass?: string;
  onSelect: (value: string, label: string) => void;
}

function FilterListbox({
  label,
  ariaLabel,
  options,
  active,
  disabled = false,
  disabledTitle,
  minWidthClass = "min-w-[180px]",
  onSelect,
}: FilterListboxProps) {
  const [open, setOpen] = useState(false);
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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

  // Close dropdown automatically if it becomes disabled
  if (disabled && open) {
    setOpen(false);
  }

  const selectedOption = options.find((o) => o.value === active) ?? options[0];

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col gap-1 transition-opacity duration-150 ${minWidthClass} ${
        disabled ? "opacity-40" : ""
      }`}
      title={disabled ? disabledTitle : undefined}
    >
      <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-60 pl-1">
        {label}
      </span>

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        title={disabled ? disabledTitle : undefined}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`h-[38px] px-3.5 rounded-[10px] border border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-3 text-xs font-black tracking-[0.06em] transition-colors ${
          disabled ? "cursor-not-allowed" : "cursor-pointer"
        }`}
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

      {open && !disabled && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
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

export default function PlayersLineupsHeader({
  filters,
  filterOptions,
}: PlayersLineupsHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync (no setState inside useEffect)
  const [optimistic, setOptimistic] = useState(filters);
  const [synced, setSynced] = useState(filters);
  if (
    filters.league !== synced.league ||
    filters.manager !== synced.manager ||
    filters.nfl !== synced.nfl ||
    filters.position !== synced.position ||
    filters.scope !== synced.scope ||
    filters.window !== synced.window ||
    filters.category !== synced.category ||
    filters.timeframe !== synced.timeframe
  ) {
    setSynced(filters);
    setOptimistic(filters);
  }

  const isLineupManagement = optimistic.category === "lineup-management";

  const replaceParam = (key: string, value: string, loadingLabel: string) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set(key, value);
    // Preserve category and timeframe explicitly if already present in filters
    if (!params.has("category") && optimistic.category) {
      params.set("category", optimistic.category);
    }
    if (!params.has("timeframe") && optimistic.timeframe) {
      params.set("timeframe", optimistic.timeframe);
    }
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    router.replace(`${pathname}?${nextStr}`, { scroll: false });
  };

  const managerOptions: ListboxOption[] = [
    { value: "all", label: "All Managers" },
    ...filterOptions.managers.map((m) => ({
      value: String(m.id),
      label: m.name,
    })),
  ];

  const nflOptions: ListboxOption[] = [
    { value: "all", label: "All NFL Teams" },
    ...filterOptions.nflTeams.map((t) => ({
      value: t.abbrev,
      label: t.label,
    })),
  ];

  const positionOptions: ListboxOption[] = POSITION_OPTIONS.map((p) => ({
    value: p.value,
    label: p.value === "all" ? "All Positions" : p.label,
  }));

  const leagueLabel =
    LEAGUE_OPTIONS.find((o) => o.value === optimistic.league)?.label ?? "VFFL";
  const windowLabel =
    WINDOW_OPTIONS.find((o) => o.value === optimistic.window)?.label ?? "All Games";
  const scopeLabel =
    SCOPE_OPTIONS.find((o) => o.value === optimistic.scope)?.label ?? "Starter Only";

  return (
    <header
      className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-6`}
      style={CONFIG_CARD_STYLE}
    >
      {/* Top Row: Eyebrow, Title & Subtitle */}
      <div className="flex flex-row flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
            VFFL Record Book
          </span>
          <h1
            className="text-3xl font-black uppercase tracking-tight leading-none"
            style={{ color: HIGHLIGHT }}
          >
            Hall of Fame: Players &amp; Lineups
          </h1>
          <p className="text-xs font-semibold opacity-75 pt-0.5">
            All-time individual explosions, roster efficiency benchmarks, and raw stat leaders across VFFL history.
          </p>
        </div>

        {/* Active Scope Summary Pills */}
        <div className="flex flex-row flex-wrap items-center gap-2 text-xs font-bold opacity-85 shrink-0">
          <span>{optimistic.league === "vffl" ? "All-League (VFFL)" : leagueLabel}</span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>{windowLabel}</span>
          {!isLineupManagement && (
            <>
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: HIGHLIGHT }}
              />
              <span>{scopeLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* Single-Row Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-row flex-wrap xl:flex-nowrap items-end gap-3 w-full">
          <SegmentedToggle
            label="League"
            ariaLabel="League Filter"
            options={LEAGUE_OPTIONS}
            active={optimistic.league}
            compact
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, league: value }));
              replaceParam("league", value, `Filtering ${label}...`);
            }}
          />

          <FilterListbox
            label="Manager"
            ariaLabel="Manager Filter"
            options={managerOptions}
            active={optimistic.manager}
            minWidthClass="min-w-[155px] flex-1"
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, manager: value }));
              replaceParam("manager", value, `Loading ${label}...`);
            }}
          />

          <FilterListbox
            label="NFL"
            ariaLabel="NFL Team Filter"
            options={nflOptions}
            active={optimistic.nfl}
            disabled={isLineupManagement}
            disabledTitle={DISABLED_TOOLTIP}
            minWidthClass="min-w-[165px] flex-1"
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, nfl: value }));
              replaceParam("nfl", value, `Filtering ${label}...`);
            }}
          />

          <FilterListbox
            label="Position"
            ariaLabel="Position Filter"
            options={positionOptions}
            active={optimistic.position}
            disabled={isLineupManagement}
            disabledTitle={DISABLED_TOOLTIP}
            minWidthClass="min-w-[130px]"
            onSelect={(value, label) => {
              setOptimistic((prev) => ({
                ...prev,
                position: value as HofPlayersLineupsFilters["position"],
              }));
              replaceParam("position", value, `Filtering ${label}...`);
            }}
          />

          <SegmentedToggle
            label="Scope"
            ariaLabel="Roster Scope Filter"
            options={SCOPE_OPTIONS}
            active={optimistic.scope}
            disabled={isLineupManagement}
            disabledTitle={DISABLED_TOOLTIP}
            compact
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, scope: value }));
              replaceParam("scope", value, `Loading ${label}...`);
            }}
          />

          <SegmentedToggle
            label="Window"
            ariaLabel="Season Window Filter"
            options={WINDOW_OPTIONS}
            active={optimistic.window}
            compact
            onSelect={(value, label) => {
              setOptimistic((prev) => ({ ...prev, window: value }));
              replaceParam("window", value, `Loading ${label}...`);
            }}
          />
        </div>

        {isLineupManagement && (
          <div className="flex justify-end">
            <span
              className="px-3 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-[11px] font-bold opacity-75"
              style={{ backgroundColor: INSET_BG }}
            >
              NFL, Position &amp; Scope filters apply to player &amp; roster records only.
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
