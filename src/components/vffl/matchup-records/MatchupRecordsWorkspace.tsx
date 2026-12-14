"use client";

import { useCallback, useState } from "react";
import type {
  MatchupRecordCardData,
  MatchupRecordCategory,
  MatchupRecordKey,
  MatchupRecordScope,
  MatchupRecordWindow,
} from "@/types/matchup-records";
import MatchupRecordCard from "./MatchupRecordCard";
import WeekGamesModal from "./WeekGamesModal";

interface MatchupRecordsWorkspaceProps {
  cards: MatchupRecordCardData[];
  category: MatchupRecordCategory;
  scope: MatchupRecordScope;
  window: MatchupRecordWindow;
}

interface WeekTarget {
  season: number;
  week: number;
  recordKey: MatchupRecordKey;
  recordTitle: string;
}

export default function MatchupRecordsWorkspace({
  cards,
  category,
  scope,
  window: recordWindow,
}: MatchupRecordsWorkspaceProps) {
  const [weekTarget, setWeekTarget] = useState<WeekTarget | null>(null);

  const handleClose = useCallback(() => setWeekTarget(null), []);

  const visibleCards = cards.filter((card) => card.category === category);

  return (
    <>
      <section
        aria-label="Matchup Record Leaderboards"
        className="w-full grid grid-cols-1 xl:grid-cols-2 gap-6 items-start"
      >
        {visibleCards.length === 0 ? (
          <p className="xl:col-span-2 py-16 text-center text-sm font-bold opacity-60">
            No matchup records found for the active filters.
          </p>
        ) : (
          visibleCards.map((card) => (
            <MatchupRecordCard
              key={`matchup-card-${card.key}-${scope}-${recordWindow}`}
              card={card}
              scope={scope}
              onWeekClick={(season, week) =>
                setWeekTarget({ season, week, recordKey: card.key, recordTitle: card.title })
              }
            />
          ))
        )}
      </section>

      {weekTarget && (
        <WeekGamesModal
          key={`week-games-${weekTarget.recordKey}-${weekTarget.season}-${weekTarget.week}-${scope}-${recordWindow}`}
          season={weekTarget.season}
          week={weekTarget.week}
          scope={scope}
          window={recordWindow}
          recordKey={weekTarget.recordKey}
          recordTitle={weekTarget.recordTitle}
          onClose={handleClose}
        />
      )}
    </>
  );
}
