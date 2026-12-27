"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  STREAK_CATEGORY_OPTIONS,
  type StreakCategory,
} from "@/types/hof-streaks";
import {
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  SURFACE,
  TEXT,
} from "./styles";

export interface CategoryBarProps {
  category: StreakCategory;
}

export default function CategoryBar({ category }: CategoryBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync (avoids setState inside useEffect)
  const [optimisticCategory, setOptimisticCategory] = useState(category);
  const [syncedCategory, setSyncedCategory] = useState(category);
  if (category !== syncedCategory) {
    setSyncedCategory(category);
    setOptimisticCategory(category);
  }

  const selectCategory = (nextCategory: StreakCategory, label: string) => {
    setOptimisticCategory(nextCategory);

    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("category", nextCategory);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    router.replace(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <nav
      aria-label="Hall of Fame Streak Categories"
      className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.25)]"
      style={CONFIG_CARD_STYLE}
    >
      <div
        role="tablist"
        aria-label="Streak Category"
        className="grid grid-cols-3 gap-3"
      >
        {STREAK_CATEGORY_OPTIONS.map((option) => {
          const isActive = optimisticCategory === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectCategory(option.value, option.label)}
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
    </nav>
  );
}
