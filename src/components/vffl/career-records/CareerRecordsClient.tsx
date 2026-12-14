"use client";

import { useMemo, useState } from "react";
import type {
  CareerLeaderboardRow,
  CareerPodiumEntry,
  CareerRecordCardPayload,
  CareerRecordCategory,
  CareerRecordsPayload,
  PlayoffCardMode,
} from "@/lib/vffl/career-records-types";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import CareerBackingModal from "./CareerBackingModal";
import CareerHeader from "./CareerHeader";
import CareerRecordCard from "./CareerRecordCard";
import CategoryTabs from "./CategoryTabs";
import type { ManagerStatusFilter } from "./styles";

function filterCardByManagerStatus(
  card: CareerRecordCardPayload,
  status: ManagerStatusFilter
): CareerRecordCardPayload {
  if (status === "all") return card;

  const filteredRows: CareerLeaderboardRow[] = card.leaderboard
    .filter((r) => r.active)
    .map((r, idx) => ({ ...r, rank: idx + 1 }));

  const eligibleForPodium = card.requiresQualification
    ? filteredRows.filter((r) => r.isQualified)
    : filteredRows;

  const podium: CareerPodiumEntry[] = eligibleForPodium
    .slice(0, 3)
    .map((r, idx) => ({
      ...r,
      slot: (idx + 1) as 1 | 2 | 3,
    }));

  return {
    ...card,
    podium,
    leaderboard: filteredRows,
  };
}

interface CareerRecordsClientProps {
  payload: CareerRecordsPayload;
  initialCategory: CareerRecordCategory;
}

interface BackingTarget {
  card: CareerRecordCardPayload;
  row: CareerLeaderboardRow;
  playoffMode: PlayoffCardMode;
}

export default function CareerRecordsClient({
  payload,
  initialCategory,
}: CareerRecordsClientProps) {
  const [activeCategory, setActiveCategory] =
    useState<CareerRecordCategory>(initialCategory);
  const [syncedCategory, setSyncedCategory] =
    useState<CareerRecordCategory>(initialCategory);
  if (initialCategory !== syncedCategory) {
    setSyncedCategory(initialCategory);
    setActiveCategory(initialCategory);
  }

  const [managerStatus, setManagerStatus] =
    useState<ManagerStatusFilter>("all");
  const [backingTarget, setBackingTarget] = useState<BackingTarget | null>(
    null
  );

  const handleSelectCategory = (nextCategory: CareerRecordCategory) => {
    setActiveCategory(nextCategory);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("category", nextCategory);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const activeCards = useMemo(() => {
    const cards = payload.recordsByCategory[activeCategory] ?? [];
    if (managerStatus === "all") return cards;
    return cards.map((c) => filterCardByManagerStatus(c, managerStatus));
  }, [payload.recordsByCategory, activeCategory, managerStatus]);

  return (
    <div className="w-full flex flex-col gap-8">
      <CareerHeader
        scope={payload.filters.scope}
        window={payload.filters.window}
        aggregation={payload.filters.aggregation}
        activeCategory={activeCategory}
        managerStatus={managerStatus}
        onChangeManagerStatus={setManagerStatus}
      />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <CategoryTabs
            activeCategory={activeCategory}
            recordsByCategory={payload.recordsByCategory}
            onSelectCategory={handleSelectCategory}
          />

          {/* 50/50 Two-Column Record Cards Grid */}
          <section
            aria-label={`${activeCategory} career records`}
            className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start"
          >
            {activeCards.map((card) => (
              <CareerRecordCard
                key={`${card.recordKey}-${payload.filters.scope}-${payload.filters.window}-${payload.filters.aggregation}`}
                card={card}
                onOpenBacking={(selectedCard, row, playoffMode) =>
                  setBackingTarget({ card: selectedCard, row, playoffMode })
                }
              />
            ))}
          </section>
        </div>
      </BroadcastLoader>

      {backingTarget && (
        <CareerBackingModal
          card={backingTarget.card}
          row={backingTarget.row}
          scope={payload.filters.scope}
          window={payload.filters.window}
          playoffMode={backingTarget.playoffMode}
          onClose={() => setBackingTarget(null)}
        />
      )}
    </div>
  );
}
