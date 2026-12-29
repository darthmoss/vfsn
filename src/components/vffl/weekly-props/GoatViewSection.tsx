"use client";

import { useState } from "react";
import {
  formatScore,
  type BackingModalPayload,
  type GoatDonutChartData,
  type GoatLeaderEntry,
  type GoatNaturalPosition,
  type GoatPositionCardData,
  type GoatViewData,
} from "@/types/hof-weekly-props";
import PropsBackingModal from "./PropsBackingModal";

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.3)";

// Theme-derived donut slice palette (ZERO hardcoded hex values, high adjacent contrast)
const POSITION_SLICE_COLORS: Record<GoatNaturalPosition, string> = {
  QB: "var(--nav-highlight, var(--vfsn-accent-1))",
  RB: "var(--nav-text, var(--vfsn-text))",
  WR: "color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 58%, var(--vfsn-bg))",
  TE: "color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 52%, var(--nav-text, var(--vfsn-text)))",
  "D/ST":
    "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 56%, var(--vfsn-bg))",
  K: "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 32%, var(--vfsn-bg))",
};

export interface GoatViewSectionProps {
  goatView: GoatViewData;
  scopeLabel: string;
}

function InfoButton({
  ariaLabel,
  onClick,
}: {
  ariaLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title="View weekly receipts"
      className="w-7 h-7 rounded-full border border-[var(--vfsn-border)] inline-flex items-center justify-center text-xs font-black transition-all duration-150 hover:scale-105 cursor-pointer shrink-0"
      style={{
        backgroundColor: INSET_DEEP_BG,
        color: HIGHLIGHT,
      }}
    >
      i
    </button>
  );
}

function GoatPodiumSlot({
  rankLabel,
  entry,
  isFirst,
  onInspect,
}: {
  rankLabel: string;
  entry: GoatLeaderEntry | null;
  isFirst: boolean;
  onInspect: (entry: GoatLeaderEntry) => void;
}) {
  if (!entry) {
    return (
      <div
        className={`rounded-[11px] border border-[var(--vfsn-border)] p-4 flex items-center justify-center text-xs font-semibold opacity-55 ${
          isFirst ? "w-full max-w-[88%] mx-auto min-h-[108px]" : "min-h-[96px]"
        }`}
        style={{ backgroundColor: INSET_BG }}
      >
        No qualifier
      </div>
    );
  }

  return (
    <div
      className={`rounded-[11px] border p-4 flex flex-col gap-2.5 ${
        isFirst ? "w-full max-w-[88%] mx-auto" : "w-full"
      }`}
      style={{
        backgroundColor: isFirst ? INSET_DEEP_BG : INSET_BG,
        borderColor: isFirst ? HIGHLIGHT : "var(--vfsn-border)",
      }}
    >
      <div className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-row items-center gap-2.5 min-w-0">
          <span
            className="px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-[0.08em] shrink-0"
            style={{
              backgroundColor: isFirst ? HIGHLIGHT : INSET_DEEP_BG,
              color: isFirst ? SURFACE : HIGHLIGHT,
              border: isFirst ? "none" : "1px solid var(--vfsn-border)",
            }}
          >
            {rankLabel}
          </span>

          <div className="flex flex-col min-w-0">
            <div className="flex flex-row items-center gap-2 min-w-0">
              <span
                className={`font-black truncate leading-tight ${
                  isFirst ? "text-base" : "text-sm"
                }`}
                style={{ color: isFirst ? HIGHLIGHT : TEXT }}
              >
                {entry.playerName}
              </span>
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)] shrink-0"
                style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
              >
                {entry.playerPosition}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-row items-center gap-2 shrink-0">
          <div className="flex flex-col items-end leading-none">
            <span
              className={`font-black tabular-nums ${
                isFirst ? "text-2xl" : "text-xl"
              }`}
              style={{ color: HIGHLIGHT }}
            >
              {entry.count}
            </span>
            <span className="text-[9px] font-black uppercase tracking-[0.12em] opacity-60 mt-0.5">
              {entry.count === 1 ? "Win" : "Wins"}
            </span>
          </div>

          <InfoButton
            ariaLabel={`View ${entry.playerName} all-time GOAT receipts`}
            onClick={() => onInspect(entry)}
          />
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--vfsn-border)] text-[11px] font-bold opacity-85 truncate">
        {entry.supplementalText}
      </div>
    </div>
  );
}

function GoatDonutCard({
  chart,
  onInspect,
}: {
  chart: GoatDonutChartData;
  onInspect: (chart: GoatDonutChartData) => void;
}) {
  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const nonZeroSlices = chart.slices.filter((s) => s.count > 0);
  const segmentGap = nonZeroSlices.length > 1 ? 3.5 : 0;
  const arcs = nonZeroSlices.reduce<
    {
      position: GoatNaturalPosition;
      dashLength: number;
      visibleLength: number;
      dashOffset: number;
      color: string;
    }[]
  >((acc, slice) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.dashLength, 0);
    const dashLength =
      chart.totalCount > 0
        ? (slice.count / chart.totalCount) * circumference
        : 0;
    const visibleLength = Math.max(0, dashLength - segmentGap);
    acc.push({
      position: slice.position,
      dashLength,
      visibleLength,
      dashOffset: -prevUsed,
      color: POSITION_SLICE_COLORS[slice.position],
    });
    return acc;
  }, []);

  const isAllTime = chart.seasonYear === null;

  return (
    <section
      className={`${CARD_CLASS} w-full flex flex-col gap-5`}
      style={{
        ...CARD_STYLE,
        borderColor: isAllTime ? HIGHLIGHT : "var(--vfsn-border)",
      }}
    >
      <div className="flex flex-row items-center justify-between gap-3 pb-3 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-65">
            Positional Share
          </span>
          <h3
            className="text-lg font-black uppercase tracking-tight leading-none"
            style={{ color: HIGHLIGHT }}
          >
            {chart.label}
          </h3>
        </div>

        <div className="flex flex-row items-center gap-2 shrink-0">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-black tabular-nums"
            style={{
              backgroundColor: isAllTime ? HIGHLIGHT : INSET_DEEP_BG,
              color: isAllTime ? SURFACE : HIGHLIGHT,
              border: isAllTime ? "none" : "1px solid var(--vfsn-border)",
            }}
          >
            {chart.totalCount} Wks
          </span>
          <InfoButton
            ariaLabel={`View ${chart.label} positional share receipts`}
            onClick={() => onInspect(chart)}
          />
        </div>
      </div>

      {/* Pure SVG Donut + Legend */}
      <div className="flex flex-row items-center justify-between gap-5">
        <div className="relative w-[152px] h-[152px] shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={`${chart.label} positional share donut chart`}
          >
            {/* Base track */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="var(--vfsn-border)"
              strokeWidth={strokeWidth}
            />
            {arcs.map((arc) => (
              <circle
                key={arc.position}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${arc.visibleLength} ${circumference}`}
                strokeDashoffset={arc.dashOffset}
                strokeLinecap="butt"
              />
            ))}
          </svg>

          {/* Center Total */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span
              className="text-2xl font-black tabular-nums leading-none"
              style={{ color: HIGHLIGHT }}
            >
              {chart.totalCount}
            </span>
            <span className="text-[9px] font-black uppercase tracking-[0.14em] opacity-65 mt-1">
              GOATs
            </span>
          </div>
        </div>

        {/* Crisp Legend */}
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          {nonZeroSlices.map((slice) => (
            <div
              key={slice.position}
              className="flex flex-row items-center justify-between gap-2 text-xs"
            >
              <div className="flex flex-row items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{
                    backgroundColor: POSITION_SLICE_COLORS[slice.position],
                  }}
                />
                <span className="font-black tracking-[0.04em]">
                  {slice.position}
                </span>
              </div>
              <div className="flex flex-row items-center gap-2.5 tabular-nums shrink-0">
                <span className="text-[11px] font-bold opacity-75">
                  {slice.avgFpts !== null ? `${formatScore(slice.avgFpts)} avg` : "—"}
                </span>
                <span className="font-black w-5 text-right" style={{ color: HIGHLIGHT }}>
                  {slice.count}
                </span>
                <span className="text-[11px] font-semibold opacity-70 w-11 text-right">
                  {slice.percentage.toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function GoatViewSection({
  goatView,
  scopeLabel,
}: GoatViewSectionProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<
    Record<string, boolean>
  >({});
  const [activeModal, setActiveModal] = useState<BackingModalPayload | null>(
    null
  );

  const toggleSeason = (key: string) => {
    setExpandedSeasons((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openModal = (
    card: GoatPositionCardData,
    entry: GoatLeaderEntry,
    timeframeLabel: string
  ) => {
    setActiveModal({
      mode: "goat",
      title: `The GOAT — ${card.label}`,
      subtitle: `${card.subtitle} · ${timeframeLabel}`,
      scopeLabel,
      entityLabel: `${entry.playerName} (${entry.playerPosition})`,
      isPlayerAward: true,
      receipts: entry.receipts,
    });
  };

  const openDonutModal = (chart: GoatDonutChartData) => {
    setActiveModal({
      mode: "goat-share",
      title: "Positional Share — The GOAT Winners",
      subtitle: `Overall Weekly GOATs by Position · ${chart.label}`,
      scopeLabel,
      entityLabel: `${chart.totalCount} Total Weeks`,
      isPlayerAward: true,
      receipts: chart.receipts,
    });
  };

  return (
    <>
      <div className="w-full flex flex-col gap-10">
        {/* Section A: 7 Positional Podium Cards */}
        <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
          {goatView.positionCards.map((card) => (
            <section
              key={card.bucket}
              className={`${CARD_CLASS} w-full flex flex-col gap-6`}
              style={CARD_STYLE}
            >
              {/* Card Header */}
              <div className="flex flex-row items-start justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
                <div className="flex flex-col gap-1 min-w-0">
                  <h2
                    className="text-xl font-black uppercase tracking-tight leading-none"
                    style={{ color: HIGHLIGHT }}
                  >
                    {card.label}
                  </h2>
                  <p className="text-xs font-semibold opacity-75">
                    {card.subtitle}
                  </p>
                </div>
                <span
                  className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em] opacity-80 shrink-0"
                  style={{ backgroundColor: INSET_BG }}
                >
                  The GOAT
                </span>
              </div>

              {/* All-Time Podium */}
              <div className="w-full flex flex-col gap-4">
                <GoatPodiumSlot
                  rankLabel="#1"
                  entry={card.podium.first}
                  isFirst
                  onInspect={(entry) => openModal(card, entry, "All-Time")}
                />
                <div className="w-full grid grid-cols-2 gap-4">
                  <GoatPodiumSlot
                    rankLabel="#2"
                    entry={card.podium.second}
                    isFirst={false}
                    onInspect={(entry) => openModal(card, entry, "All-Time")}
                  />
                  <GoatPodiumSlot
                    rankLabel="#3"
                    entry={card.podium.third}
                    isFirst={false}
                    onInspect={(entry) => openModal(card, entry, "All-Time")}
                  />
                </div>
              </div>

              {/* Season-by-Season Table */}
              <div className="w-full flex flex-col gap-2.5 pt-4 border-t border-[var(--vfsn-border)]">
                <div className="flex flex-row items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-65">
                    Season-by-Season Leaders
                  </span>
                  <span className="text-[10px] font-bold opacity-55">
                    Expand a season for full player leaderboard
                  </span>
                </div>

                {card.seasons.length === 0 ? (
                  <div
                    className="rounded-[10px] border border-[var(--vfsn-border)] p-4 text-xs font-semibold opacity-65 text-center"
                    style={{ backgroundColor: INSET_BG }}
                  >
                    No seasonal records available.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {card.seasons.map((season) => {
                      const rowKey = `${card.bucket}-${season.seasonYear}`;
                      const isExpanded = Boolean(expandedSeasons[rowKey]);
                      const leader = season.leader;

                      return (
                        <div
                          key={rowKey}
                          className="rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                          style={{ backgroundColor: INSET_BG }}
                        >
                          <div className="px-3.5 py-2.5 flex flex-row items-center justify-between gap-3">
                            <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                              <span
                                className="px-2 py-0.5 rounded text-[11px] font-black tabular-nums shrink-0"
                                style={{
                                  backgroundColor: HIGHLIGHT,
                                  color: SURFACE,
                                }}
                              >
                                {season.seasonYear}
                              </span>

                              <div className="flex flex-col min-w-0">
                                <div className="flex flex-row items-center gap-2 min-w-0">
                                  <span className="text-xs font-black truncate">
                                    {leader.playerName}
                                  </span>
                                  <span
                                    className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)] shrink-0"
                                    style={{ backgroundColor: INSET_DEEP_BG }}
                                  >
                                    {leader.playerPosition}
                                  </span>
                                </div>
                                <span className="text-[11px] font-semibold opacity-70 truncate">
                                  {leader.supplementalText}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-row items-center gap-2.5 shrink-0">
                              <span
                                className="text-sm font-black tabular-nums"
                                style={{ color: HIGHLIGHT }}
                              >
                                {leader.count}
                              </span>

                              <InfoButton
                                ariaLabel={`View ${leader.playerName} ${season.seasonYear} receipts`}
                                onClick={() =>
                                  openModal(
                                    card,
                                    leader,
                                    `${season.seasonYear} Season`
                                  )
                                }
                              />

                              <button
                                type="button"
                                onClick={() => toggleSeason(rowKey)}
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${season.seasonYear} ${card.label} leaderboard`}
                                className="w-7 h-7 rounded-md border border-[var(--vfsn-border)] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                style={{
                                  backgroundColor: isExpanded
                                    ? HIGHLIGHT
                                    : INSET_DEEP_BG,
                                  color: isExpanded ? SURFACE : TEXT,
                                }}
                              >
                                <svg
                                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                                    isExpanded ? "rotate-180" : ""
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
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div
                              className="border-t border-[var(--vfsn-border)] px-3.5 py-2.5"
                              style={{ backgroundColor: INSET_DEEP_BG }}
                            >
                              <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                  <tr className="border-b border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em]">
                                    <th className="py-1.5 pr-2 whitespace-nowrap">
                                      <span className="opacity-65">Rank</span>
                                    </th>
                                    <th className="py-1.5 px-2 whitespace-nowrap">
                                      <span className="opacity-65">Player</span>
                                    </th>
                                    <th className="py-1.5 px-2 whitespace-nowrap">
                                      <span className="opacity-65">Stats</span>
                                    </th>
                                    <th className="py-1.5 px-2 text-right whitespace-nowrap">
                                      <span className="opacity-65">Wins</span>
                                    </th>
                                    <th className="py-1.5 pl-2 text-right whitespace-nowrap">
                                      <span className="opacity-65">Info</span>
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {season.entries.map((entry) => (
                                    <tr
                                      key={`${rowKey}-${entry.playerId}`}
                                      className="border-b border-[var(--vfsn-border)] last:border-b-0"
                                    >
                                      <td className="py-2 pr-2 font-black tabular-nums opacity-75 whitespace-nowrap">
                                        #{entry.rank}
                                      </td>
                                      <td className="py-2 px-2">
                                        <div className="flex flex-row items-center gap-2 min-w-0">
                                          <span
                                            className="font-bold truncate"
                                            style={{
                                              color:
                                                entry.rank === 1
                                                  ? HIGHLIGHT
                                                  : TEXT,
                                            }}
                                          >
                                            {entry.playerName}
                                          </span>
                                          <span
                                            className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)] shrink-0"
                                            style={{ backgroundColor: INSET_BG }}
                                          >
                                            {entry.playerPosition}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="py-2 px-2 text-[11px] font-semibold opacity-80">
                                        {entry.supplementalText}
                                      </td>
                                      <td
                                        className="py-2 px-2 text-right font-black tabular-nums whitespace-nowrap"
                                        style={{ color: HIGHLIGHT }}
                                      >
                                        {entry.count}
                                      </td>
                                      <td className="py-2 pl-2 text-right">
                                        <InfoButton
                                          ariaLabel={`View ${entry.playerName} ${season.seasonYear} receipts`}
                                          onClick={() =>
                                            openModal(
                                              card,
                                              entry,
                                              `${season.seasonYear} Season`
                                            )
                                          }
                                        />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>

        {/* Section B: Positional Breakdown Donut Charts */}
        <div className="w-full pt-8 border-t border-[var(--vfsn-border)] flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
              Positional Breakdown
            </span>
            <h2
              className="text-2xl font-black uppercase tracking-tight leading-none"
              style={{ color: HIGHLIGHT }}
            >
              Positional Share — The GOAT Winners
            </h2>
          </div>

          <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 items-start">
            {goatView.donuts.map((chart) => (
              <GoatDonutCard
                key={chart.key}
                chart={chart}
                onInspect={openDonutModal}
              />
            ))}
          </div>
        </div>
      </div>

      <PropsBackingModal
        payload={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
