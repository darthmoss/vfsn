"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  WEEKLY_PROPS_VIEW_OPTIONS,
  type ManagerOption,
  type WeeklyPropsFilters,
  type WeeklyPropsView,
} from "@/types/hof-weekly-props";

const SUBHEADER_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] px-5 py-3.5 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.28)";

export interface WeeklyPropsSubHeaderProps {
  filters: WeeklyPropsFilters;
  managers: ManagerOption[];
  selectedManagerId: number | null;
}

export default function WeeklyPropsSubHeader({
  filters,
  managers,
  selectedManagerId,
}: WeeklyPropsSubHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  // Render-time optimistic state sync (avoids setState inside useEffect)
  const [optimisticView, setOptimisticView] = useState<WeeklyPropsView>(
    filters.view
  );
  const [syncedView, setSyncedView] = useState<WeeklyPropsView>(filters.view);
  if (filters.view !== syncedView) {
    setSyncedView(filters.view);
    setOptimisticView(filters.view);
  }

  const [optimisticManagerId, setOptimisticManagerId] = useState<number | null>(
    selectedManagerId
  );
  const [syncedManagerId, setSyncedManagerId] = useState<number | null>(
    selectedManagerId
  );
  if (selectedManagerId !== syncedManagerId) {
    setSyncedManagerId(selectedManagerId);
    setOptimisticManagerId(selectedManagerId);
  }

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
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

  const handleSelectView = (nextView: WeeklyPropsView, label: string) => {
    if (nextView === optimisticView) return;
    setOptimisticView(nextView);

    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("scope", filters.scope);
    params.set("view", nextView);

    const nextStr = params.toString();
    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    startTransition(() => {
      router.push(`${pathname}?${nextStr}`, { scroll: false });
    });
  };

  const handleSelectManager = (manager: ManagerOption) => {
    setDropdownOpen(false);
    if (manager.managerId === optimisticManagerId) return;
    setOptimisticManagerId(manager.managerId);

    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("scope", filters.scope);
    params.set("view", "manager");
    params.set("managerId", String(manager.managerId));

    const nextStr = params.toString();
    triggerVfsnFilterLoading(
      nextStr,
      currentStr,
      `Loading ${manager.managerName}...`
    );
    startTransition(() => {
      router.push(`${pathname}?${nextStr}`, { scroll: false });
    });
  };

  const activeManager =
    managers.find((m) => m.managerId === optimisticManagerId) ??
    managers[0] ??
    null;

  return (
    <div
      className={`${SUBHEADER_CLASS} w-full flex flex-wrap items-center justify-between gap-6`}
      style={CARD_STYLE}
    >
      {/* Left: View Mode Segmented Toggle */}
      <div
        role="tablist"
        aria-label="Weekly Props View Mode"
        className="inline-flex flex-wrap items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1"
        style={{ backgroundColor: INSET_DEEP_BG }}
      >
        {WEEKLY_PROPS_VIEW_OPTIONS.map((option) => {
          const isActive = optimisticView === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectView(option.value, option.label)}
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

      {/* Right (Conditional): Manager Selector Dropdown */}
      {optimisticView === "manager" && managers.length > 0 && (
        <div
          ref={dropdownRef}
          className="relative flex flex-row items-center gap-3 min-w-[270px]"
        >
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-65 whitespace-nowrap">
            Manager
          </span>

          <div className="relative flex-1 min-w-[220px]">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              aria-label="Select Manager"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="w-full h-[40px] px-3.5 rounded-[10px] border flex flex-row items-center justify-between gap-3 text-xs font-black tracking-[0.04em] transition-colors cursor-pointer"
              style={{
                backgroundColor: INSET_DEEP_BG,
                color: HIGHLIGHT,
                borderColor: dropdownOpen ? HIGHLIGHT : "var(--vfsn-border)",
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="truncate">
                  {activeManager?.managerName ?? "Select Manager"}
                </span>
                {activeManager && (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.08em] shrink-0"
                    style={{
                      backgroundColor: HIGHLIGHT,
                      color: SURFACE,
                    }}
                  >
                    {activeManager.totalProps}
                  </span>
                )}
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
                aria-label="Select Manager"
                className="absolute top-full left-0 right-0 mt-1.5 z-40 max-h-80 overflow-y-auto rounded-[10px] border border-[var(--vfsn-border)] p-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.5)] flex flex-col gap-0.5"
                style={{ backgroundColor: SURFACE, color: TEXT }}
              >
                {managers.map((manager) => {
                  const isSelected = manager.managerId === activeManager?.managerId;
                  const isHovered = hoveredId === manager.managerId;
                  return (
                    <li
                      key={manager.managerId}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHoveredId(manager.managerId)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => handleSelectManager(manager)}
                      className="px-3 py-2 rounded-[7px] text-xs font-bold tracking-[0.03em] cursor-pointer transition-colors flex items-center justify-between gap-3"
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
                      <span className="truncate">{manager.managerName}</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums shrink-0"
                        style={{
                          backgroundColor: isSelected
                            ? "rgba(0, 0, 0, 0.22)"
                            : INSET_DEEP_BG,
                          color: isSelected ? SURFACE : HIGHLIGHT,
                        }}
                      >
                        {manager.totalProps}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
