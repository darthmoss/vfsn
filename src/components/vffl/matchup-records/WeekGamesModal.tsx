"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchWeekMatchups } from "@/app/vffl/records/matchups/actions";
import {
  SCOPE_OPTIONS,
  WINDOW_OPTIONS,
  type MatchupRecordKey,
  type MatchupRecordScope,
  type MatchupRecordWindow,
  type WeekMatchupGame,
} from "@/types/matchup-records";
import {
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

// Division 14 | Away 31 | Away Score 11 | vs 6 | Home Score 11 | Home 27 = 100
const GAME_COLS = [14, 31, 11, 6, 11, 27];
// Division 13 | Away 26 | Away Score 10 | vs 5 | Home Score 10 | Home 24 | Metric 12 = 100
const GAME_COLS_WITH_METRIC = [13, 26, 10, 5, 10, 24, 12];

const fmtScore = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Optional extra metric column for records whose value is derived from both scores. */
function getMetricColumn(
  recordKey?: MatchupRecordKey
): { label: string; format: (game: WeekMatchupGame) => string } | null {
  switch (recordKey) {
    case "highest_combined_score":
    case "lowest_combined_score":
      return {
        label: "Combined",
        format: (g) => fmtScore(g.awayScore + g.homeScore),
      };
    case "biggest_blowout":
    case "narrowest_win":
      return {
        label: "Margin",
        format: (g) => {
          const margin = Math.abs(g.awayScore - g.homeScore);
          return margin > 0 ? `+${fmtScore(margin)}` : fmtScore(0);
        },
      };
    case "largest_share_of_game":
      return {
        label: "Share",
        format: (g) => {
          const combined = g.awayScore + g.homeScore;
          if (combined <= 0) return "0.0%";
          return `${((Math.max(g.awayScore, g.homeScore) / combined) * 100).toFixed(1)}%`;
        },
      };
    default:
      return null;
  }
}

/** Rank games in the modal so the record-relevant matchup appears first. */
function sortGamesForRecord(
  games: WeekMatchupGame[],
  recordKey?: MatchupRecordKey
): WeekMatchupGame[] {
  if (!recordKey) return games;

  return [...games].sort((a, b) => {
    const aHigh = Math.max(a.awayScore, a.homeScore);
    const aLow = Math.min(a.awayScore, a.homeScore);
    const bHigh = Math.max(b.awayScore, b.homeScore);
    const bLow = Math.min(b.awayScore, b.homeScore);
    const aCombined = a.awayScore + a.homeScore;
    const bCombined = b.awayScore + b.homeScore;
    const aMargin = aHigh - aLow;
    const bMargin = bHigh - bLow;

    switch (recordKey) {
      case "highest_team_score":
        return bHigh - aHigh || bLow - aLow;
      case "lowest_team_score":
        return aLow - bLow || aHigh - bHigh;
      case "highest_combined_score":
        return bCombined - aCombined;
      case "lowest_combined_score":
        return aCombined - bCombined;
      case "biggest_blowout":
        return bMargin - aMargin;
      case "narrowest_win": {
        const aIsTie = aMargin === 0 ? 1 : 0;
        const bIsTie = bMargin === 0 ? 1 : 0;
        return aIsTie - bIsTie || aMargin - bMargin;
      }
      case "highest_score_in_loss": {
        const aIsTie = aMargin === 0 ? 1 : 0;
        const bIsTie = bMargin === 0 ? 1 : 0;
        return aIsTie - bIsTie || bLow - aLow;
      }
      case "lowest_score_in_win": {
        const aIsTie = aMargin === 0 ? 1 : 0;
        const bIsTie = bMargin === 0 ? 1 : 0;
        return aIsTie - bIsTie || aHigh - bHigh;
      }
      case "largest_share_of_game": {
        const aShare = aCombined > 0 ? aHigh / aCombined : 0;
        const bShare = bCombined > 0 ? bHigh / bCombined : 0;
        return bShare - aShare;
      }
      default:
        return 0;
    }
  });
}

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; games: WeekMatchupGame[] };

export interface WeekGamesModalProps {
  season: number;
  week: number;
  scope: MatchupRecordScope;
  window: MatchupRecordWindow;
  /** Record key used to sort games in the modal by the relevant metric. */
  recordKey?: MatchupRecordKey;
  /** Optional record title shown as the modal eyebrow (e.g. "Biggest Blowout"). */
  recordTitle?: string;
  onClose: () => void;
}

function TeamCell({
  team,
  manager,
  isWinner,
  align,
}: {
  team: string;
  manager: string;
  isWinner: boolean;
  align: "left" | "right";
}) {
  return (
    <div className={`flex flex-col min-w-0 ${align === "right" ? "items-end text-right" : ""}`}>
      <div className={`flex flex-row items-center gap-1.5 min-w-0 ${align === "right" ? "flex-row-reverse" : ""}`}>
        <span
          className="font-black truncate"
          style={{ color: isWinner ? HIGHLIGHT : TEXT }}
        >
          {team}
        </span>
        {isWinner && (
          <span
            className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-[0.1em] shrink-0"
            style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
          >
            W
          </span>
        )}
      </div>
      <span className="text-[11px] font-semibold opacity-70 truncate max-w-full">{manager}</span>
    </div>
  );
}

export default function WeekGamesModal({
  season,
  week,
  scope,
  window: recordWindow,
  recordKey,
  recordTitle,
  onClose,
}: WeekGamesModalProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Fetch games (state updates happen asynchronously in the promise callbacks)
  useEffect(() => {
    let cancelled = false;
    fetchWeekMatchups(season, week, scope, recordWindow)
      .then((games: WeekMatchupGame[]) => {
        if (!cancelled) setState({ status: "ready", games });
      })
      .catch((err: unknown) => {
        console.error("Failed to fetch week matchups:", err);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [season, week, scope, recordWindow, reloadToken]);

  // Escape-to-close, focus trap, scroll lock, focus restore
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const handleRetry = () => {
    setState({ status: "loading" });
    setReloadToken((t) => t + 1);
  };

  const sortedGames = useMemo(
    () => (state.status === "ready" ? sortGamesForRecord(state.games, recordKey) : []),
    [state, recordKey]
  );

  const metricCol = getMetricColumn(recordKey);
  const cols = metricCol ? GAME_COLS_WITH_METRIC : GAME_COLS;

  const scopeLabel = SCOPE_OPTIONS.find((o) => o.value === scope)?.label ?? "VFFL";
  const windowLabel = WINDOW_OPTIONS.find((o) => o.value === recordWindow)?.label ?? "";
  const titleId = `week-games-modal-title-${season}-${week}`;

  return (
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-6"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="config-card max-w-5xl w-full max-h-[88vh] flex flex-col rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_12px_48px_rgba(0,0,0,0.65)] overflow-hidden"
        style={CONFIG_CARD_STYLE}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--vfsn-border)] flex flex-row items-start justify-between gap-6 shrink-0">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-row items-center flex-wrap gap-2">
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-black tabular-nums"
                style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
              >
                {season}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold uppercase tracking-[0.11em] opacity-85"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                {scopeLabel} • {windowLabel}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              {recordTitle && (
                <span className="text-[11px] font-black uppercase tracking-[0.16em] opacity-65">
                  {recordTitle}
                </span>
              )}
              <h2
                id={titleId}
                className="text-2xl font-black uppercase tracking-tight leading-tight"
                style={{ color: HIGHLIGHT }}
              >
                Week {week} Head-to-Head Showdowns
              </h2>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close week games"
            className="w-9 h-9 rounded-lg border border-[var(--vfsn-border)] inline-flex items-center justify-center text-sm font-black transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0" aria-live="polite" aria-busy={state.status === "loading"}>
          {state.status === "loading" ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <span
                className="w-6 h-6 rounded-full border-2 animate-spin"
                style={{ borderColor: HIGHLIGHT, borderTopColor: "transparent" }}
              />
              <span className="text-xs font-black uppercase tracking-[0.16em] opacity-75">
                Loading Week {week} games...
              </span>
            </div>
          ) : state.status === "error" ? (
            <div className="py-16 flex flex-col items-center justify-center gap-4">
              <span className="text-sm font-bold opacity-80">
                Couldn&apos;t load the games for this week.
              </span>
              <button
                type="button"
                onClick={handleRetry}
                className="px-4 py-2 rounded-[8px] text-xs font-black uppercase tracking-[0.13em] cursor-pointer"
                style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
              >
                Retry
              </button>
            </div>
          ) : state.games.length === 0 ? (
            <p className="py-16 text-center text-sm font-bold opacity-70">
              No games found for Week {week}, {season}.
            </p>
          ) : (
            <div className="p-6">
              <div
                className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
                style={{ backgroundColor: INSET_BG }}
              >
                <table style={FIXED_TABLE_STYLE} className="text-xs">
                  <colgroup>
                    {cols.map((w, i) => (
                      <col key={i} style={{ width: `${w}%` }} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      <th className={`${TH_CLASS} text-left`}>Division</th>
                      <th className={`${TH_CLASS} text-left`}>Away</th>
                      <th className={`${TH_CLASS} text-right`}>Score</th>
                      <th className={TH_CLASS} aria-label="versus" />
                      <th className={`${TH_CLASS} text-left`}>Score</th>
                      <th className={`${TH_CLASS} text-right`}>Home</th>
                      {metricCol && (
                        <th className={`${TH_CLASS} text-right`}>{metricCol.label}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedGames.map((game, idx) => {
                      const awayWins = game.awayScore > game.homeScore;
                      const homeWins = game.homeScore > game.awayScore;
                      return (
                        <tr
                          key={`game-${game.season}-${game.week}-${game.awayTeam}-${game.homeTeam}-${idx}`}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className={TD_CLASS}>
                            <div className="flex flex-col min-w-0">
                              <span className="font-black uppercase tracking-[0.08em] truncate">
                                {shortDivision(game.division) ?? "—"}
                              </span>
                              {game.matchupType && (
                                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] opacity-55 truncate">
                                  {game.matchupType}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className={TD_CLASS}>
                            <TeamCell
                              team={game.awayTeam}
                              manager={game.awayManager}
                              isWinner={awayWins}
                              align="left"
                            />
                          </td>
                          <td
                            className={`${TD_CLASS} text-right text-sm font-black tabular-nums`}
                            style={{ color: awayWins ? HIGHLIGHT : TEXT, opacity: awayWins ? 1 : 0.8 }}
                          >
                            {fmtScore(game.awayScore)}
                          </td>
                          <td className={`${TD_CLASS} text-center text-[10px] font-black uppercase opacity-45`}>
                            @
                          </td>
                          <td
                            className={`${TD_CLASS} text-left text-sm font-black tabular-nums`}
                            style={{ color: homeWins ? HIGHLIGHT : TEXT, opacity: homeWins ? 1 : 0.8 }}
                          >
                            {fmtScore(game.homeScore)}
                          </td>
                          <td className={TD_CLASS}>
                            <TeamCell
                              team={game.homeTeam}
                              manager={game.homeManager}
                              isWinner={homeWins}
                              align="right"
                            />
                          </td>
                          {metricCol && (
                            <td
                              className={`${TD_CLASS} text-right text-sm font-black tabular-nums`}
                              style={{ color: HIGHLIGHT }}
                            >
                              {metricCol.format(game)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
