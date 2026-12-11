"use client";

import { Fragment, useState } from "react";
import type { RecordScope } from "@/app/vffl/records/season/mockData";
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
  type BackingModalTarget,
  type PodiumRecordEntry,
  type RankedRecordEntry,
  type RecordCardPayload,
} from "@/app/vffl/records/season/recordSpecs";

// Pure percentage widths summing to exact 100%
// Year 11% | Manager & Team 34% | Value 15% | Supp 22% | Backing 12% | Expand 6% = 100%
const YEARLY_LEADER_COLS = [11, 34, 15, 22, 12, 6];
// Rank 11% | Manager & Team 34% | Value 15% | Supp 22% | Backing 18% = 100%
const FULL_SEASON_COLS = [11, 34, 15, 22, 18];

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
      title="View game log"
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

function shortDivisionBadge(leagueName: string | null): string | null {
  if (!leagueName) return null;
  if (/red/i.test(leagueName)) return "Red";
  if (/black/i.test(leagueName)) return "Black";
  return null;
}

interface PodiumSlotProps {
  entry: PodiumRecordEntry;
  isFirst: boolean;
  showDivisionTag: boolean;
  onBacking: () => void;
}

function PodiumSlot({
  entry,
  isFirst,
  showDivisionTag,
  onBacking,
}: PodiumSlotProps) {
  const divTag = showDivisionTag ? shortDivisionBadge(entry.leagueName) : null;

  if (isFirst) {
    return (
      <div
        className="w-full max-w-[88%] mx-auto rounded-[11px] border p-5 flex flex-col gap-3.5"
        style={{
          backgroundColor: `color-mix(in srgb, ${HIGHLIGHT} 9%, rgba(0, 0, 0, 0.28))`,
          borderColor: `color-mix(in srgb, ${HIGHLIGHT} 55%, var(--vfsn-border))`,
          boxShadow: `0 6px 24px rgba(0, 0, 0, 0.28)`,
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
              #{entry.rank}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums tracking-[0.08em]"
              style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
            >
              {entry.seasonYear}
              {divTag ? ` • ${divTag}` : ""}
            </span>
          </div>

          <BackingTriggerButton
            prominent
            onClick={onBacking}
            ariaLabel={`View backing games for ${entry.managerName} (${entry.seasonYear})`}
          />
        </div>

        <div className="flex flex-row items-baseline justify-between gap-4">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-base font-black tracking-tight truncate">
              {entry.managerName}
            </span>
            <span className="text-xs font-semibold opacity-75 truncate">
              {entry.teamName}
            </span>
          </div>

          <div className="flex flex-col items-end shrink-0 text-right">
            <span
              className="text-3xl font-black tabular-nums tracking-tight leading-none"
              style={{ color: HIGHLIGHT }}
            >
              {entry.formattedValue}
            </span>
            <span className="text-[11px] font-bold opacity-80 tabular-nums mt-1">
              {entry.formattedSupp}
            </span>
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
        <div className="flex flex-row items-center gap-1.5">
          <span
            className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums"
            style={{
              backgroundColor: INSET_DEEP_BG,
              color: HIGHLIGHT,
            }}
          >
            #{entry.rank}
          </span>
          <span
            className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold tabular-nums opacity-90"
            style={{ backgroundColor: INSET_DEEP_BG }}
          >
            {entry.seasonYear}
            {divTag ? ` • ${divTag}` : ""}
          </span>
        </div>

        <BackingTriggerButton
          onClick={onBacking}
          ariaLabel={`View backing games for ${entry.managerName} (${entry.seasonYear})`}
        />
      </div>

      <div className="flex flex-row items-end justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-black tracking-tight truncate">
            {entry.managerName}
          </span>
          <span className="text-[11px] font-semibold opacity-70 truncate">
            {entry.teamName}
          </span>
        </div>

        <div className="flex flex-col items-end shrink-0 text-right">
          <span className="text-xl font-black tabular-nums tracking-tight leading-none">
            {entry.formattedValue}
          </span>
          <span className="text-[10px] font-bold opacity-70 tabular-nums mt-1 max-w-[155px] leading-tight">
            {entry.formattedSupp}
          </span>
        </div>
      </div>
    </div>
  );
}

interface RecordPodiumCardProps {
  payload: RecordCardPayload;
  scope: RecordScope;
  onOpenBacking: (target: BackingModalTarget) => void;
}

export default function RecordPodiumCard({
  payload,
  scope,
  onOpenBacking,
}: RecordPodiumCardProps) {
  const [expandedYears, setExpandedYears] = useState<Set<number>>(new Set());
  const showDivisionTag = scope === "vffl";

  const toggleSeason = (year: number) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  };

  const toModalTarget = (entry: RankedRecordEntry): BackingModalTarget => ({
    recordKey: payload.recordKey,
    recordTitle: payload.title,
    recordSubtitle: payload.subtitle,
    valueColumnLabel: payload.valueColumnLabel,
    suppColumnLabel: payload.suppColumnLabel,
    rank: entry.rank,
    managerId: entry.managerId,
    managerName: entry.managerName,
    teamName: entry.teamName,
    seasonYear: entry.seasonYear,
    leagueId: entry.leagueId,
    leagueName: entry.leagueName,
    formattedValue: entry.formattedValue,
    formattedSupp: entry.formattedSupp,
    seasonLeagueAvgPpg: entry.seasonLeagueAvgPpg,
  });

  const firstPlace = payload.podium.find((p) => p.slot === 1) ?? null;
  const secondPlace = payload.podium.find((p) => p.slot === 2) ?? null;
  const thirdPlace = payload.podium.find((p) => p.slot === 3) ?? null;

  return (
    <article
      className={`${CONFIG_CARD_CLASS} w-full flex flex-col gap-6`}
      style={CONFIG_CARD_STYLE}
    >
      {/* 1. Card Header */}
      <div className="flex flex-col gap-1 pb-4 border-b border-[var(--vfsn-border)]">
        <h2
          className="text-xl font-black uppercase tracking-tight leading-snug"
          style={{ color: HIGHLIGHT }}
        >
          {payload.title}
        </h2>
        <p className="text-xs font-semibold opacity-70">{payload.subtitle}</p>
      </div>

      {/* 2. All-Time Top 3 Podium (#1 Top Center, #2 Below-Left, #3 Below-Right) */}
      {payload.podium.length === 0 ? (
        <p className="py-6 text-center text-xs font-bold opacity-60">
          No eligible seasons found for active filters.
        </p>
      ) : (
        <div className="w-full flex flex-col gap-4">
          {firstPlace && (
            <PodiumSlot
              entry={firstPlace}
              isFirst
              showDivisionTag={showDivisionTag}
              onBacking={() => onOpenBacking(toModalTarget(firstPlace))}
            />
          )}

          {(secondPlace || thirdPlace) && (
            <div className="w-full grid grid-cols-2 gap-4 items-stretch">
              {secondPlace ? (
                <PodiumSlot
                  entry={secondPlace}
                  isFirst={false}
                  showDivisionTag={showDivisionTag}
                  onBacking={() => onOpenBacking(toModalTarget(secondPlace))}
                />
              ) : (
                <div />
              )}
              {thirdPlace ? (
                <PodiumSlot
                  entry={thirdPlace}
                  isFirst={false}
                  showDivisionTag={showDivisionTag}
                  onBacking={() => onOpenBacking(toModalTarget(thirdPlace))}
                />
              ) : (
                <div />
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Season-by-Season #1s + Expandable Full-Season Leaderboard */}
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
            <Colgroup cols={YEARLY_LEADER_COLS} />
            <thead>
              <tr>
                <th className={`${TH_CLASS} text-left`}>Year</th>
                <th className={`${TH_CLASS} text-left`}>Leader</th>
                <th className={`${TH_CLASS} text-right`}>
                  {payload.valueColumnLabel}
                </th>
                <th className={`${TH_CLASS} text-right`}>
                  {payload.suppColumnLabel}
                </th>
                <th className={`${TH_CLASS} text-center`}>Log</th>
                <th className={TH_CLASS} aria-label="Expand season" />
              </tr>
            </thead>
            <tbody>
              {payload.yearlyLeaders.map((yearGroup) => {
                const isOpen = expandedYears.has(yearGroup.seasonYear);
                const leader = yearGroup.leader;
                const extraTied = yearGroup.tiedLeadersCount - 1;

                return (
                  <Fragment key={yearGroup.seasonYear}>
                    <tr
                      onClick={() => toggleSeason(yearGroup.seasonYear)}
                      className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                    >
                      <td
                        className={`${TD_CLASS} font-black tabular-nums`}
                        style={{ color: HIGHLIGHT }}
                      >
                        {yearGroup.seasonYear}
                      </td>
                      <td className={TD_CLASS}>
                        <div className="flex flex-col min-w-0">
                          <div className="flex flex-row items-center gap-1.5 min-w-0">
                            <span className="font-black truncate">
                              {leader.managerName}
                            </span>
                            {extraTied > 0 && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.1em] border border-[var(--vfsn-border)] shrink-0"
                                style={{
                                  backgroundColor: INSET_DEEP_BG,
                                  color: HIGHLIGHT,
                                }}
                              >
                                +{extraTied} Tied
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold opacity-70 truncate">
                            {leader.teamName}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-black tabular-nums text-sm`}
                        style={{ color: HIGHLIGHT }}
                      >
                        {leader.formattedValue}
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-bold tabular-nums opacity-80 text-[11px] leading-tight`}
                      >
                        {leader.formattedSupp}
                      </td>
                      <td className={`${TD_CLASS} text-center`}>
                        <BackingTriggerButton
                          onClick={() => onOpenBacking(toModalTarget(leader))}
                          ariaLabel={`View backing games for ${leader.managerName} (${yearGroup.seasonYear})`}
                        />
                      </td>
                      <td className={`${TD_CLASS} text-right`}>
                        <span
                          aria-hidden="true"
                          className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)]"
                          style={{
                            backgroundColor: INSET_DEEP_BG,
                            color: HIGHLIGHT,
                          }}
                        >
                          <ChevronIcon open={isOpen} />
                        </span>
                      </td>
                    </tr>

                    {/* Nested Expandable Full-Season Ranked Table */}
                    {isOpen && (
                      <tr>
                        <td
                          colSpan={YEARLY_LEADER_COLS.length}
                          className="p-0 border-b border-[var(--vfsn-border)]"
                          style={{ backgroundColor: INSET_DEEP_BG }}
                        >
                          <table style={FIXED_TABLE_STYLE} className="text-xs">
                            <Colgroup cols={FULL_SEASON_COLS} />
                            <tbody>
                              {yearGroup.rows.map((teamRow) => {
                                const isLeaderRank = teamRow.rank === 1;
                                const rowDivTag = showDivisionTag
                                  ? shortDivisionBadge(teamRow.leagueName)
                                  : null;
                                return (
                                  <tr
                                    key={teamRow.entryKey}
                                    className="transition-colors hover:bg-white/[0.03]"
                                  >
                                    <td
                                      className={`${TD_CLASS} pl-4 font-extrabold tabular-nums`}
                                      style={
                                        isLeaderRank
                                          ? { color: HIGHLIGHT }
                                          : { opacity: 0.75 }
                                      }
                                    >
                                      #{teamRow.rank}
                                    </td>
                                    <td className={TD_CLASS}>
                                      <div className="flex flex-col min-w-0">
                                        <div className="flex flex-row items-center gap-1.5 min-w-0">
                                          <span
                                            className="font-bold truncate"
                                            style={
                                              isLeaderRank
                                                ? { color: HIGHLIGHT }
                                                : undefined
                                            }
                                          >
                                            {teamRow.managerName}
                                          </span>
                                          {rowDivTag && (
                                            <span className="text-[10px] font-bold uppercase tracking-[0.08em] opacity-55 shrink-0">
                                              {rowDivTag}
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-[11px] font-medium opacity-65 truncate">
                                          {teamRow.teamName}
                                        </span>
                                      </div>
                                    </td>
                                    <td
                                      className={`${TD_CLASS} text-right font-black tabular-nums`}
                                      style={
                                        isLeaderRank
                                          ? { color: HIGHLIGHT }
                                          : undefined
                                      }
                                    >
                                      {teamRow.formattedValue}
                                    </td>
                                    <td
                                      className={`${TD_CLASS} text-right font-semibold tabular-nums opacity-75 text-[11px] leading-tight`}
                                    >
                                      {teamRow.formattedSupp}
                                    </td>
                                    <td className={`${TD_CLASS} pr-3 text-center`}>
                                      <BackingTriggerButton
                                        onClick={() =>
                                          onOpenBacking(toModalTarget(teamRow))
                                        }
                                        ariaLabel={`View backing games for ${teamRow.managerName} (${teamRow.seasonYear})`}
                                      />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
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
    </article>
  );
}
