"use client";

import type {
  CareerRecordCardPayload,
  CareerRecordCategory,
} from "@/lib/vffl/career-records-types";
import {
  CATEGORY_META,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  SURFACE,
  TEXT,
} from "./styles";

interface CategoryTabsProps {
  activeCategory: CareerRecordCategory;
  recordsByCategory: Record<CareerRecordCategory, CareerRecordCardPayload[]>;
  onSelectCategory: (category: CareerRecordCategory) => void;
}

export default function CategoryTabs({
  activeCategory,
  recordsByCategory,
  onSelectCategory,
}: CategoryTabsProps) {
  return (
    <nav
      role="tablist"
      aria-label="Career Record Categories"
      className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-2 shadow-[0_4px_20px_rgba(0,0,0,0.25)] grid grid-cols-5 gap-2"
      style={CONFIG_CARD_STYLE}
    >
      {CATEGORY_META.map((cat) => {
        const isActive = activeCategory === cat.id;
        const count = recordsByCategory[cat.id]?.length ?? 0;

        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectCategory(cat.id)}
            className="px-4 py-3 rounded-[9px] flex flex-row items-center justify-center gap-2.5 text-sm font-black uppercase tracking-[0.12em] transition-all duration-150 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: isActive ? HIGHLIGHT : INSET_BG,
              color: isActive ? SURFACE : TEXT,
              opacity: isActive ? 1 : 0.82,
            }}
          >
            <span>{cat.label}</span>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums tracking-normal border"
              style={
                isActive
                  ? {
                      backgroundColor: "rgba(0, 0, 0, 0.22)",
                      borderColor: "transparent",
                      color: SURFACE,
                    }
                  : {
                      backgroundColor: "rgba(0, 0, 0, 0.28)",
                      borderColor: "var(--vfsn-border)",
                      color: HIGHLIGHT,
                    }
              }
            >
              {count}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
