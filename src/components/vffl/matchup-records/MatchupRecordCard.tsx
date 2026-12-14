"use client";

import { Fragment, useState } from "react";
import type {
  MatchupRecordCardData,
  MatchupRecordEntry,
  MatchupRecordScope,
} from "@/types/matchup-records";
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
  shortDivision,
} from "./styles";

// Pure percentage widths summing to exactly 100%
// Season 11 | Leader 29 | Value 14 | Wk 8 | Matchup 32 | Expand 6 = 100
const SEASON_COLS = [11, 29, 14, 8, 32, 6];
// Wk 11 | Leader 29 | Value 14 | Matchup 40 | Log 6 = 100
const WEEK_COLS = [11, 29, 14, 40, 6];

function Colgroup({ cols }: { cols: number[] }) {
  return (
    <colgroup>
      {cols.map((widthPct, idx) => (
        <col key={idx} style={{ width: `${widthPct}%` }} />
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
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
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

function WeekGamesButton({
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
      title="View all games that week"
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex w-7 h-7 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer hover:opacity-100 shrink-0"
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

interface PodiumSlotProps {
  entry: MatchupRecordEntry;
  isFirst: boolean;
  showDivisionTag: boolean;
  onWeekClick: () => void;
}

function PodiumSlot({ entry, isFirst, showDivisionTag, onWeekClick }: PodiumSlotProps) {
  const divTag = showDivisionTag ? shortDivision(entry.division) : null;
  const when = `Season ${entry.season} · Wk ${entry.week}${divTag ? ` · ${divTag}` : ""}`;
  const buttonLabel = `View all Week ${entry.week}, ${entry.season} games`;

  if (isFirst) {
    return (
      <div
        className="w-full max-w-[88%] mx-auto rounded-[11px] border p-5 flex flex-col gap-3.5"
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
            <span
              className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums tracking-[0.08em] truncate"
              style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
            >
              {when}
            </span>
          </div>
          <WeekGamesButton prominent onClick={onWeekClick} ariaLabel={buttonLabel} />
        </div>

        <div className="flex flex-row items-baseline justify-between gap-4">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-base font-black tracking-tight truncate">
              {entry.managerName}
            </span>
            <span className="text-xs font-semibold opacity-75 truncate">{entry.teamName}</span>
          </div>
          <span
            className="text-3xl font-black tabular-nums tracking-tight leading-none shrink-0"
            style={{ color: HIGHLIGHT }}
          >
            {entry.recordValueFormatted}
          </span>
        </div>

        <p className="text-[11px] font-bold opacity-80 tabular-nums leading-snug">
          {entry.supplementalText}
        </p>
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
          <span
            className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold tabular-nums opacity-90 truncate"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {when}
          </span>
        </div>
        <WeekGamesButton onClick={onWeekClick} ariaLabel={buttonLabel} />
      </div>

      <div className="flex flex-row items-end justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-black tracking-tight truncate">{entry.managerName}</span>
          <span className="text-[11px] font-semibold opacity-70 truncate">{entry.teamName}</span>
        </div>
        <span className="text-xl font-black tabular-nums tracking-tight leading-none shrink-0">
          {entry.recordValueFormatted}
        </span>
      </div>

      <p className="text-[10px] font-bold opacity-70 tabular-nums leading-tight">
        {entry.supplementalText}
      </p>
    </div>
  );
}

function LeaderCell({
  entry,
  showDivisionTag,
  emphasize,
}: {
  entry: MatchupRecordEntry;
  showDivisionTag: boolean;
  emphasize: boolean;
}) {
  const divTag = showDivisionTag ? shortDivision(entry.division) : null;
  return (
    <div className="flex flex-col min-w-0">
      <div className="flex flex-row items-center gap-1.5 min-w-0">
        <span className={`${emphasize ? "font-black" : "font-bold"} truncate`}>
          {entry.managerName}
        </span>
        {divTag && (
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] opacity-55 shrink-0">
            {divTag}
          </span>
        )}
      </div>
      <span className="text-[11px] font-semibold opacity-70 truncate">{entry.teamName}</span>
    </div>
  );
}

export interface MatchupRecordCardProps {
  card: MatchupRecordCardData;
  scope: MatchupRecordScope;
  onWeekClick: (season: number, week: number) => void;
}

export default function MatchupRecordCard({ card, scope, onWeekClick }: MatchupRecordCardProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<Set<number>>(new Set());
  const showDivisionTag = scope === "vffl";

  const toggleSeason = (season: number) => {
    setExpandedSeasons((prev) => {
      const next = new Set(prev);
      if (next.has(season)) next.delete(season);
      else next.add(season);
      return next;
    });
  };

  const [firstPlace, secondPlace, thirdPlace] = card.podium;
  const hasPodium = Boolean(firstPlace || secondPlace || thirdPlace);
  const hasSeasons = card.seasons.length > 0;

  return (
    <article className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-6`} style={CONFIG_CARD_STYLE}>
      {/* 1. Card Header */}
      <div className="flex flex-col gap-1 pb-4 border-b border-[var(--vfsn-border)]">
        <h2
          className="text-xl font-black uppercase tracking-tight leading-snug"
          style={{ color: HIGHLIGHT }}
        >
          {card.title}
        </h2>
        <p className="text-xs font-semibold opacity-70">{card.definition}</p>
      </div>

      {!hasPodium && !hasSeasons ? (
        <p className="py-10 text-center text-xs font-bold opacity-60">
          No matchups found for the active filters.
        </p>
      ) : (
        <>
          {/* 2. All-Time Podium (#1 top-center, #2 below-left, #3 below-right) */}
          {hasPodium && (
            <div className="w-full flex flex-col gap-4">
              {firstPlace && (
                <PodiumSlot
                  entry={firstPlace}
                  isFirst
                  showDivisionTag={showDivisionTag}
                  onWeekClick={() => onWeekClick(firstPlace.season, firstPlace.week)}
                />
              )}
              {(secondPlace || thirdPlace) && (
                <div className="w-full grid grid-cols-2 gap-4 items-stretch">
                  {secondPlace ? (
                    <PodiumSlot
                      entry={secondPlace}
                      isFirst={false}
                      showDivisionTag={showDivisionTag}
                      onWeekClick={() => onWeekClick(secondPlace.season, secondPlace.week)}
                    />
                  ) : (
                    <div />
                  )}
                  {thirdPlace ? (
                    <PodiumSlot
                      entry={thirdPlace}
                      isFirst={false}
                      showDivisionTag={showDivisionTag}
                      onWeekClick={() => onWeekClick(thirdPlace.season, thirdPlace.week)}
                    />
                  ) : (
                    <div />
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. Season-by-Season #1s with expandable weekly leaders */}
          {hasSeasons && (
            <div className="w-full flex flex-col gap-2.5 pt-2 border-t border-[var(--vfsn-border)]">
              <div className="flex flex-row items-center justify-between gap-4 px-1">
                <span className="text-[11px] font-black uppercase tracking-[0.16em] opacity-70">
                  Season-by-Season Leaders
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-45">
                  Click season to expand
                </span>
              </div>

              <div
                className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                style={{ backgroundColor: INSET_BG }}
              >
                <table style={FIXED_TABLE_STYLE} className="text-xs">
                  <Colgroup cols={SEASON_COLS} />
                  <thead>
                    <tr>
                      <th className={`${TH_CLASS} text-left`}>Season</th>
                      <th className={`${TH_CLASS} text-left`}>Leader</th>
                      <th className={`${TH_CLASS} text-right`}>Record</th>
                      <th className={`${TH_CLASS} text-center`}>Wk</th>
                      <th className={`${TH_CLASS} text-left`}>Matchup</th>
                      <th className={TH_CLASS} aria-label="Expand season" />
                    </tr>
                  </thead>
                  <tbody>
                    {card.seasons.map((seasonGroup) => {
                      const isOpen = expandedSeasons.has(seasonGroup.season);
                      const top = seasonGroup.topRecord;
                      const detailId = `${card.key}-season-${seasonGroup.season}-weeks`;

                      return (
                        <Fragment key={`season-${card.key}-${seasonGroup.season}`}>
                          <tr
                            onClick={() => toggleSeason(seasonGroup.season)}
                            className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                          >
                            <td
                              className={`${TD_CLASS} font-black tabular-nums`}
                              style={{ color: HIGHLIGHT }}
                            >
                              {seasonGroup.season}
                            </td>
                            <td className={TD_CLASS}>
                              <LeaderCell entry={top} showDivisionTag={showDivisionTag} emphasize />
                            </td>
                            <td
                              className={`${TD_CLASS} text-right font-black tabular-nums text-sm`}
                              style={{ color: HIGHLIGHT }}
                            >
                              {top.recordValueFormatted}
                            </td>
                            <td className={`${TD_CLASS} text-center font-bold tabular-nums`}>
                              {top.week}
                            </td>
                            <td className={`${TD_CLASS} font-semibold tabular-nums opacity-80 text-[11px] leading-tight`}>
                              {top.supplementalText}
                            </td>
                            <td className={`${TD_CLASS} text-right`}>
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={detailId}
                                aria-label={`${isOpen ? "Collapse" : "Expand"} ${seasonGroup.season} weekly leaders`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSeason(seasonGroup.season);
                                }}
                                className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)] cursor-pointer"
                                style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                              >
                                <ChevronIcon open={isOpen} />
                              </button>
                            </td>
                          </tr>

                          {isOpen && (
                            <tr id={detailId}>
                              <td
                                colSpan={SEASON_COLS.length}
                                className="p-0 border-b border-[var(--vfsn-border)]"
                                style={{ backgroundColor: INSET_DEEP_BG }}
                              >
                                {seasonGroup.weeklyLeaders.length === 0 ? (
                                  <p className="py-4 text-center text-[11px] font-bold opacity-60">
                                    No weekly leaders for this season.
                                  </p>
                                ) : (
                                  <table style={FIXED_TABLE_STYLE} className="text-xs">
                                    <Colgroup cols={WEEK_COLS} />
                                    <tbody>
                                      {seasonGroup.weeklyLeaders.map((weekEntry) => {
                                        const isSeasonBest =
                                          weekEntry.week === top.week &&
                                          weekEntry.managerName === top.managerName;
                                        const openWeek = () =>
                                          onWeekClick(weekEntry.season, weekEntry.week);
                                        return (
                                          <tr
                                            key={`wk-${card.key}-${weekEntry.season}-${weekEntry.week}`}
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`View all Week ${weekEntry.week}, ${weekEntry.season} games`}
                                            onClick={openWeek}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                openWeek();
                                              }
                                            }}
                                            className="cursor-pointer transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2"
                                            style={{ outlineColor: HIGHLIGHT }}
                                          >
                                            <td
                                              className={`${TD_CLASS} pl-4 font-extrabold tabular-nums`}
                                              style={isSeasonBest ? { color: HIGHLIGHT } : { opacity: 0.8 }}
                                            >
                                              Wk {weekEntry.week}
                                            </td>
                                            <td className={TD_CLASS}>
                                              <LeaderCell
                                                entry={weekEntry}
                                                showDivisionTag={showDivisionTag}
                                                emphasize={isSeasonBest}
                                              />
                                            </td>
                                            <td
                                              className={`${TD_CLASS} text-right font-black tabular-nums`}
                                              style={isSeasonBest ? { color: HIGHLIGHT } : undefined}
                                            >
                                              {weekEntry.recordValueFormatted}
                                            </td>
                                            <td className={`${TD_CLASS} font-semibold tabular-nums opacity-75 text-[11px] leading-tight`}>
                                              {weekEntry.supplementalText}
                                            </td>
                                            <td className={`${TD_CLASS} pr-3 text-center`}>
                                              <span
                                                aria-hidden="true"
                                                className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)]"
                                                style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                                              >
                                                <SearchIcon />
                                              </span>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </article>
  );
}
