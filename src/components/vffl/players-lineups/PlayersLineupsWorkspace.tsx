"use client";

import { useCallback, useRef, useState } from "react";
import type {
  HofPlayersLineupsFilters,
  HofRecordCardData,
  HofRowEntry,
  RecordBackingPayload,
} from "@/types/hof-players-lineups";
import HofRecordCard from "./HofRecordCard";
import RecordBackingModal from "./RecordBackingModal";
import { CONFIG_CARD_CLASS, CONFIG_CARD_STYLE } from "./styles";

export interface PlayersLineupsWorkspaceProps {
  cards: HofRecordCardData[];
  filters: HofPlayersLineupsFilters;
  fetchBacking: (
    backingKey: string,
    filters: HofPlayersLineupsFilters
  ) => Promise<RecordBackingPayload>;
}

interface ActiveModalTarget {
  entry: HofRowEntry;
  cardTitle: string;
}

function buildCacheKey(
  backingKey: string,
  filters: HofPlayersLineupsFilters
): string {
  return `${backingKey}::${JSON.stringify(filters)}`;
}

export default function PlayersLineupsWorkspace({
  cards,
  filters,
  fetchBacking,
}: PlayersLineupsWorkspaceProps) {
  const [activeTarget, setActiveTarget] = useState<ActiveModalTarget | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<RecordBackingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, RecordBackingPayload>>(new Map());
  const requestIdRef = useRef(0);

  const loadBacking = useCallback(
    async (entry: HofRowEntry, cardTitle: string, bypassCache = false) => {
      const cacheKey = buildCacheKey(entry.backingKey, filters);
      setActiveTarget({ entry, cardTitle });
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
            : "Unable to load backing receipts. Please try again.";
        setError(message);
        setLoading(false);
      }
    },
    [fetchBacking, filters]
  );

  const handleInspect = useCallback(
    (entry: HofRowEntry, cardTitle: string) => {
      void loadBacking(entry, cardTitle, false);
    },
    [loadBacking]
  );

  const handleRetry = useCallback(() => {
    if (!activeTarget) return;
    void loadBacking(activeTarget.entry, activeTarget.cardTitle, true);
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
          No records match the selected filters
        </p>
        <p className="text-xs font-semibold opacity-55">
          Adjust the League, Manager, NFL, Position, Scope, or Window filters above to view records.
        </p>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Hall of Fame Record Cards"
        className="w-full grid grid-cols-1 xl:grid-cols-2 gap-8 items-start"
      >
        {cards.map((card) => (
          <HofRecordCard
            key={`hof-card-${card.recordKey}-${card.timeframe ?? card.grain}`}
            card={card}
            league={filters.league}
            onInspect={handleInspect}
          />
        ))}
      </section>

      {activeTarget && (
        <RecordBackingModal
          entry={activeTarget.entry}
          cardTitle={activeTarget.cardTitle}
          loading={loading}
          payload={payload}
          error={error}
          onRetry={handleRetry}
          onClose={handleClose}
        />
      )}
    </>
  );
}
