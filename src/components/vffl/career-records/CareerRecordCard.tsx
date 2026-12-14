"use client";

import { useMemo, useState } from "react";
import type {
  CareerLeaderboardRow,
  CareerPodiumEntry,
  CareerRecordCardPayload,
  PlayoffCardMode,
} from "@/lib/vffl/career-records-types";
import {
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  FIXED_TABLE_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TD_CLASS,
  TEXT,
  TH_CLASS,
} from "./styles";

interface CareerRecordCardProps {
  card: CareerRecordCardPayload;
  onOpenBacking: (
    card: CareerRecordCardPayload,
    row: CareerLeaderboardRow,
    playoffMode: PlayoffCardMode
  ) => void;
}

// Pure-percentage <colgroup> definitions (each sums to 100%)
// With Supplemental: Rank 10% | Manager 32% | Exp 14% | Value 14% | Supp 18% | Backing 12% = 100%
const COLS_WITH_SUPP = [10, 32, 14, 14, 18, 12];
// Without Supplemental: Rank 11% | Manager 41% | Exp 16% | Value 18% | Backing 14% = 100%
const COLS_NO_SUPP = [11, 41, 16, 18, 14];

function Colgroup({ cols }: { cols: number[] }) {
  return (
    <colgroup>
      {cols.map((w, idx) => (
        <col key={idx} style={{ width: `${w}%` }} />
      ))}
    </colgroup>
  );
}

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

function SearchIcon() {
  return (
    <svg
      className="w-3.5 h-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.25}
        d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    </svg>
  );
}

function BackingTriggerButton({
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
      title="View season-by-season backing"
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex w-7 h-7 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer hover:opacity-100"
      style={
        prominent
          ? {
              backgroundColor: `color-mix(in srgb, ${HIGHLIGHT} 16%, rgba(0, 0, 0, 0.35))`,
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
      <SearchIcon />
    </button>
  );
}

export default function CareerRecordCard({
  card,
  onOpenBacking,
}: CareerRecordCardProps) {
  const [playoffMode, setPlayoffMode] = useState<PlayoffCardMode>("total");
  const [isExpanded, setIsExpanded] = useState(false);

  const isPlayoffPerGame = card.supportsPlayoffMode && playoffMode === "per_game";

  // When a Playoff card is toggled to "Per Game", re-rank managers by perGamePrimaryValue
  const { activePodium, activeLeaderboard } = useMemo(() => {
    if (!isPlayoffPerGame) {
      return {
        activePodium: card.podium,
        activeLeaderboard: card.leaderboard,
      };
    }

    const sorted = [...card.leaderboard].sort((a, b) => {
      const aHas = a.playoffGamesPlayed > 0 && a.perGamePrimaryValue !== null;
      const bHas = b.playoffGamesPlayed > 0 && b.perGamePrimaryValue !== null;
      if (aHas !== bHas) return aHas ? -1 : 1;

      const av = a.perGamePrimaryValue ?? -Infinity;
      const bv = b.perGamePrimaryValue ?? -Infinity;
      if (av !== bv) return bv - av;

      if (a.playoffGamesPlayed !== b.playoffGamesPlayed) {
        return b.playoffGamesPlayed - a.playoffGamesPlayed;
      }
      return a.managerName.localeCompare(b.managerName);
    });

    const reranked: CareerLeaderboardRow[] = sorted.map((row, idx) => ({
      ...row,
      rank: idx + 1,
    }));

    const podium: CareerPodiumEntry[] = reranked.slice(0, 3).map((r, idx) => ({
      ...r,
      slot: (idx + 1) as 1 | 2 | 3,
    }));

    return {
      activePodium: podium,
      activeLeaderboard: reranked,
    };
  }, [card.leaderboard, card.podium, isPlayoffPerGame]);

  const slot1 = activePodium[0] ?? null;
  const slot2 = activePodium[1] ?? null;
  const slot3 = activePodium[2] ?? null;

  const getDisplayValue = (row: CareerLeaderboardRow): string => {
    if (card.supportsPlayoffMode) {
      return isPlayoffPerGame
        ? row.formattedPerGameValue
        : row.formattedTotalValue;
    }
    return row.formattedValue;
  };

  const getDisplaySupp = (row: CareerLeaderboardRow): string | null => {
    if (card.suppColumnLabel === null) return null;
    if (card.supportsPlayoffMode) {
      return isPlayoffPerGame
        ? row.formattedPerGameSupp
        : row.formattedTotalSupp;
    }
    return row.formattedSupp;
  };

  const activeValueLabel = isPlayoffPerGame
    ? `${card.valueColumnLabel} / G`
    : card.valueColumnLabel;

  const hasSuppColumn = card.suppColumnLabel !== null;
  const cols = hasSuppColumn ? COLS_WITH_SUPP : COLS_NO_SUPP;

  return (
    <article
      className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-6`}
      style={CONFIG_CARD_STYLE}
    >
      {/* 1. Card Header */}
      <div className="flex flex-row items-start justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-row items-center gap-2.5 flex-wrap">
            <h2
              className="text-xl font-black uppercase tracking-tight leading-snug"
              style={{ color: HIGHLIGHT }}
            >
              {card.title}
            </h2>
            {card.requiresQualification && (
              <span
                className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] shrink-0"
                style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
              >
                min. 14 games
              </span>
            )}
          </div>
          <p className="text-xs font-semibold opacity-70">{card.subtitle}</p>
        </div>

        {/* Playoff Card Total | Per Game Toggle */}
        {card.supportsPlayoffMode && (
          <div
            role="group"
            aria-label={`${card.title} display mode`}
            className="flex flex-row items-center gap-1 p-1 rounded-[9px] border border-[var(--vfsn-border)] shrink-0"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {(
              [
                { id: "total", label: "Total" },
                { id: "per_game", label: "Per Game" },
              ] as const
            ).map((opt) => {
              const active = playoffMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlayoffMode(opt.id)}
                  className="px-2.5 py-1 rounded-[6px] text-[10px] font-black uppercase tracking-[0.1em] transition-all duration-150 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? HIGHLIGHT : "transparent",
                    color: active ? SURFACE : TEXT,
                    opacity: active ? 1 : 0.75,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Career Top 3 Podium (#1 Top Center, #2 Below-Left, #3 Below-Right) */}
      {!slot1 ? (
        <p className="py-6 text-center text-xs font-bold opacity-60">
          No qualified managers found for active filters.
        </p>
      ) : (
        <div className="w-full flex flex-col gap-4">
          {/* #1 Slot — Top Center */}
          <div
            className="w-full max-w-[88%] mx-auto rounded-[11px] border p-5 flex flex-col gap-3.5"
            style={{
              backgroundColor: `color-mix(in srgb, ${HIGHLIGHT} 9%, rgba(0, 0, 0, 0.28))`,
              borderColor: `color-mix(in srgb, ${HIGHLIGHT} 55%, var(--vfsn-border))`,
              boxShadow: "0 6px 24px rgba(0, 0, 0, 0.28)",
            }}
          >
            <div className="flex flex-row items-center justify-between gap-3">
              <div className="flex flex-row items-center gap-2">
                <span
                  className="px-2.5 py-0.5 rounded-md text-xs font-black tracking-wider tabular-nums"
                  style={{
                    backgroundColor: HIGHLIGHT,
                    color: SURFACE,
                  }}
                >
                  #1
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums tracking-[0.08em]"
                  style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
                >
                  {card.supportsPlayoffMode
                    ? `${slot1.playoffGamesPlayed} PO GP`
                    : `${slot1.totalSeasons} Szn • ${slot1.gamesPlayed} GP`}
                </span>
              </div>

              <BackingTriggerButton
                prominent
                onClick={() => onOpenBacking(card, slot1, playoffMode)}
                ariaLabel={`View backing for ${slot1.managerName} in ${card.title}`}
              />
            </div>

            <div className="flex flex-row items-baseline justify-between gap-4">
              <div className="min-w-0 flex flex-col gap-0.5">
                <span className="text-base font-black tracking-tight truncate">
                  {slot1.managerName}
                </span>
              </div>

              <div className="flex flex-col items-end shrink-0 text-right">
                <span
                  className="text-3xl font-black tabular-nums tracking-tight leading-none"
                  style={{ color: HIGHLIGHT }}
                >
                  {getDisplayValue(slot1)}
                </span>
                {getDisplaySupp(slot1) !== null && (
                  <span className="text-[11px] font-bold opacity-80 tabular-nums mt-1">
                    {getDisplaySupp(slot1)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* #2 Below-Left & #3 Below-Right */}
          {(slot2 || slot3) && (
            <div className="w-full grid grid-cols-2 gap-4 items-stretch">
              {[
                { entry: slot2, rankLabel: "#2" },
                { entry: slot3, rankLabel: "#3" },
              ].map(({ entry, rankLabel }) =>
                entry ? (
                  <div
                    key={entry.managerId}
                    className="w-full rounded-[10px] border border-[var(--vfsn-border)] p-4 flex flex-col justify-between gap-3"
                    style={{ backgroundColor: INSET_BG }}
                  >
                    <div className="flex flex-row items-center justify-between gap-2">
                      <div className="flex flex-row items-center gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums"
                          style={{
                            backgroundColor: INSET_DEEP_BG,
                            color: HIGHLIGHT,
                          }}
                        >
                          {rankLabel}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold tabular-nums opacity-90"
                          style={{ backgroundColor: INSET_DEEP_BG }}
                        >
                          {card.supportsPlayoffMode
                            ? `${entry.playoffGamesPlayed} PO GP`
                            : `${entry.totalSeasons} Szn • ${entry.gamesPlayed} GP`}
                        </span>
                      </div>

                      <BackingTriggerButton
                        onClick={() => onOpenBacking(card, entry, playoffMode)}
                        ariaLabel={`View backing for ${entry.managerName} in ${card.title}`}
                      />
                    </div>

                    <div className="flex flex-row items-end justify-between gap-3">
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <span className="text-sm font-black tracking-tight truncate">
                          {entry.managerName}
                        </span>
                      </div>

                      <div className="flex flex-col items-end shrink-0 text-right">
                        <span className="text-xl font-black tabular-nums tracking-tight leading-none">
                          {getDisplayValue(entry)}
                        </span>
                        {getDisplaySupp(entry) !== null && (
                          <span className="text-[10px] font-bold opacity-70 tabular-nums mt-1 max-w-[155px] leading-tight">
                            {getDisplaySupp(entry)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={rankLabel}
                    className="w-full rounded-[10px] border border-[var(--vfsn-border)] p-4 flex items-center justify-center text-xs opacity-40"
                    style={{ backgroundColor: INSET_BG }}
                  >
                    —
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Expandable Full Career Leaderboard */}
      <div className="w-full flex flex-col gap-2.5 pt-2 border-t border-[var(--vfsn-border)]">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full px-4 py-2.5 rounded-[10px] border border-[var(--vfsn-border)] flex flex-row items-center justify-between text-[11px] font-black uppercase tracking-[0.14em] transition-colors duration-150 cursor-pointer hover:bg-white/[0.04]"
          style={{ backgroundColor: INSET_BG, color: TEXT }}
        >
          <span className="opacity-80">
            {isExpanded
              ? "Hide Full Leaderboard"
              : `Full Career Leaderboard (${activeLeaderboard.length})`}
          </span>
          <span
            aria-hidden="true"
            className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)]"
            style={{
              backgroundColor: INSET_DEEP_BG,
              color: HIGHLIGHT,
            }}
          >
            <ChevronIcon open={isExpanded} />
          </span>
        </button>

        {isExpanded && (
          <div
            className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
            style={{ backgroundColor: INSET_BG }}
          >
            <table style={FIXED_TABLE_STYLE} className="text-xs">
              <Colgroup cols={cols} />
              <thead>
                <tr>
                  <th className={`${TH_CLASS} text-left`}>Rank</th>
                  <th className={`${TH_CLASS} text-left`}>Manager</th>
                  <th className={`${TH_CLASS} text-center`}>
                    {card.supportsPlayoffMode ? "PO GP" : "Szn (GP)"}
                  </th>
                  <th className={`${TH_CLASS} text-right`}>
                    {activeValueLabel}
                  </th>
                  {hasSuppColumn && (
                    <th className={`${TH_CLASS} text-right`}>
                      {card.suppColumnLabel}
                    </th>
                  )}
                  <th className={`${TH_CLASS} text-center`}>Log</th>
                </tr>
              </thead>
              <tbody>
                {activeLeaderboard.map((row) => {
                  const isUnqualified =
                    card.requiresQualification && !row.isQualified;
                  const isLeaderRank = row.rank === 1 && !isUnqualified;
                  const supp = getDisplaySupp(row);

                  return (
                    <tr
                      key={row.managerId}
                      className={`transition-colors hover:bg-white/[0.04] ${
                        isUnqualified ? "opacity-60" : ""
                      }`}
                    >
                      <td
                        className={`${TD_CLASS} font-black tabular-nums`}
                        style={
                          isLeaderRank
                            ? { color: HIGHLIGHT }
                            : { opacity: 0.8 }
                        }
                      >
                        #{row.rank}
                      </td>
                      <td className={TD_CLASS}>
                        <div className="flex flex-row items-center gap-1.5 min-w-0">
                          <span
                            className="font-black truncate"
                            style={
                              isLeaderRank ? { color: HIGHLIGHT } : undefined
                            }
                          >
                            {row.managerName}
                          </span>
                          {isUnqualified && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.1em] border border-[var(--vfsn-border)] shrink-0"
                              style={{ backgroundColor: INSET_DEEP_BG }}
                              title="Fewer than 14 games played in active scope"
                            >
                              &lt; 14G
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`${TD_CLASS} text-center font-semibold tabular-nums opacity-80`}>
                        {card.supportsPlayoffMode
                          ? `${row.playoffGamesPlayed}`
                          : `${row.totalSeasons} (${row.gamesPlayed})`}
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-black tabular-nums text-sm`}
                        style={isLeaderRank ? { color: HIGHLIGHT } : undefined}
                      >
                        {getDisplayValue(row)}
                      </td>
                      {hasSuppColumn && (
                        <td className={`${TD_CLASS} text-right font-bold tabular-nums opacity-80 text-[11px] leading-tight`}>
                          {supp ?? "—"}
                        </td>
                      )}
                      <td className={`${TD_CLASS} text-center`}>
                        <BackingTriggerButton
                          onClick={() =>
                            onOpenBacking(card, row, playoffMode)
                          }
                          ariaLabel={`View backing for ${row.managerName} in ${card.title}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  );
}
