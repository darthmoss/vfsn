"use client";

import { useMemo, useState } from "react";
import type { NflMatchupCardData } from "@/app/vffl/nfl-red-zone/mockData";
import MatchupFlipCard, {
  isMatchupOutcomeFlipped,
} from "./MatchupFlipCard";
import FantasyBackupModal from "./FantasyBackupModal";

export interface BoxScoresSectionProps {
  matchups: NflMatchupCardData[];
  seasonYear: number;
  week: number;
}

export default function BoxScoresSection({
  matchups,
  seasonYear,
  week,
}: BoxScoresSectionProps) {
  const [globalFlipped, setGlobalFlipped] = useState(false);
  const [cardOverrides, setCardOverrides] = useState<Record<string, boolean>>(
    {}
  );
  const [selectedBackupMatchup, setSelectedBackupMatchup] =
    useState<NflMatchupCardData | null>(null);

  const sortedMatchups = useMemo(() => {
    return [...matchups].sort((a, b) =>
      a.kickoffIso.localeCompare(b.kickoffIso)
    );
  }, [matchups]);

  const fantasyFlipCount = useMemo(
    () => sortedMatchups.filter(isMatchupOutcomeFlipped).length,
    [sortedMatchups]
  );

  const handleGlobalFlip = () => {
    setGlobalFlipped((prev) => !prev);
    setCardOverrides({});
  };

  const handleLocalFlip = (gameId: string) => {
    setCardOverrides((prev) => {
      const current = prev[gameId] ?? globalFlipped;
      return {
        ...prev,
        [gameId]: !current,
      };
    });
  };

  return (
    <>
      <section
        aria-label="NFL Box Scores"
        className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
        style={{
          backgroundColor: "var(--nav-background, var(--vfsn-surface))",
          color: "var(--nav-text, var(--vfsn-text))",
        }}
      >
        {/* Section Header with Global Flip Toggle */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-70">
              {seasonYear} Season • Week {week} • {sortedMatchups.length} Games
            </span>
            <h2
              className="text-xl font-black uppercase tracking-tight"
              style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
            >
              NFL Box Scores
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              title="Games where the fantasy winner differs from the real-world NFL winner"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold uppercase tracking-[0.12em] tabular-nums"
              style={{
                borderColor:
                  fantasyFlipCount > 0
                    ? "var(--nav-highlight, var(--vfsn-accent-1))"
                    : "var(--vfsn-border)",
                backgroundColor: "rgba(0, 0, 0, 0.25)",
                color:
                  fantasyFlipCount > 0
                    ? "var(--nav-highlight, var(--vfsn-accent-1))"
                    : "var(--nav-text, var(--vfsn-text))",
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    fantasyFlipCount > 0
                      ? "var(--nav-highlight, var(--vfsn-accent-1))"
                      : "var(--vfsn-text)",
                  opacity: fantasyFlipCount > 0 ? 1 : 0.4,
                }}
              />
              <span>
                {fantasyFlipCount} of {sortedMatchups.length} Fantasy Flips
              </span>
            </span>

            <button
              type="button"
              onClick={handleGlobalFlip}
              aria-pressed={globalFlipped}
              aria-label={
                globalFlipped
                  ? "Flip all box scores to Real Scores"
                  : "Flip all box scores to Fantasy Points"
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--vfsn-border)] text-xs font-extrabold uppercase tracking-[0.12em] hover:opacity-85 transition-opacity cursor-pointer"
              style={{
                backgroundColor: globalFlipped
                  ? "var(--nav-highlight, var(--vfsn-accent-1))"
                  : "rgba(0, 0, 0, 0.25)",
                color: globalFlipped
                  ? "var(--nav-background, var(--vfsn-surface))"
                  : "var(--nav-text, var(--vfsn-text))",
              }}
            >
              <svg
                className={`w-4 h-4 transition-transform duration-300 ${
                  globalFlipped ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>
                {globalFlipped ? "All: Fantasy Points" : "All: Real Scores"}
              </span>
            </button>
          </div>
        </header>

        {/* 2-Column CSS Grid of Individual Matchup Flip Cards */}
        {sortedMatchups.length === 0 ? (
          <div
            className="p-8 rounded-xl border border-[var(--vfsn-border)] text-center text-sm font-semibold opacity-70"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
          >
            No NFL matchups found for Season {seasonYear}, Week {week}.
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {sortedMatchups.map((matchup) => {
              const isFlipped = cardOverrides[matchup.gameId] ?? globalFlipped;
              return (
                <MatchupFlipCard
                  key={matchup.gameId}
                  matchup={matchup}
                  isFlipped={isFlipped}
                  onToggleFlip={() => handleLocalFlip(matchup.gameId)}
                  onOpenBackup={setSelectedBackupMatchup}
                />
              );
            })}
          </div>
        )}
      </section>

      <FantasyBackupModal
        matchup={selectedBackupMatchup}
        onClose={() => setSelectedBackupMatchup(null)}
      />
    </>
  );
}
