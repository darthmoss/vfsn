"use client";

import {
  ANALYSIS_POSITIONS,
  type AnalysisPosition,
} from "@/lib/vffl/player-analysis-types";
import { ACCENT, CARD_CLASS, CARD_STYLE, INSET_BG, SURFACE, TEXT } from "./theme";
import { usePlayerAnalysisNav } from "./usePlayerAnalysisNav";

interface PositionToggleHeaderProps {
  activePos: AnalysisPosition;
  season: number;
}

export default function PositionToggleHeader({
  activePos,
  season,
}: PositionToggleHeaderProps) {
  const navigate = usePlayerAnalysisNav();

  const handleSelect = (pos: AnalysisPosition) => {
    if (pos === activePos) return;
    navigate((p) => {
      p.set("pos", pos);
      p.set("season", String(season));
      p.set("page", "1");
      p.delete("playerId");
      p.delete("q");
    }, `Loading ${pos} Rankings...`);
  };

  return (
    <header
      className={`${CARD_CLASS} w-full flex flex-row items-center justify-between gap-8`}
      style={CARD_STYLE}
    >
      <div className="flex flex-col gap-1 min-w-0">
        <span
          className="text-[11px] font-black uppercase tracking-[0.2em]"
          style={{ color: ACCENT }}
        >
          {season} Season
        </span>
        <h1 className="text-3xl font-black uppercase tracking-tight m-0">
          Player Analysis
        </h1>
      </div>

      <div
        role="tablist"
        aria-label="Select Position"
        className="flex flex-row items-center gap-1.5 p-1.5 rounded-[12px] border border-[var(--vfsn-border)]"
        style={{ backgroundColor: INSET_BG }}
      >
        {ANALYSIS_POSITIONS.map((pos) => {
          const isActive = pos === activePos;
          return (
            <button
              key={`pos-${pos}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelect(pos)}
              className="min-w-[72px] px-4 py-2.5 rounded-lg text-sm font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
              style={
                isActive
                  ? { backgroundColor: ACCENT, color: SURFACE }
                  : { color: TEXT }
              }
            >
              {pos}
            </button>
          );
        })}
      </div>
    </header>
  );
}
