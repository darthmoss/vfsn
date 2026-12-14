"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  CATEGORY_OPTIONS,
  MATCHUP_RECORD_META,
  type MatchupRecordCategory,
} from "@/types/matchup-records";
import { CONFIG_CARD_STYLE, HIGHLIGHT, INSET_BG, SURFACE, TEXT } from "./styles";

interface MatchupCategoryTabsProps {
  activeCategory: MatchupRecordCategory;
}

const CATEGORY_COUNTS: Record<MatchupRecordCategory, number> = {
  scoring: MATCHUP_RECORD_META.filter((m) => m.category === "scoring").length,
  margins: MATCHUP_RECORD_META.filter((m) => m.category === "margins").length,
};

export default function MatchupCategoryTabs({
  activeCategory,
}: MatchupCategoryTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync
  const [optimistic, setOptimistic] = useState(activeCategory);
  const [synced, setSynced] = useState(activeCategory);
  if (activeCategory !== synced) {
    setSynced(activeCategory);
    setOptimistic(activeCategory);
  }

  const handleSelect = (category: MatchupRecordCategory, label: string) => {
    setOptimistic(category);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("category", category);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <nav
      role="tablist"
      aria-label="Matchup Record Categories"
      className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-2 shadow-[0_4px_20px_rgba(0,0,0,0.25)] grid grid-cols-2 gap-2"
      style={CONFIG_CARD_STYLE}
    >
      {CATEGORY_OPTIONS.map((tab) => {
        const isActive = optimistic === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => handleSelect(tab.value, tab.label)}
            className="px-5 py-3 rounded-[9px] flex flex-row items-center justify-center gap-3 text-sm font-black uppercase tracking-[0.15em] transition-all duration-150 cursor-pointer"
            style={{
              backgroundColor: isActive ? HIGHLIGHT : INSET_BG,
              color: isActive ? SURFACE : TEXT,
              opacity: isActive ? 1 : 0.82,
            }}
          >
            <span>{tab.label}</span>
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
              {CATEGORY_COUNTS[tab.value]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
