"use client";

import { useState } from "react";
import type {
  BackingModalPayload,
  PropLeaderEntry,
  WeeklyPropAwardCardData,
} from "@/types/hof-weekly-props";
import PropsBackingModal from "./PropsBackingModal";

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.3)";

export interface PropsAwardGridProps {
  cards: WeeklyPropAwardCardData[];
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

function PodiumSlot({
  rankLabel,
  entry,
  isFirst,
  onInspect,
}: {
  rankLabel: string;
  entry: PropLeaderEntry | null;
  isFirst: boolean;
  onInspect: (entry: PropLeaderEntry) => void;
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
      className={`rounded-[11px] border p-4 flex flex-col gap-2.5 transition-colors ${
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
            <span
              className={`font-black truncate leading-tight ${
                isFirst ? "text-base" : "text-sm"
              }`}
              style={{ color: isFirst ? HIGHLIGHT : TEXT }}
            >
              {entry.managerName}
            </span>
            <span className="text-[11px] font-semibold opacity-70 truncate">
              {entry.teamName}
            </span>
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
            ariaLabel={`View ${entry.managerName} all-time receipts`}
            onClick={() => onInspect(entry)}
          />
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-2 text-[11px] font-bold opacity-85">
        <span className="truncate">{entry.supplementalText}</span>
      </div>
    </div>
  );
}

export default function PropsAwardGrid({
  cards,
  scopeLabel,
}: PropsAwardGridProps) {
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
    card: WeeklyPropAwardCardData,
    entry: PropLeaderEntry,
    timeframeLabel: string
  ) => {
    setActiveModal({
      mode: "prop",
      title: card.award,
      subtitle: `${card.definition} · ${timeframeLabel}`,
      scopeLabel,
      entityLabel: `${entry.managerName} (${entry.teamName})`,
      isPlayerAward: card.isPlayerAward,
      receipts: entry.receipts,
    });
  };

  return (
    <>
      <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
        {cards.map((card) => (
          <section
            key={card.award}
            className={`${CARD_CLASS} w-full flex flex-col gap-5`}
            style={CARD_STYLE}
          >
            {/* Card Header */}
            <div className="flex flex-row items-start justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
              <div className="flex flex-col gap-1 min-w-0">
                <h2
                  className="text-xl font-black uppercase tracking-tight leading-none"
                  style={{ color: HIGHLIGHT }}
                >
                  {card.award}
                </h2>
                <p className="text-xs font-semibold opacity-75">
                  {card.definition}
                </p>
              </div>
              <span
                className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em] opacity-80 shrink-0"
                style={{ backgroundColor: INSET_BG }}
              >
                All-Time Podium
              </span>
            </div>

            {/* All-Time Podium: #1 Top Center, #2 Left, #3 Right */}
            <div className="w-full flex flex-col gap-4">
              <PodiumSlot
                rankLabel="#1"
                entry={card.podium.first}
                isFirst
                onInspect={(entry) => openModal(card, entry, "All-Time")}
              />
              <div className="w-full grid grid-cols-2 gap-4">
                <PodiumSlot
                  rankLabel="#2"
                  entry={card.podium.second}
                  isFirst={false}
                  onInspect={(entry) => openModal(card, entry, "All-Time")}
                />
                <PodiumSlot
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
                  Expand a season for full leaderboard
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
                    const rowKey = `${card.award}-${season.seasonYear}`;
                    const isExpanded = Boolean(expandedSeasons[rowKey]);
                    const leader = season.leader;

                    return (
                      <div
                        key={rowKey}
                        className="rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                        style={{ backgroundColor: INSET_BG }}
                      >
                        {/* Season #1 Leader Row */}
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
                              <span className="text-xs font-black truncate">
                                {leader.managerName}
                              </span>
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
                              ariaLabel={`View ${leader.managerName} ${season.seasonYear} receipts`}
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
                              aria-label={`${isExpanded ? "Collapse" : "Expand"} ${season.seasonYear} ${card.award} leaderboard`}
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

                        {/* Expanded Full Season Manager Leaderboard */}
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
                                    <span className="opacity-65">Manager</span>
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
                                    key={`${rowKey}-${entry.managerId}`}
                                    className="border-b border-[var(--vfsn-border)] last:border-b-0"
                                  >
                                    <td className="py-2 pr-2 font-black tabular-nums opacity-75 whitespace-nowrap">
                                      #{entry.rank}
                                    </td>
                                    <td className="py-2 px-2">
                                      <div className="flex flex-col min-w-0">
                                        <span
                                          className="font-bold truncate"
                                          style={{
                                            color:
                                              entry.rank === 1
                                                ? HIGHLIGHT
                                                : TEXT,
                                          }}
                                        >
                                          {entry.managerName}
                                        </span>
                                        <span className="text-[10px] opacity-65 truncate">
                                          {entry.teamName}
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
                                        ariaLabel={`View ${entry.managerName} ${season.seasonYear} receipts`}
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

      <PropsBackingModal
        payload={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
