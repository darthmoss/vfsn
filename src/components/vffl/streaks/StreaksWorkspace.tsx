"use client";

import { useCallback, useRef, useState } from "react";
import type {
  StreakBackingPayload,
  StreakFilters,
  StreakRecordCardData,
  StreakRowEntry,
} from "@/types/hof-streaks";
import StreakBackingModal from "./StreakBackingModal";
import StreakRecordCard from "./StreakRecordCard";
import { CONFIG_CARD_CLASS, CONFIG_CARD_STYLE } from "./styles";

export interface StreaksWorkspaceProps {
  cards: StreakRecordCardData[];
  filters: StreakFilters;
  fetchBacking: (
    backingKey: string,
    filters: StreakFilters
  ) => Promise<StreakBackingPayload>;
}

interface ActiveModalTarget {
  entry: StreakRowEntry;
  card: StreakRecordCardData;
}

function buildCacheKey(backingKey: string, filters: StreakFilters): string {
  return `${backingKey}::${filters.league}::${filters.manager}::${filters.window}::${filters.category}`;
}

export default function StreaksWorkspace({
  cards,
  filters,
  fetchBacking,
}: StreaksWorkspaceProps) {
  const [activeTarget, setActiveTarget] = useState<ActiveModalTarget | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<StreakBackingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, StreakBackingPayload>>(new Map());
  const requestIdRef = useRef(0);

  const loadBacking = useCallback(
    async (
      entry: StreakRowEntry,
      card: StreakRecordCardData,
      bypassCache = false
    ) => {
      const cacheKey = buildCacheKey(entry.backingKey, filters);
      setActiveTarget({ entry, card });
      setError(null);

      if (!bypassCache) {
        const cached = cacheRef.current.get(cacheKey);
        if (cached) {
          setPayload(cached);
          setLoading(false);
          return;
        }
      }

      const currentRequestId = ++requestIdRef.current;
      setPayload(null);
      setLoading(true);

      try {
        const result = await fetchBacking(entry.backingKey, filters);
        if (requestIdRef.current !== currentRequestId) return;
        cacheRef.current.set(cacheKey, result);
        setPayload(result);
        setLoading(false);
      } catch (err) {
        if (requestIdRef.current !== currentRequestId) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Unable to load streak log. Please try again.";
        setError(message);
        setLoading(false);
      }
    },
    [fetchBacking, filters]
  );

  const handleOpenBacking = useCallback(
    (entry: StreakRowEntry, card: StreakRecordCardData) => {
      void loadBacking(entry, card, false);
    },
    [loadBacking]
  );

  const handleRetry = useCallback(() => {
    if (!activeTarget) return;
    void loadBacking(activeTarget.entry, activeTarget.card, true);
  }, [activeTarget, loadBacking]);

  const handleClose = useCallback(() => {
    requestIdRef.current += 1;
    setActiveTarget(null);
    setLoading(false);
    setError(null);
  }, []);

  if (cards.length === 0) {
    return (
      <section
        className={`${CONFIG_CARD_CLASS} w-full py-16 text-center flex flex-col items-center justify-center gap-2`}
        style={CONFIG_CARD_STYLE}
      >
        <p className="text-base font-black uppercase tracking-wider opacity-75">
          No streak records match the selected filters
        </p>
        <p className="text-xs font-semibold opacity-55">
          Adjust the League, Manager, or Window filters above to view streak records.
        </p>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Hall of Fame Streak Record Cards"
        className="w-full grid grid-cols-1 xl:grid-cols-2 gap-8 items-start"
      >
        {cards.map((card) => (
          <StreakRecordCard
            key={`streak-card-${card.recordKey}`}
            card={card}
            onOpenBacking={handleOpenBacking}
          />
        ))}
      </section>

      <StreakBackingModal
        open={activeTarget !== null}
        onClose={handleClose}
        loading={loading}
        error={error}
        payload={payload}
        fallbackTitle={activeTarget?.card.title}
        onRetry={handleRetry}
      />
    </>
  );
}
