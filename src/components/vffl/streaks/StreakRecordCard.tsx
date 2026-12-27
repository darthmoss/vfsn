"use client";

import { useState } from "react";
import type {
  StreakRecordCardData,
  StreakRowEntry,
} from "@/types/hof-streaks";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TEXT,
  grainLabel,
  hasSupplemental,
  isSeasonLevelDrought,
  mixHighlight,
} from "./styles";

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
        open ? "rotate-180" : ""
      }`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.5}
        d="M19 9l-7 7-7-7"
      />
    </svg>
  );
}

function ActiveBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.12em] border shrink-0 leading-none"
      style={{
        backgroundColor: mixHighlight(16),
        borderColor: `color-mix(in srgb, ${HIGHLIGHT} 55%, var(--vfsn-border))`,
        color: HIGHLIGHT,
      }}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: HIGHLIGHT }}
      />
      ACTIVE
    </span>
  );
}

function InfoButton({
  onClick,
  prominent = false,
  ariaLabel,
}: {
  onClick: () => void;
  prominent?: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      title="View streak game log"
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex w-7 h-7 items-center justify-center rounded-md border text-xs font-black italic transition-all duration-150 cursor-pointer hover:opacity-100 shrink-0"
      style={
        prominent
          ? {
              backgroundColor: mixHighlight(18),
              borderColor: `color-mix(in srgb, ${HIGHLIGHT} 55%, var(--vfsn-border))`,
              color: HIGHLIGHT,
            }
          : {
              backgroundColor: INSET_DEEP_BG,
              borderColor: "var(--vfsn-border)",
              color: HIGHLIGHT,
              opacity: 0.9,
            }
      }
    >
      i
    </button>
  );
}

interface PodiumSlotProps {
  entry: StreakRowEntry;
  isFirst: boolean;
  onOpen: (entry: StreakRowEntry) => void;
}

function PodiumSlot({ entry, isFirst, onOpen }: PodiumSlotProps) {
  const showSupp = hasSupplemental(entry.supplementalText);
  const infoAria = `Inspect streak backing details for #${entry.rank} ${entry.teamName} (${entry.managerName})`;

  if (isFirst) {
    return (
      <div
        className="w-full rounded-[11px] border p-5 flex flex-col gap-3.5"
        style={{
          backgroundColor: `color-mix(in srgb, ${HIGHLIGHT} 9%, rgba(0, 0, 0, 0.28))`,
          borderColor: `color-mix(in srgb, ${HIGHLIGHT} 55%, var(--vfsn-border))`,
          boxShadow: "0 6px 24px rgba(0, 0, 0, 0.28)",
        }}
      >
        <div className="flex flex-row items-center justify-between gap-3">
          <div className="flex flex-row items-center gap-2 min-w-0">
            <span
              className="px-2.5 py-0.5 rounded-md text-xs font-black tracking-wider tabular-nums shrink-0"
              style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
            >
              #{entry.rank}
            </span>
            {entry.isActive && <ActiveBadge />}
          </div>
          <InfoButton prominent onClick={() => onOpen(entry)} ariaLabel={infoAria} />
        </div>

        <div className="flex flex-row items-center justify-between gap-4">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-base font-black tracking-tight truncate">
              {entry.teamName}
            </span>
            <span className="text-xs font-semibold opacity-80 truncate">
              {entry.managerName}
            </span>
          </div>

          <div className="flex flex-col items-end text-right shrink-0">
            <span
              className="text-3xl font-black tabular-nums tracking-tight leading-none"
              style={{ color: HIGHLIGHT }}
            >
              {entry.primaryFormatted}
            </span>
            {showSupp && (
              <span className="text-[11px] font-bold opacity-80 tabular-nums mt-1 leading-tight">
                {entry.supplementalText}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full rounded-[10px] border border-[var(--vfsn-border)] p-4 flex flex-col justify-between gap-3"
      style={{ backgroundColor: INSET_BG }}
    >
      <div className="flex flex-row items-center justify-between gap-2">
        <div className="flex flex-row items-center gap-1.5 min-w-0">
          <span
            className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums shrink-0"
            style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
          >
            #{entry.rank}
          </span>
          {entry.isActive && <ActiveBadge />}
        </div>
        <InfoButton onClick={() => onOpen(entry)} ariaLabel={infoAria} />
      </div>

      <div className="flex flex-row items-end justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-black tracking-tight truncate">
            {entry.teamName}
          </span>
          <span className="text-[11px] font-semibold opacity-75 truncate">
            {entry.managerName}
          </span>
        </div>

        <div className="flex flex-col items-end text-right shrink-0">
          <span
            className="text-xl font-black tabular-nums tracking-tight leading-none"
            style={{ color: HIGHLIGHT }}
          >
            {entry.primaryFormatted}
          </span>
          {showSupp && (
            <span className="text-[10px] font-bold opacity-75 tabular-nums mt-1 leading-tight">
              {entry.supplementalText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function LeaderboardRow({
  entry,
  onOpen,
}: {
  entry: StreakRowEntry;
  onOpen: (entry: StreakRowEntry) => void;
}) {
  const showSupp = hasSupplemental(entry.supplementalText);
  const emphasize = entry.rank <= 3;

  return (
    <div className="px-3.5 py-2.5 border-t border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-3 transition-colors hover:bg-white/[0.04]">
      <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
        <span
          className="w-7 text-center text-[11px] font-black tabular-nums shrink-0"
          style={emphasize ? { color: HIGHLIGHT } : { opacity: 0.7 }}
        >
          #{entry.rank}
        </span>

        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="flex flex-row items-center gap-1.5 min-w-0">
            <span className="text-xs font-black tracking-tight truncate">
              {entry.teamName}
            </span>
            {entry.isActive && <ActiveBadge />}
          </div>
          <span className="text-[11px] font-semibold opacity-75 truncate">
            {entry.managerName}
          </span>
        </div>
      </div>

      <div className="flex flex-row items-center gap-3 shrink-0">
        <div className="flex flex-col items-end text-right">
          <span
            className="text-sm font-black tabular-nums leading-tight"
            style={{ color: HIGHLIGHT }}
          >
            {entry.primaryFormatted}
          </span>
          {showSupp && (
            <span className="text-[10px] font-bold opacity-70 tabular-nums leading-tight mt-0.5">
              {entry.supplementalText}
            </span>
          )}
        </div>
        <InfoButton
          onClick={() => onOpen(entry)}
          ariaLabel={`Inspect streak backing details for #${entry.rank} ${entry.teamName} (${entry.managerName})`}
        />
      </div>
    </div>
  );
}

export interface StreakRecordCardProps {
  card: StreakRecordCardData;
  onOpenBacking: (entry: StreakRowEntry, card: StreakRecordCardData) => void;
}

export default function StreakRecordCard({
  card,
  onOpenBacking,
}: StreakRecordCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [firstPlace, secondPlace, thirdPlace] = card.podium;
  const hasPodium = Boolean(firstPlace || secondPlace || thirdPlace);
  const totalManagers = card.allManagers.length;
  const isEmpty = !hasPodium && totalManagers === 0;
  const showSeasonDroughtNote = isSeasonLevelDrought(card.recordKey);

  const handleOpen = (entry: StreakRowEntry) => onOpenBacking(entry, card);

  return (
    <article
      className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-5`}
      style={CONFIG_CARD_STYLE}
    >
      {/* 1. Card Header */}
      <div className="flex flex-row items-start justify-between gap-3 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-1 min-w-0">
          <h2
            className="text-xl font-black uppercase tracking-tight leading-snug"
            style={{ color: HIGHLIGHT }}
          >
            {card.title}
          </h2>
          <p className="text-xs font-semibold opacity-70 leading-snug">
            {card.definition}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span
            className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em]"
            style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
          >
            {grainLabel(card.grain)}
          </span>
          {showSeasonDroughtNote && (
            <span
              className="px-2 py-0.5 rounded border border-[var(--vfsn-border)] text-[9px] font-bold uppercase tracking-[0.1em] opacity-70 whitespace-nowrap"
              style={{ backgroundColor: INSET_BG }}
              title="Independent of the Regular Season / Full Season window toggle"
            >
              Season-level record
            </span>
          )}
        </div>
      </div>

      {isEmpty ? (
        <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-1.5">
          <p className="text-sm font-bold opacity-65">
            No qualifying streaks match the selected filters.
          </p>
          <p className="text-xs font-medium opacity-50">
            Try broadening the League, Manager, or Window filter above.
          </p>
        </div>
      ) : (
        <>
          {/* 2. The Podium (#1 full-width top; #2 left & #3 right below) */}
          {hasPodium && (
            <div className="w-full flex flex-col gap-4">
              {firstPlace && (
                <PodiumSlot entry={firstPlace} isFirst onOpen={handleOpen} />
              )}

              {(secondPlace || thirdPlace) && (
                <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                  {secondPlace ? (
                    <PodiumSlot
                      entry={secondPlace}
                      isFirst={false}
                      onOpen={handleOpen}
                    />
                  ) : (
                    <div />
                  )}
                  {thirdPlace ? (
                    <PodiumSlot
                      entry={thirdPlace}
                      isFirst={false}
                      onOpen={handleOpen}
                    />
                  ) : (
                    <div />
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. Expandable All-Managers Leaderboard Drawer */}
          {totalManagers > 0 && (
            <div className="w-full flex flex-col pt-1 border-t border-[var(--vfsn-border)]">
              <div
                className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                style={{ backgroundColor: INSET_BG }}
              >
                <button
                  type="button"
                  aria-expanded={drawerOpen}
                  aria-controls={`${card.recordKey}-full-leaderboard`}
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  className="w-full px-4 py-3 flex flex-row items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex flex-row items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-[0.15em]">
                      Full Leaderboard ({totalManagers}{" "}
                      {totalManagers === 1 ? "Manager" : "Managers"})
                    </span>
                    <span className="text-[10px] font-bold opacity-55">
                      ({drawerOpen ? "Hide" : "Expand"})
                    </span>
                  </div>
                  <span
                    className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)]"
                    style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                  >
                    <ChevronIcon open={drawerOpen} />
                  </span>
                </button>

                {drawerOpen && (
                  <div
                    id={`${card.recordKey}-full-leaderboard`}
                    style={{ backgroundColor: INSET_DEEP_BG }}
                  >
                    {card.allManagers.map((entry) => (
                      <LeaderboardRow
                        key={`${card.recordKey}-row-${entry.rank}-${entry.backingKey}`}
                        entry={entry}
                        onOpen={handleOpen}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </article>
  );
}
