"use client";

import { useEffect } from "react";
import {
  FANTASY_POSITIONS,
  type FantasyPosition,
  type NflFantasyPlayerContribution,
  type NflMatchupCardData,
} from "@/app/vffl/nfl-red-zone/mockData";

export interface FantasyBackupModalProps {
  matchup: NflMatchupCardData | null;
  onClose: () => void;
}

function groupPlayersByPosition(
  players: NflFantasyPlayerContribution[]
): Record<FantasyPosition, NflFantasyPlayerContribution[]> {
  const grouped: Record<FantasyPosition, NflFantasyPlayerContribution[]> = {
    QB: [],
    RB: [],
    WR: [],
    TE: [],
    "D/ST": [],
    K: [],
  };

  for (const player of players) {
    grouped[player.position].push(player);
  }

  for (const pos of FANTASY_POSITIONS) {
    grouped[pos].sort((a, b) => b.fantasyPoints - a.fantasyPoints);
  }

  return grouped;
}

function formatPts(val: number): string {
  return val.toFixed(2);
}

export default function FantasyBackupModal({
  matchup,
  onClose,
}: FantasyBackupModalProps) {
  useEffect(() => {
    if (!matchup) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [matchup, onClose]);

  if (!matchup) return null;

  const awayByPos = groupPlayersByPosition(matchup.awayPlayers);
  const homeByPos = groupPlayersByPosition(matchup.homePlayers);
  const awayLeadsTotal = matchup.awayFantasy.total > matchup.homeFantasy.total;
  const homeLeadsTotal = matchup.homeFantasy.total > matchup.awayFantasy.total;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fantasy-backup-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1040px] max-h-[90vh] overflow-y-auto rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_12px_48px_rgba(0,0,0,0.65)] flex flex-col gap-6"
        style={{
          backgroundColor: "var(--nav-background, var(--vfsn-surface))",
          color: "var(--nav-text, var(--vfsn-text))",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-70">
              Positional Fantasy Breakdown • {matchup.kickoffDisplay} •{" "}
              {matchup.venue}
            </span>
            <h2
              id="fantasy-backup-modal-title"
              className="text-xl font-black uppercase tracking-tight"
              style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
            >
              {matchup.awayTeam.shortDisplayName} @{" "}
              {matchup.homeTeam.shortDisplayName} — Fantasy Matchup
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg border border-[var(--vfsn-border)] flex items-center justify-center hover:opacity-80 transition-opacity cursor-pointer shrink-0"
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.25)",
              color: "var(--nav-text, var(--vfsn-text))",
            }}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </header>

        {/* Team Scoreboard Banner: Away (Left) vs Home (Right) */}
        <div
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 p-4 rounded-xl border border-[var(--vfsn-border)]"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
        >
          {/* Away Team (Left) */}
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex flex-col min-w-0">
                <span
                  className="text-base font-black uppercase tracking-tight truncate"
                  style={{
                    color: awayLeadsTotal
                      ? "var(--nav-highlight, var(--vfsn-accent-1))"
                      : "var(--nav-text, var(--vfsn-text))",
                  }}
                >
                  {matchup.awayTeam.shortDisplayName}
                </span>
                <span className="text-xs font-semibold opacity-70 truncate">
                  {matchup.awayTeam.location}
                </span>
              </div>
              {matchup.awayTeam.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={matchup.awayTeam.logoUrl}
                  alt={matchup.awayTeam.displayName}
                  className="w-10 h-10 object-contain shrink-0"
                />
              )}
            </div>
            <span
              className="text-2xl font-black tabular-nums shrink-0"
              style={{
                color: awayLeadsTotal
                  ? "var(--nav-highlight, var(--vfsn-accent-1))"
                  : "var(--nav-text, var(--vfsn-text))",
              }}
            >
              {formatPts(matchup.awayFantasy.total)}
            </span>
          </div>

          {/* Center VS Divider */}
          <div className="px-3 py-1 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.18em] opacity-75">
            VS
          </div>

          {/* Home Team (Right) */}
          <div className="flex items-center justify-between gap-3 min-w-0">
            <span
              className="text-2xl font-black tabular-nums shrink-0"
              style={{
                color: homeLeadsTotal
                  ? "var(--nav-highlight, var(--vfsn-accent-1))"
                  : "var(--nav-text, var(--vfsn-text))",
              }}
            >
              {formatPts(matchup.homeFantasy.total)}
            </span>
            <div className="flex items-center gap-3 min-w-0 justify-end">
              <div className="flex flex-col items-end min-w-0">
                <span
                  className="text-base font-black uppercase tracking-tight truncate"
                  style={{
                    color: homeLeadsTotal
                      ? "var(--nav-highlight, var(--vfsn-accent-1))"
                      : "var(--nav-text, var(--vfsn-text))",
                  }}
                >
                  {matchup.homeTeam.shortDisplayName}
                </span>
                <span className="text-xs font-semibold opacity-70 truncate">
                  {matchup.homeTeam.location}
                </span>
              </div>
              {matchup.homeTeam.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={matchup.homeTeam.logoUrl}
                  alt={matchup.homeTeam.displayName}
                  className="w-10 h-10 object-contain shrink-0"
                />
              )}
            </div>
          </div>
        </div>

        {/* Positional Comparison Table */}
        <div className="flex flex-col gap-3">
          {/* Column Headers */}
          <div className="grid grid-cols-[1fr_180px_1fr] gap-4 px-4 text-[11px] font-extrabold uppercase tracking-[0.14em] opacity-70">
            <span>{matchup.awayTeam.shortDisplayName} Contributors</span>
            <span className="text-center">Position Battle</span>
            <span className="text-right">
              {matchup.homeTeam.shortDisplayName} Contributors
            </span>
          </div>

          {FANTASY_POSITIONS.map((pos) => {
            const awayTotal = matchup.awayFantasy[pos];
            const homeTotal = matchup.homeFantasy[pos];
            const awayPlayers = awayByPos[pos];
            const homePlayers = homeByPos[pos];
            const diff = awayTotal - homeTotal;
            const winner: "AWAY" | "HOME" | "TIE" =
              Math.abs(diff) < 0.005 ? "TIE" : diff > 0 ? "AWAY" : "HOME";

            return (
              <div
                key={pos}
                className="grid grid-cols-[1fr_180px_1fr] gap-4 p-4 rounded-xl border border-[var(--vfsn-border)] items-start"
                style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
              >
                {/* Away Position Players (Left) */}
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--vfsn-border)]">
                    <span className="text-xs font-extrabold uppercase tracking-wider opacity-75">
                      {pos} Subtotal
                    </span>
                    <span
                      className="text-sm font-black tabular-nums"
                      style={{
                        color:
                          winner === "AWAY"
                            ? "var(--nav-highlight, var(--vfsn-accent-1))"
                            : "var(--nav-text, var(--vfsn-text))",
                      }}
                    >
                      {formatPts(awayTotal)}
                    </span>
                  </div>
                  {awayPlayers.length === 0 ? (
                    <span className="text-xs opacity-50 italic">
                      No contributors recorded
                    </span>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {awayPlayers.map((player) => (
                        <li
                          key={player.playerId}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold truncate">
                              {player.playerName}
                            </span>
                            {player.statSummary && (
                              <span className="text-[11px] opacity-65 truncate">
                                {player.statSummary}
                              </span>
                            )}
                          </div>
                          <span className="font-extrabold tabular-nums shrink-0">
                            {formatPts(player.fantasyPoints)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Center Position Battle Indicator */}
                <div className="flex flex-col items-center justify-center gap-1.5 pt-1 text-center">
                  <span
                    className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black uppercase tracking-[0.14em]"
                    style={{ backgroundColor: "rgba(0, 0, 0, 0.25)" }}
                  >
                    {pos}
                  </span>

                  {winner === "TIE" ? (
                    <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">
                      Even
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-0.5">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider"
                        style={{
                          backgroundColor:
                            "var(--nav-highlight, var(--vfsn-accent-1))",
                          color: "var(--nav-background, var(--vfsn-surface))",
                        }}
                      >
                        {winner === "AWAY" ? "◀ " : ""}
                        {winner === "AWAY"
                          ? matchup.awayTeam.abbrev
                          : matchup.homeTeam.abbrev}
                        {winner === "HOME" ? " ▶" : ""}
                      </span>
                      <span className="text-[11px] font-bold tabular-nums opacity-80">
                        +{formatPts(Math.abs(diff))}
                      </span>
                    </div>
                  )}
                </div>

                {/* Home Position Players (Right) */}
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--vfsn-border)]">
                    <span
                      className="text-sm font-black tabular-nums"
                      style={{
                        color:
                          winner === "HOME"
                            ? "var(--nav-highlight, var(--vfsn-accent-1))"
                            : "var(--nav-text, var(--vfsn-text))",
                      }}
                    >
                      {formatPts(homeTotal)}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider opacity-75">
                      {pos} Subtotal
                    </span>
                  </div>
                  {homePlayers.length === 0 ? (
                    <span className="text-xs opacity-50 italic text-right">
                      No contributors recorded
                    </span>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {homePlayers.map((player) => (
                        <li
                          key={player.playerId}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-extrabold tabular-nums shrink-0">
                            {formatPts(player.fantasyPoints)}
                          </span>
                          <div className="flex flex-col items-end min-w-0 text-right">
                            <span className="font-bold truncate">
                              {player.playerName}
                            </span>
                            {player.statSummary && (
                              <span className="text-[11px] opacity-65 truncate">
                                {player.statSummary}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
