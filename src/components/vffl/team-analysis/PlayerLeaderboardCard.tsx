"use client";

import { Fragment, useMemo, useState } from "react";
import { ExpandButton } from "@/components/vffl/manager-profiles/ui";
import type { TeamPlayerSeasonRow } from "@/app/vffl/team-analysis/mockData";
import {
  CANONICAL_POSITIONS,
  normalizePosition,
  type CanonicalPosition,
  type PrunedPlayerWeeklyRow,
} from "@/app/vffl/team-analysis/statConfig";
import PlayerHighlightDrawer from "./PlayerHighlightDrawer";
import {
  ACCENT,
  CARD_CLASS,
  CARD_STYLE,
  FIXED_TABLE_STYLE,
  INSET_BG,
  INSET_DEEP_BG,
  SERIES_SECONDARY,
  SURFACE,
  TEXT,
  fmtFpts,
  fmtRank,
  fmtSignedFpts,
} from "./theme";

type RosterScope = "STARTERS" | "ALL";

interface PlayerLeaderboardCardProps {
  playerSeasonRows: TeamPlayerSeasonRow[];
  playerWeeklyRows: PrunedPlayerWeeklyRow[];
  completedWeeks?: number[];
}

// Pure % colgroup summing strictly to 100%:
// Rank 7 | NFL 8 | Player 29 | GP 8 | Actual vs Proj 26 | Avg/G 10 | +/- 7 | Expand 5 = 100%
const COL_WIDTHS = [7, 8, 29, 8, 26, 10, 7, 5] as const;
const COL_COUNT = COL_WIDTHS.length;

function shortAcqLabel(acq: string | null | undefined): string | null {
  if (!acq) return null;
  if (acq === "Free Agents") return "FA";
  return acq;
}

export default function PlayerLeaderboardCard({
  playerSeasonRows,
  playerWeeklyRows,
  completedWeeks = [],
}: PlayerLeaderboardCardProps) {
  const [scope, setScope] = useState<RosterScope>("STARTERS");
  const [expandedPlayerId, setExpandedPlayerId] = useState<number | null>(null);

  const { groupedByPosition, maxBarFpts } = useMemo(() => {
    const filtered = playerSeasonRows.filter(
      (r) => (r.scope ?? "STARTERS").toUpperCase() === scope
    );

    let maxVal = 1;
    for (const r of filtered) {
      maxVal = Math.max(maxVal, r.actualFpts ?? 0, r.projFpts ?? 0);
    }

    const groups: { pos: CanonicalPosition; rows: TeamPlayerSeasonRow[] }[] = [];
    for (const pos of CANONICAL_POSITIONS) {
      const posRows = filtered
        .filter((r) => normalizePosition(r.position) === pos)
        .sort(
          (a, b) =>
            (b.actualFpts ?? 0) - (a.actualFpts ?? 0) ||
            (a.playerName ?? "").localeCompare(b.playerName ?? "")
        );
      if (posRows.length > 0) {
        groups.push({ pos, rows: posRows });
      }
    }
    return { groupedByPosition: groups, maxBarFpts: maxVal };
  }, [playerSeasonRows, scope]);

  const weeklyByPlayer = useMemo(() => {
    const map = new Map<number, PrunedPlayerWeeklyRow[]>();
    for (const r of playerWeeklyRows) {
      if (r.playerId === null) continue;
      if (scope === "STARTERS" && !r.isStarter) continue;
      const list = map.get(r.playerId);
      if (list) list.push(r);
      else map.set(r.playerId, [r]);
    }
    return map;
  }, [playerWeeklyRows, scope]);

  const toggleExpand = (playerId: number | null) => {
    if (playerId === null) return;
    setExpandedPlayerId((prev) => (prev === playerId ? null : playerId));
  };

  return (
    <section
      aria-label="Player Leaderboard"
      className={`${CARD_CLASS} w-full flex flex-col gap-5`}
      style={CARD_STYLE}
    >
      {/* Header + Starters / All Roster Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <h2
          className="text-lg font-black uppercase tracking-[0.1em] m-0"
          style={{ color: ACCENT }}
        >
          Player Leaderboard
        </h2>

        <div
          role="group"
          aria-label="Roster scope"
          className="inline-flex items-center rounded-xl border border-[var(--vfsn-border)] p-1 gap-1"
          style={{ backgroundColor: INSET_BG }}
        >
          {(
            [
              { key: "STARTERS", label: "Starters" },
              { key: "ALL", label: "All Roster" },
            ] as const
          ).map((opt) => {
            const isActive = scope === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setScope(opt.key)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
                style={
                  isActive
                    ? { backgroundColor: ACCENT, color: SURFACE }
                    : { color: TEXT, opacity: 0.8 }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Fixed-Layout Leaderboard Table */}
      <div className="w-full overflow-x-auto rounded-xl border border-[var(--vfsn-border)]">
        <table
          style={FIXED_TABLE_STYLE}
          className="w-full text-left border-collapse text-sm"
        >
          <colgroup>
            {COL_WIDTHS.map((w, idx) => (
              <col key={idx} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr
              className="border-b border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.15em]"
              style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
            >
              <th className="py-3 px-2 text-center">Rank</th>
              <th className="py-3 px-2 text-center">NFL</th>
              <th className="py-3 px-3 text-left">Player</th>
              <th className="py-3 px-2 text-center">GP</th>
              <th className="py-3 px-3 text-left">Actual vs. Projected</th>
              <th className="py-3 px-3 text-right">Avg / G</th>
              <th className="py-3 px-2 text-right">+/-</th>
              <th className="py-3 px-2 text-right" aria-label="Expand" />
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--vfsn-border)]">
            {groupedByPosition.length === 0 ? (
              <tr style={{ backgroundColor: INSET_BG }}>
                <td
                  colSpan={COL_COUNT}
                  className="py-8 px-4 text-center text-sm font-semibold opacity-65"
                >
                  No players found for this roster view.
                </td>
              </tr>
            ) : (
              groupedByPosition.map(({ pos, rows }) => (
                <Fragment key={`pos-group-${pos}`}>
                  {/* Position Group Banner Row */}
                  <tr style={{ backgroundColor: INSET_DEEP_BG }}>
                    <td
                      colSpan={COL_COUNT}
                      className="py-2 px-3 text-xs font-black uppercase tracking-[0.18em]"
                      style={{ color: ACCENT }}
                    >
                      {pos}
                    </td>
                  </tr>

                  {rows.map((player, idx) => {
                    const pid = player.playerId;
                    const isOpen = pid !== null && expandedPlayerId === pid;
                    const rankNum = idx + 1;
                    const diff = player.fptsDiff ?? 0;
                    const acq = shortAcqLabel(player.acquisitionType);

                    return (
                      <Fragment key={`${scope}-${pos}-${pid ?? idx}`}>
                        <tr
                          onClick={() => toggleExpand(pid)}
                          className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                          style={{
                            backgroundColor: isOpen ? INSET_DEEP_BG : INSET_BG,
                          }}
                        >
                          <td className="py-3 px-2 text-center font-extrabold tabular-nums opacity-75">
                            {fmtRank(rankNum)}
                          </td>
                          <td className="py-3 px-2 text-center text-xs font-extrabold uppercase tracking-wider opacity-80">
                            {player.nflAbbrev ?? "FA"}
                          </td>
                          <td className="py-3 px-3 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="font-black truncate"
                                style={
                                  rankNum === 1 ? { color: ACCENT } : undefined
                                }
                              >
                                {player.playerName ?? "Unknown Player"}
                              </span>
                              {acq && (
                                <span
                                  className="shrink-0 px-1.5 py-0.5 rounded border border-[var(--vfsn-border)] text-[9px] font-extrabold uppercase tracking-[0.12em] opacity-75"
                                  style={{ backgroundColor: SURFACE }}
                                >
                                  {acq}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center font-bold tabular-nums opacity-85">
                            {player.games ?? 0}
                          </td>
                          <td className="py-2.5 px-3">
                            {(() => {
                              const act = Math.max(0, player.actualFpts ?? 0);
                              const proj = Math.max(0, player.projFpts ?? 0);
                              const actPct = Math.min(100, (act / maxBarFpts) * 100);
                              const projPct = Math.min(100, (proj / maxBarFpts) * 100);
                              return (
                                <div
                                  className="w-full flex flex-col gap-1.5"
                                  title={`Actual: ${fmtFpts(player.actualFpts)} | Projected: ${fmtFpts(player.projFpts)}`}
                                >
                                  <div
                                    className="relative w-full h-5 border-l"
                                    style={{ borderColor: "var(--vfsn-border)" }}
                                  >
                                    {/* Projected (taller backdrop bar with border, flat at 0 baseline) */}
                                    <div
                                      className="absolute inset-y-0 left-0 rounded-r-[5px] border transition-all duration-300"
                                      style={{
                                        width: `${projPct}%`,
                                        backgroundColor: SERIES_SECONDARY,
                                        opacity: 0.45,
                                        borderColor: "var(--vfsn-border)",
                                      }}
                                    />
                                    {/* Actual (narrower centered foreground bar) */}
                                    <div
                                      className="absolute top-1/2 -translate-y-1/2 left-0 h-2.5 rounded-r-[4px] transition-all duration-300"
                                      style={{
                                        width: `${actPct}%`,
                                        backgroundColor: ACCENT,
                                      }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums leading-none">
                                    <span
                                      className="font-black"
                                      style={{ color: ACCENT }}
                                    >
                                      {fmtFpts(player.actualFpts)}
                                    </span>
                                    <span className="text-[10px] font-bold opacity-70">
                                      Proj {fmtFpts(player.projFpts)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums">
                            {fmtFpts(player.avgActualFpts)}
                          </td>
                          <td
                            className="py-3 px-2 text-right text-xs font-extrabold tabular-nums"
                            style={
                              diff > 0.005
                                ? { color: ACCENT }
                                : { opacity: 0.78 }
                            }
                          >
                            {fmtSignedFpts(diff)}
                          </td>
                          <td className="py-3 px-2 text-right">
                            <ExpandButton
                              open={isOpen}
                              label={`Toggle weekly highlights for ${player.playerName ?? "player"}`}
                            />
                          </td>
                        </tr>

                        {isOpen && pid !== null && (
                          <tr>
                            <td colSpan={COL_COUNT} className="p-0">
                              <PlayerHighlightDrawer
                                key={`highlight-${pid}-${scope}`}
                                player={player}
                                weeklyRows={weeklyByPlayer.get(pid) ?? []}
                                allWeeks={completedWeeks}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
