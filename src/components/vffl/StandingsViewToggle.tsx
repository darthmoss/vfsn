"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { StandingsPageView } from "@/app/vffl/standings/mockData";
import { triggerVfsnFilterLoading } from "./BroadcastLoader";

interface StandingsViewToggleProps {
  activeView: StandingsPageView;
}

const VIEW_OPTIONS: {
  id: StandingsPageView;
  label: string;
  description: string;
  loadingLabel: string;
}[] = [
  {
    id: "H2H",
    label: "H2H",
    description: "Head-to-Head Division Standings",
    loadingLabel: "Loading H2H Standings...",
  },
  {
    id: "DIV",
    label: "DIV",
    description: "Division All-Play Standings",
    loadingLabel: "Loading DIV Standings...",
  },
  {
    id: "VFFL",
    label: "VFFL",
    description: "VFFL Overall All-Play Standings",
    loadingLabel: "Loading VFFL Standings...",
  },
  {
    id: "PLAYOFFS",
    label: "Playoffs",
    description: "Road to the Title",
    loadingLabel: "Loading Playoff Bracket...",
  },
];

export default function StandingsViewToggle({
  activeView,
}: StandingsViewToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selectedView, setSelectedView] =
    useState<StandingsPageView>(activeView);
  const [syncedView, setSyncedView] = useState<StandingsPageView>(activeView);

  // Sync optimistic selection with the server-resolved view during render.
  if (syncedView !== activeView) {
    setSyncedView(activeView);
    setSelectedView(activeView);
  }

  const handleSelectView = (view: StandingsPageView) => {
    setSelectedView(view);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("view", view);
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    const meta = VIEW_OPTIONS.find((opt) => opt.id === view);
    triggerVfsnFilterLoading(
      nextStr,
      currentStr,
      meta?.loadingLabel ?? `Loading ${view} Standings...`
    );
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  return (
    <div
      role="tablist"
      aria-label="Standings View Mode"
      className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1 shrink-0 transition-colors duration-300"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.2)",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      {VIEW_OPTIONS.map((option) => {
        const isActive = selectedView === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            title={option.description}
            onClick={() => handleSelectView(option.id)}
            className="px-5 py-2 rounded-[8px] text-xs font-black uppercase tracking-[0.16em] transition-all duration-200 cursor-pointer"
            style={{
              backgroundColor: isActive
                ? "var(--nav-highlight, var(--vfsn-accent-1))"
                : "transparent",
              color: isActive
                ? "var(--nav-background, var(--vfsn-surface))"
                : "var(--nav-text, var(--vfsn-text))",
              opacity: isActive ? 1 : 0.8,
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
