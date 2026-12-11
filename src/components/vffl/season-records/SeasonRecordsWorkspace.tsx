"use client";

import { useCallback, useState } from "react";
import { fetchRecordBacking } from "@/app/vffl/records/season/actions";
import type {
  RecordScope,
  SeasonRecordBackingRow,
  SeasonTypeParam,
} from "@/app/vffl/records/season/mockData";
import type {
  BackingModalTarget,
  RecordCardPayload,
} from "@/app/vffl/records/season/recordSpecs";
import RecordPodiumCard from "./RecordPodiumCard";
import RecordBackingModal from "./RecordBackingModal";

interface SeasonRecordsWorkspaceProps {
  cards: RecordCardPayload[];
  scope: RecordScope;
  seasonType: SeasonTypeParam;
}

function buildCacheKey(
  scope: RecordScope,
  seasonType: SeasonTypeParam,
  target: BackingModalTarget
): string {
  return `${scope}:${seasonType}:${target.seasonYear}:${target.leagueId ?? "all"}:${target.managerId}`;
}

export default function SeasonRecordsWorkspace({
  cards,
  scope,
  seasonType,
}: SeasonRecordsWorkspaceProps) {
  const [activeTarget, setActiveTarget] = useState<BackingModalTarget | null>(
    null
  );
  const [cache, setCache] = useState<Record<string, SeasonRecordBackingRow[]>>(
    {}
  );
  const [loadingKeys, setLoadingKeys] = useState<Set<string>>(new Set());
  const [failedKeys, setFailedKeys] = useState<Set<string>>(new Set());

  const loadBackingForTarget = useCallback(
    async (target: BackingModalTarget, force = false) => {
      const key = buildCacheKey(scope, seasonType, target);
      if (!force && (cache[key] || loadingKeys.has(key))) return;

      setLoadingKeys((prev) => new Set(prev).add(key));
      setFailedKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });

      try {
        const rows = await fetchRecordBacking({
          seasonYear: target.seasonYear,
          managerId: target.managerId,
          scope,
          seasonType,
          leagueId: target.leagueId,
        });
        setCache((prev) => ({ ...prev, [key]: rows }));
      } catch (err) {
        console.error("Failed to fetch season record backing:", err);
        setFailedKeys((prev) => new Set(prev).add(key));
      } finally {
        setLoadingKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [cache, loadingKeys, scope, seasonType]
  );

  const handleOpenBacking = useCallback(
    (target: BackingModalTarget) => {
      setActiveTarget(target);
      void loadBackingForTarget(target);
    },
    [loadBackingForTarget]
  );

  const handleCloseModal = useCallback(() => {
    setActiveTarget(null);
  }, []);

  const activeCacheKey = activeTarget
    ? buildCacheKey(scope, seasonType, activeTarget)
    : null;

  return (
    <>
      <section
        aria-label="Season Record Leaderboards"
        className="w-full grid grid-cols-1 xl:grid-cols-2 gap-8 items-start"
      >
        {cards.map((card) => (
          <RecordPodiumCard
            key={`podium-${card.recordKey}-${scope}-${seasonType}`}
            payload={card}
            scope={scope}
            onOpenBacking={handleOpenBacking}
          />
        ))}
      </section>

      {activeTarget && activeCacheKey && (
        <RecordBackingModal
          key={`backing-${activeTarget.recordKey}-${activeTarget.seasonYear}-${activeTarget.leagueId ?? 0}-${activeTarget.managerId}`}
          target={activeTarget}
          scope={scope}
          seasonType={seasonType}
          rows={cache[activeCacheKey] ?? []}
          isLoading={
            loadingKeys.has(activeCacheKey) && !cache[activeCacheKey]
          }
          hasError={failedKeys.has(activeCacheKey)}
          onRetry={() => void loadBackingForTarget(activeTarget, true)}
          onClose={handleCloseModal}
        />
      )}
    </>
  );
}
