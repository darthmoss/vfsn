"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import type {
  CareerRecordAggregation,
  CareerRecordCategory,
  CareerRecordScope,
  CareerRecordWindow,
} from "@/lib/vffl/career-records-types";
import {
  AGGREGATION_OPTIONS,
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_DEEP_BG,
  MANAGER_STATUS_OPTIONS,
  SCOPE_OPTIONS,
  SURFACE,
  TEXT,
  WINDOW_OPTIONS,
  type ManagerStatusFilter,
} from "./styles";

interface CareerHeaderProps {
  scope: CareerRecordScope;
  window: CareerRecordWindow;
  aggregation: CareerRecordAggregation;
  activeCategory: CareerRecordCategory;
  managerStatus: ManagerStatusFilter;
  onChangeManagerStatus: (status: ManagerStatusFilter) => void;
}

export default function CareerHeader({
  scope,
  window: windowFilter,
  aggregation,
  activeCategory,
  managerStatus,
  onChangeManagerStatus,
}: CareerHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Render-time optimistic state sync (never setState inside useEffect)
  const [optimisticScope, setOptimisticScope] =
    useState<CareerRecordScope>(scope);
  const [syncedScope, setSyncedScope] = useState<CareerRecordScope>(scope);
  if (scope !== syncedScope) {
    setSyncedScope(scope);
    setOptimisticScope(scope);
  }

  const [optimisticWindow, setOptimisticWindow] =
    useState<CareerRecordWindow>(windowFilter);
  const [syncedWindow, setSyncedWindow] =
    useState<CareerRecordWindow>(windowFilter);
  if (windowFilter !== syncedWindow) {
    setSyncedWindow(windowFilter);
    setOptimisticWindow(windowFilter);
  }

  const [optimisticAgg, setOptimisticAgg] =
    useState<CareerRecordAggregation>(aggregation);
  const [syncedAgg, setSyncedAgg] =
    useState<CareerRecordAggregation>(aggregation);
  if (aggregation !== syncedAgg) {
    setSyncedAgg(aggregation);
    setOptimisticAgg(aggregation);
  }

  const isWindowDisabled =
    activeCategory === "playoffs" || activeCategory === "hardware";
  const isAggregationDisabled = activeCategory === "playoffs";

  const activeScopeLabel =
    SCOPE_OPTIONS.find((s) => s.id === optimisticScope)?.label ?? "VFFL";
  const activeWindowLabel = isWindowDisabled
    ? "Full Season (Fixed)"
    : WINDOW_OPTIONS.find((w) => w.id === optimisticWindow)?.label ??
      "Regular Season";
  const activeAggLabel = isAggregationDisabled
    ? "Card-Level Mode"
    : AGGREGATION_OPTIONS.find((a) => a.id === optimisticAgg)?.label ?? "Total";

  const pushFilterUpdate = (
    key: "scope" | "window" | "aggregation",
    value: string,
    loadingLabel: string
  ) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set(key, value);
    // Preserve active client-side category in URL so refresh keeps the tab
    params.set("category", activeCategory);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, loadingLabel);
    startTransition(() => {
      router.replace(`${pathname}?${nextStr}`, { scroll: false });
    });
  };

  return (
    <header
      className={`${CONFIG_CARD_CLASS} w-full flex flex-row items-center justify-between gap-8`}
      style={CONFIG_CARD_STYLE}
    >
      {/* Left: Eyebrow, Title, Active Filter Summary */}
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex flex-row items-center gap-2.5">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
            VFFL Record Book
          </span>
          {isPending && (
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border-2 border-t-transparent animate-spin"
                style={{
                  borderColor: HIGHLIGHT,
                  borderTopColor: "transparent",
                }}
              />
              Updating
            </span>
          )}
        </div>

        <h1
          className="text-3xl font-black uppercase tracking-tight leading-none"
          style={{ color: HIGHLIGHT }}
        >
          Hall of Fame : Career Records
        </h1>

        <div className="flex flex-row items-center gap-2 text-xs font-bold opacity-80 pt-0.5">
          <span>
            {optimisticScope === "vffl"
              ? "All-League (VFFL)"
              : activeScopeLabel}
          </span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>{activeWindowLabel}</span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span>{activeAggLabel}</span>
          {managerStatus !== "all" && (
            <>
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: HIGHLIGHT }}
              />
              <span>Active Managers</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Filter Toggles */}
      <div className="flex flex-row flex-wrap items-center justify-end gap-4 shrink-0">
        {/* 1. Scope */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Scope
          </span>
          <div
            role="group"
            aria-label="Career Record Scope"
            className="flex flex-row items-center gap-1 p-1 rounded-[10px] border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {SCOPE_OPTIONS.map((opt) => {
              const isActive = optimisticScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setOptimisticScope(opt.id);
                    pushFilterUpdate("scope", opt.id, `Filtering ${opt.label}...`);
                  }}
                  className="px-3.5 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.1em] transition-all duration-150 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: isActive ? HIGHLIGHT : "transparent",
                    color: isActive ? SURFACE : TEXT,
                    opacity: isActive ? 1 : 0.78,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Window */}
        <div
          className={`flex flex-col gap-1 transition-opacity duration-150 ${
            isWindowDisabled ? "opacity-45" : "opacity-100"
          }`}
          title={
            isWindowDisabled
              ? "Playoffs and Hardware are fixed across the full season"
              : undefined
          }
        >
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Window
          </span>
          <div
            role="group"
            aria-label="Career Record Window"
            className="flex flex-row items-center gap-1 p-1 rounded-[10px] border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {WINDOW_OPTIONS.map((opt) => {
              const isActive = !isWindowDisabled && optimisticWindow === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isWindowDisabled}
                  aria-pressed={isActive}
                  title={
                    isWindowDisabled
                      ? "Playoffs and Hardware are fixed across the full season"
                      : undefined
                  }
                  onClick={() => {
                    if (isWindowDisabled) return;
                    setOptimisticWindow(opt.id);
                    pushFilterUpdate("window", opt.id, `Loading ${opt.label}...`);
                  }}
                  className={`px-3.5 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap ${
                    isWindowDisabled ? "cursor-not-allowed" : "cursor-pointer"
                  }`}
                  style={{
                    backgroundColor: isActive ? HIGHLIGHT : "transparent",
                    color: isActive ? SURFACE : TEXT,
                    opacity: isActive ? 1 : 0.78,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Aggregation */}
        <div
          className={`flex flex-col gap-1 transition-opacity duration-150 ${
            isAggregationDisabled ? "opacity-45" : "opacity-100"
          }`}
          title={
            isAggregationDisabled
              ? "Playoffs defer to the card-level Total | Per Game toggle"
              : undefined
          }
        >
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Aggregation
          </span>
          <div
            role="group"
            aria-label="Career Record Aggregation"
            className="flex flex-row items-center gap-1 p-1 rounded-[10px] border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {AGGREGATION_OPTIONS.map((opt) => {
              const isActive =
                !isAggregationDisabled && optimisticAgg === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAggregationDisabled}
                  aria-pressed={isActive}
                  title={
                    isAggregationDisabled
                      ? "Playoffs defer to the card-level Total | Per Game toggle"
                      : undefined
                  }
                  onClick={() => {
                    if (isAggregationDisabled) return;
                    setOptimisticAgg(opt.id);
                    pushFilterUpdate(
                      "aggregation",
                      opt.id,
                      `Switching to ${opt.label}...`
                    );
                  }}
                  className={`px-3.5 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap ${
                    isAggregationDisabled
                      ? "cursor-not-allowed"
                      : "cursor-pointer"
                  }`}
                  style={{
                    backgroundColor: isActive ? HIGHLIGHT : "transparent",
                    color: isActive ? SURFACE : TEXT,
                    opacity: isActive ? 1 : 0.78,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Managers (All | Active | Inactive) */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55 pl-1">
            Managers
          </span>
          <div
            role="group"
            aria-label="Manager Status Filter"
            className="flex flex-row items-center gap-1 p-1 rounded-[10px] border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {MANAGER_STATUS_OPTIONS.map((opt) => {
              const isActive = managerStatus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChangeManagerStatus(opt.id)}
                  className="px-3.5 py-2 rounded-[7px] text-xs font-black uppercase tracking-[0.1em] transition-all duration-150 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: isActive ? HIGHLIGHT : "transparent",
                    color: isActive ? SURFACE : TEXT,
                    opacity: isActive ? 1 : 0.78,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
