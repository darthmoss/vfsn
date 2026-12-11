"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import {
  RECORD_CATEGORY_TABS,
  type RecordCategoryTab,
} from "@/app/vffl/records/season/mockData";
import {
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  SURFACE,
  TEXT,
} from "@/app/vffl/records/season/recordSpecs";

interface RecordsCategoryTabsProps {
  activeTab: RecordCategoryTab;
}

export default function RecordsCategoryTabs({
  activeTab,
}: RecordsCategoryTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Render-time optimistic state sync
  const [optimisticTab, setOptimisticTab] =
    useState<RecordCategoryTab>(activeTab);
  const [syncedTab, setSyncedTab] = useState<RecordCategoryTab>(activeTab);
  if (activeTab !== syncedTab) {
    setSyncedTab(activeTab);
    setOptimisticTab(activeTab);
  }

  const handleTabSelect = (tabId: RecordCategoryTab, label: string) => {
    setOptimisticTab(tabId);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("tab", tabId);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, `Loading ${label}...`);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <nav
      role="tablist"
      aria-label="Season Record Categories"
      className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-2 shadow-[0_4px_20px_rgba(0,0,0,0.25)] grid grid-cols-3 gap-2"
      style={CONFIG_CARD_STYLE}
    >
      {RECORD_CATEGORY_TABS.map((tab) => {
        const isActive = optimisticTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => handleTabSelect(tab.id, tab.label)}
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
              {tab.count}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
