"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  WEEKLY_PROPS_SCOPE_OPTIONS,
  scopeToLabel,
  type WeeklyPropsFilters,
  type WeeklyPropsScope,
} from "@/types/hof-weekly-props";

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.28)";

export interface WeeklyPropsHeaderProps {
  filters: WeeklyPropsFilters;
  scopeLabel: string;
}

export default function WeeklyPropsHeader({
  filters,
  scopeLabel,
}: WeeklyPropsHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  // Render-time optimistic state sync (avoids setState inside useEffect)
  const [optimisticScope, setOptimisticScope] = useState<WeeklyPropsScope>(
    filters.scope
  );
  const [syncedScope, setSyncedScope] = useState<WeeklyPropsScope>(
    filters.scope
  );
  if (filters.scope !== syncedScope) {
    setSyncedScope(filters.scope);
    setOptimisticScope(filters.scope);
  }

  const activeScopeLabel =
    optimisticScope === filters.scope
      ? scopeLabel
      : scopeToLabel(optimisticScope);

  const handleSelectScope = (nextScope: WeeklyPropsScope, label: string) => {
    if (nextScope === optimisticScope) return;
    setOptimisticScope(nextScope);

    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("scope", nextScope);
    if (!params.has("view") && filters.view) {
      params.set("view", filters.view);
    }
    // Clear managerId on scope change so the new scope defaults to its top manager
    params.delete("managerId");

    const nextStr = params.toString();
    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    startTransition(() => {
      router.push(`${pathname}?${nextStr}`, { scroll: false });
    });
  };

  return (
    <header
      className={`${CARD_CLASS} w-full flex flex-row flex-wrap items-center justify-between gap-6`}
      style={CARD_STYLE}
    >
      <div className="flex flex-col gap-1.5 min-w-0">
        <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
          VFFL HALL OF FAME
        </span>
        <h1
          className="text-3xl font-black uppercase tracking-tight leading-none"
          style={{ color: HIGHLIGHT }}
        >
          Weekly Props Hall of Fame
        </h1>
        <p className="text-xs font-semibold opacity-75 pt-0.5 flex flex-row flex-wrap items-center gap-2">
          <span>All-time weekly superlatives, manager trophy cases, and positional GOATs</span>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: HIGHLIGHT }}
          />
          <span className="font-extrabold opacity-100" style={{ color: HIGHLIGHT }}>
            {activeScopeLabel}
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-1.5 shrink-0">
        <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-60 pl-1">
          Scope
        </span>
        <div
          role="tablist"
          aria-label="Weekly Props Scope"
          className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
          style={{ backgroundColor: INSET_DEEP_BG }}
        >
          {WEEKLY_PROPS_SCOPE_OPTIONS.map((option) => {
            const isActive = optimisticScope === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectScope(option.value, option.label)}
                className="px-4 py-2 text-xs rounded-[7px] font-black uppercase tracking-[0.1em] transition-all duration-150 whitespace-nowrap cursor-pointer"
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
    </header>
  );
}
