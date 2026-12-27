"use client";

import { useState } from "react";
import type {
  HofLeagueFilter,
  HofRecordCardData,
  HofRowEntry,
  RecordGrain,
} from "@/types/hof-players-lineups";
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
  mixHighlight,
  shortDivision,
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
      title="View backing receipts"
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

function formatWhenTag(
  entry: HofRowEntry,
  grain: RecordGrain,
  showDivisionTag: boolean
): string | null {
  const parts: string[] = [];
  if (grain === "game" && entry.seasonYear !== undefined && entry.week !== undefined) {
    parts.push(`${entry.seasonYear} · Wk ${entry.week}`);
  } else if (grain === "game" && entry.week !== undefined) {
    parts.push(`Wk ${entry.week}`);
  } else if (entry.seasonYear !== undefined) {
    parts.push(String(entry.seasonYear));
  }
  const divTag = showDivisionTag ? shortDivision(entry.division) : null;
  if (divTag) parts.push(divTag);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function EntityIdentity({
  entry,
  grain,
  showDivisionTag,
  size,
  hideSeasonInTag = false,
  hideTeamAndManager = false,
}: {
  entry: HofRowEntry;
  grain: RecordGrain;
  showDivisionTag: boolean;
  size: "hero" | "podium" | "row";
  hideSeasonInTag?: boolean;
  hideTeamAndManager?: boolean;
}) {
  const isPlayer = entry.entityType === "player";
  const divTag = showDivisionTag ? shortDivision(entry.division) : null;

  let whenTag: string | null = null;
  if (hideSeasonInTag) {
    const parts: string[] = [];
    if (grain === "game" && entry.week !== undefined) parts.push(`Wk ${entry.week}`);
    if (divTag) parts.push(divTag);
    whenTag = parts.length > 0 ? parts.join(" · ") : null;
  } else {
    whenTag = formatWhenTag(entry, grain, showDivisionTag);
  }

  const titleClass =
    size === "hero"
      ? "text-base font-black tracking-tight truncate"
      : size === "podium"
        ? "text-sm font-black tracking-tight truncate"
        : "text-xs font-black tracking-tight truncate";

  const subClass =
    size === "hero"
      ? "text-xs font-semibold opacity-80 truncate"
      : "text-[11px] font-semibold opacity-75 truncate";

  if (isPlayer) {
    return (
      <div className="min-w-0 flex flex-col gap-0.5">
        <div className="flex flex-row items-center gap-1.5 min-w-0 flex-wrap">
          <span className={titleClass}>{entry.playerName ?? "Unknown Player"}</span>
          {entry.position && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)] shrink-0 leading-none"
              style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
            >
              {entry.position}
            </span>
          )}
          {entry.nflTeam && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-[0.08em] border border-[var(--vfsn-border)] opacity-85 shrink-0 leading-none"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              {entry.nflTeam}
            </span>
          )}
        </div>
        {(!hideTeamAndManager || whenTag) && (
          <div className="flex flex-row items-center gap-1.5 min-w-0 flex-wrap">
            {!hideTeamAndManager && (
              <>
                <span className={subClass}>{entry.teamName}</span>
                <span className="text-[11px] opacity-45" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] font-bold opacity-75 truncate">
                  {entry.managerName}
                </span>
              </>
            )}
            {whenTag && (
              <>
                {!hideTeamAndManager && (
                  <span className="text-[11px] opacity-45" aria-hidden="true">
                    ·
                  </span>
                )}
                <span className="text-[11px] font-bold tabular-nums opacity-65 shrink-0">
                  {whenTag}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 flex flex-col gap-0.5">
      <span className={titleClass}>{entry.teamName}</span>
      <div className="flex flex-row items-center gap-1.5 min-w-0 flex-wrap">
        <span className={subClass}>{entry.managerName}</span>
        {whenTag && (
          <>
            <span className="text-[11px] opacity-45" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] font-bold tabular-nums opacity-65 shrink-0">
              {whenTag}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

interface PodiumSlotProps {
  entry: HofRowEntry;
  grain: RecordGrain;
  isFirst: boolean;
  showDivisionTag: boolean;
  hideTeamAndManager?: boolean;
  onInspect: (entry: HofRowEntry) => void;
}

function PodiumSlot({
  entry,
  grain,
  isFirst,
  showDivisionTag,
  hideTeamAndManager = false,
  onInspect,
}: PodiumSlotProps) {
  const showSupp = hasSupplemental(entry.supplementalText);
  const whenBadge = formatWhenTag(entry, grain, showDivisionTag);
  const subjectName =
    entry.entityType === "player"
      ? entry.playerName ?? entry.teamName
      : entry.teamName;
  const infoAria = `Inspect backing details for #${entry.rank} ${subjectName}`;

  if (isFirst) {
    return (
      <div
        className="w-full rounded-[11px] border p-5 flex flex-col gap-3"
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
            {whenBadge && (
              <span
                className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black tabular-nums tracking-[0.06em] truncate"
                style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
              >
                {whenBadge}
              </span>
            )}
          </div>
          <InfoButton prominent onClick={() => onInspect(entry)} ariaLabel={infoAria} />
        </div>

        <div className="flex flex-row items-center justify-between gap-4">
          <EntityIdentity
            entry={entry}
            grain={grain}
            showDivisionTag={false}
            size="hero"
            hideSeasonInTag
            hideTeamAndManager={hideTeamAndManager}
          />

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
          {whenBadge && (
            <span
              className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-bold tabular-nums opacity-90 truncate"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              {whenBadge}
            </span>
          )}
        </div>
        <InfoButton onClick={() => onInspect(entry)} ariaLabel={infoAria} />
      </div>

      <div className="flex flex-row items-end justify-between gap-3">
        <EntityIdentity
          entry={entry}
          grain={grain}
          showDivisionTag={false}
          size="podium"
          hideSeasonInTag
          hideTeamAndManager={hideTeamAndManager}
        />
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

function ExpandedEntryRow({
  entry,
  grain,
  showDivisionTag,
  hideSeasonInTag,
  hideTeamAndManager = false,
  emphasize,
  onInspect,
}: {
  entry: HofRowEntry;
  grain: RecordGrain;
  showDivisionTag: boolean;
  hideSeasonInTag: boolean;
  hideTeamAndManager?: boolean;
  emphasize: boolean;
  onInspect: (entry: HofRowEntry) => void;
}) {
  const showSupp = hasSupplemental(entry.supplementalText);
  const subjectName =
    entry.entityType === "player"
      ? entry.playerName ?? entry.teamName
      : entry.teamName;

  return (
    <div className="px-3.5 py-2.5 border-t border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-3 transition-colors hover:bg-white/[0.04]">
      <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
        <span
          className="w-7 text-center text-[11px] font-black tabular-nums shrink-0"
          style={emphasize ? { color: HIGHLIGHT } : { opacity: 0.7 }}
        >
          #{entry.rank}
        </span>
        <EntityIdentity
          entry={entry}
          grain={grain}
          showDivisionTag={showDivisionTag}
          size="row"
          hideSeasonInTag={hideSeasonInTag}
          hideTeamAndManager={hideTeamAndManager}
        />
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
          onClick={() => onInspect(entry)}
          ariaLabel={`Inspect backing details for #${entry.rank} ${subjectName}`}
        />
      </div>
    </div>
  );
}

export interface HofRecordCardProps {
  card: HofRecordCardData;
  league: HofLeagueFilter;
  onInspect: (entry: HofRowEntry, cardTitle: string) => void;
}

export default function HofRecordCard({
  card,
  league,
  onInspect,
}: HofRecordCardProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<Set<number>>(new Set());
  const [careerDrawerOpen, setCareerDrawerOpen] = useState(false);

  const showDivisionTag = league === "vffl";
  const hideTeamAndManager =
    card.recordKey === "most_career_season_points" ||
    card.recordKey === "league_workhorses";

  const toggleSeason = (seasonYear: number) => {
    setExpandedSeasons((prev) => {
      const next = new Set(prev);
      if (next.has(seasonYear)) next.delete(seasonYear);
      else next.add(seasonYear);
      return next;
    });
  };

  const [firstPlace, secondPlace, thirdPlace] = card.podium;
  const hasPodium = Boolean(firstPlace || secondPlace || thirdPlace);
  const seasons = card.seasons ?? [];
  const allTimeTop20 = card.allTimeTop20 ?? [];
  const isEmpty =
    !hasPodium &&
    (card.grain === "career" ? allTimeTop20.length === 0 : seasons.length === 0);

  const handleInspect = (entry: HofRowEntry) => onInspect(entry, card.title);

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
        <span
          className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em] shrink-0"
          style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
        >
          {grainLabel(card.grain)}
        </span>
      </div>

      {isEmpty ? (
        <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-1.5">
          <p className="text-sm font-bold opacity-65">
            No records match the selected filters.
          </p>
          <p className="text-xs font-medium opacity-50">
            Try broadening the Manager, NFL, Position, or Window filter above.
          </p>
        </div>
      ) : (
        <>
          {/* 2. The Podium (#1 full-width top; #2 left & #3 right below) */}
          {hasPodium && (
            <div className="w-full flex flex-col gap-3">
              {firstPlace && (
                <PodiumSlot
                  entry={firstPlace}
                  grain={card.grain}
                  isFirst
                  showDivisionTag={showDivisionTag}
                  hideTeamAndManager={hideTeamAndManager}
                  onInspect={handleInspect}
                />
              )}
              {(secondPlace || thirdPlace) && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                  {secondPlace ? (
                    <PodiumSlot
                      entry={secondPlace}
                      grain={card.grain}
                      isFirst={false}
                      showDivisionTag={showDivisionTag}
                      hideTeamAndManager={hideTeamAndManager}
                      onInspect={handleInspect}
                    />
                  ) : (
                    <div />
                  )}
                  {thirdPlace ? (
                    <PodiumSlot
                      entry={thirdPlace}
                      grain={card.grain}
                      isFirst={false}
                      showDivisionTag={showDivisionTag}
                      hideTeamAndManager={hideTeamAndManager}
                      onInspect={handleInspect}
                    />
                  ) : (
                    <div />
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3A. Career Grain: Expandable All-Time Top 20 Drawer */}
          {card.grain === "career" && allTimeTop20.length > 0 && (
            <div className="w-full flex flex-col pt-1 border-t border-[var(--vfsn-border)]">
              <div
                className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                style={{ backgroundColor: INSET_BG }}
              >
                <button
                  type="button"
                  aria-expanded={careerDrawerOpen}
                  aria-controls={`${card.recordKey}-career-top20`}
                  onClick={() => setCareerDrawerOpen((prev) => !prev)}
                  className="w-full px-4 py-3 flex flex-row items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex flex-row items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-[0.15em]">
                      All-Time Top {allTimeTop20.length}
                    </span>
                    <span className="text-[10px] font-bold opacity-55">
                      ({careerDrawerOpen ? "Hide" : "Expand"})
                    </span>
                  </div>
                  <span
                    className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)]"
                    style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                  >
                    <ChevronIcon open={careerDrawerOpen} />
                  </span>
                </button>

                {careerDrawerOpen && (
                  <div
                    id={`${card.recordKey}-career-top20`}
                    style={{ backgroundColor: INSET_DEEP_BG }}
                  >
                    {allTimeTop20.map((entry) => (
                      <ExpandedEntryRow
                        key={`${card.recordKey}-career-${entry.rank}-${entry.backingKey}`}
                        entry={entry}
                        grain={card.grain}
                        showDivisionTag={showDivisionTag}
                        hideSeasonInTag={false}
                        hideTeamAndManager={hideTeamAndManager}
                        emphasize={entry.rank <= 3}
                        onInspect={handleInspect}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3B. Season & Game Grains: Season-by-Season #1s with Expandable Yearly Top 20 */}
          {card.grain !== "career" && seasons.length > 0 && (
            <div className="w-full flex flex-col gap-2 pt-2 border-t border-[var(--vfsn-border)]">
              <div className="flex flex-row items-center justify-between gap-4 px-1">
                <span className="text-[11px] font-black uppercase tracking-[0.16em] opacity-70">
                  Season-by-Season Leaders
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-45">
                  Expand for Top 20
                </span>
              </div>

              <div
                className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                style={{ backgroundColor: INSET_BG }}
              >
                {seasons.map((seasonGroup, seasonIdx) => {
                  const isOpen = expandedSeasons.has(seasonGroup.seasonYear);
                  const leader = seasonGroup.leader;
                  const showSupp = hasSupplemental(leader.supplementalText);
                  const detailId = `${card.recordKey}-season-${seasonGroup.seasonYear}`;
                  const leaderSubject =
                    leader.entityType === "player"
                      ? leader.playerName ?? leader.teamName
                      : leader.teamName;

                  return (
                    <div
                      key={`${card.recordKey}-season-${seasonGroup.seasonYear}`}
                      className={
                        seasonIdx > 0 ? "border-t border-[var(--vfsn-border)]" : ""
                      }
                    >
                      {/* Season #1 Leader Row */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={isOpen}
                        aria-controls={detailId}
                        onClick={() => toggleSeason(seasonGroup.seasonYear)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleSeason(seasonGroup.seasonYear);
                          }
                        }}
                        className="px-3.5 py-3 flex flex-row items-center justify-between gap-3 cursor-pointer transition-colors hover:bg-white/[0.04]"
                      >
                        <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                          <span
                            className="w-11 text-xs font-black tabular-nums shrink-0"
                            style={{ color: HIGHLIGHT }}
                          >
                            {seasonGroup.seasonYear}
                          </span>
                          <EntityIdentity
                            entry={leader}
                            grain={card.grain}
                            showDivisionTag={showDivisionTag}
                            size="row"
                            hideSeasonInTag
                          />
                        </div>

                        <div className="flex flex-row items-center gap-2.5 shrink-0">
                          <div className="flex flex-col items-end text-right">
                            <span
                              className="text-sm font-black tabular-nums leading-tight"
                              style={{ color: HIGHLIGHT }}
                            >
                              {leader.primaryFormatted}
                            </span>
                            {showSupp && (
                              <span className="text-[10px] font-bold opacity-70 tabular-nums leading-tight mt-0.5">
                                {leader.supplementalText}
                              </span>
                            )}
                          </div>

                          <InfoButton
                            onClick={() => handleInspect(leader)}
                            ariaLabel={`Inspect ${seasonGroup.seasonYear} #1 ${leaderSubject}`}
                          />

                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={detailId}
                            aria-label={`${isOpen ? "Collapse" : "Expand"} ${seasonGroup.seasonYear} Top 20`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSeason(seasonGroup.seasonYear);
                            }}
                            className="inline-flex w-7 h-7 items-center justify-center rounded-md border border-[var(--vfsn-border)] cursor-pointer shrink-0"
                            style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                          >
                            <ChevronIcon open={isOpen} />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Top 20 for this Season */}
                      {isOpen && (
                        <div
                          id={detailId}
                          style={{ backgroundColor: INSET_DEEP_BG }}
                        >
                          {seasonGroup.top20.length === 0 ? (
                            <p className="py-4 text-center text-[11px] font-bold opacity-60">
                              No additional entries for {seasonGroup.seasonYear}.
                            </p>
                          ) : (
                            seasonGroup.top20.map((entry) => (
                              <ExpandedEntryRow
                                key={`${card.recordKey}-${seasonGroup.seasonYear}-${entry.rank}-${entry.backingKey}`}
                                entry={entry}
                                grain={card.grain}
                                showDivisionTag={showDivisionTag}
                                hideSeasonInTag
                                emphasize={entry.rank === 1}
                                onInspect={handleInspect}
                              />
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </article>
  );
}
