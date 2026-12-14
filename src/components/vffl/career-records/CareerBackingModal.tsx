"use client";

import { Fragment, useEffect, useState } from "react";
import {
  fetchCareerSeasonGames,
  type CareerSeasonGameRow,
} from "@/app/vffl/career/actions";
import type {
  CareerLeaderboardRow,
  CareerRecordCardPayload,
  CareerRecordKey,
  CareerRecordScope,
  CareerRecordWindow,
  CareerSeasonBreakdownRow,
  PlayoffCardMode,
} from "@/lib/vffl/career-records-types";
import {
  CONFIG_CARD_STYLE,
  FIXED_TABLE_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SCOPE_OPTIONS,
  SURFACE,
  TD_CLASS,
  TEXT,
  TH_CLASS,
  WINDOW_OPTIONS,
  shortDivisionLabel,
} from "./styles";

interface CareerBackingModalProps {
  card: CareerRecordCardPayload;
  row: CareerLeaderboardRow;
  scope: CareerRecordScope;
  window: CareerRecordWindow;
  playoffMode: PlayoffCardMode;
  onClose: () => void;
}

type BreakdownVariant =
  | "h2h"
  | "all_play"
  | "median"
  | "blowout"
  | "narrow"
  | "scoring"
  | "playoffs"
  | "hardware"
  | "luck_schedule";

function getBreakdownVariant(recordKey: CareerRecordKey): BreakdownVariant {
  switch (recordKey) {
    case "career_wins":
    case "career_losses":
    case "best_win_pct":
      return "h2h";
    case "career_all_play_wins":
    case "career_all_play_losses":
    case "best_all_play_record":
      return "all_play";
    case "best_record_vs_median":
      return "median";
    case "blowout_wins":
      return "blowout";
    case "narrow_wins":
      return "narrow";
    case "career_points":
    case "high_score_weeks":
    case "top_half_consistency":
      return "scoring";
    case "playoff_wins":
    case "playoff_losses":
    case "playoff_points":
      return "playoffs";
    case "championships":
    case "championship_appearances":
    case "playoff_appearances":
    case "regular_season_titles":
    case "points_titles":
    case "all_play_titles":
      return "hardware";
    case "luckiest_career":
    case "unluckiest_career":
    case "hardest_career_schedule":
    case "easiest_career_schedule":
      return "luck_schedule";
  }
}

// Pure-percentage <colgroup> widths (every array sums to 100%, last 5% is expand chevron)
const VARIANT_COLS: Record<BreakdownVariant, number[]> = {
  // Season 8 | Div 7 | Team 24 | GP 8 | W-L-T 12 | Win% 10 | PF 13 | PA 13 | Exp 5 = 100
  h2h: [8, 7, 24, 8, 12, 10, 13, 13, 5],
  // Season 8 | Div 7 | Team 28 | GP 8 | AP W-L-T 15 | AP% 12 | PF 17 | Exp 5 = 100
  all_play: [8, 7, 28, 8, 15, 12, 17, 5],
  // Season 8 | Div 7 | Team 28 | GP 8 | Med W-L-T 15 | Med% 12 | PF 17 | Exp 5 = 100
  median: [8, 7, 28, 8, 15, 12, 17, 5],
  // Season 8 | Div 7 | Team 26 | GP 8 | 30+W 10 | 30+L 10 | H2H 12 | PF 14 | Exp 5 = 100
  blowout: [8, 7, 26, 8, 10, 10, 12, 14, 5],
  // Season 8 | Div 7 | Team 26 | GP 8 | <5W 10 | <5L 10 | H2H 12 | PF 14 | Exp 5 = 100
  narrow: [8, 7, 26, 8, 10, 10, 12, 14, 5],
  // Season 8 | Div 7 | Team 22 | GP 7 | PF 13 | PA 13 | HiWk 8 | TopH 8 | TopH% 9 | Exp 5 = 100
  scoring: [8, 7, 22, 7, 13, 13, 8, 8, 9, 5],
  // Season 8 | Div 7 | Team 28 | PO GP 9 | PO W-L-T 13 | PO PF 15 | PO PA 15 | Exp 5 = 100
  playoffs: [8, 7, 28, 9, 13, 15, 15, 5],
  // Season 8 | Div 7 | Team 25 | GP 8 | Hardware Badges 47 | Exp 5 = 100
  hardware: [8, 7, 25, 8, 47, 5],
  // Season 7 | Div 6 | Team 19 | GP 6 | ActW 8 | DesW 9 | Luck 10 | OppPts 11 | LgAvg 10 | SchedIdx 9 | Exp 5 = 100
  luck_schedule: [7, 6, 19, 6, 8, 9, 10, 11, 10, 9, 5],
};

const GAME_LOG_COLS = [7, 33, 12, 12, 12, 10, 14]; // = 100
const PLAYOFF_GAME_LOG_COLS = [7, 17, 32, 12, 12, 10, 10]; // = 100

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

function ResultBadge({ result }: { result: string | null }) {
  const isWin = result === "W";
  return (
    <span
      className="inline-flex items-center justify-center min-w-6 px-1.5 py-0.5 rounded border text-[10px] font-black tracking-wider"
      style={{
        backgroundColor: isWin ? HIGHLIGHT : INSET_BG,
        color: isWin ? SURFACE : TEXT,
        borderColor: isWin ? HIGHLIGHT : "var(--vfsn-border)",
        opacity: result === "T" ? 0.75 : 1,
      }}
    >
      {result ?? "—"}
    </span>
  );
}

function getContextLabel(variant: BreakdownVariant): string {
  switch (variant) {
    case "median":
      return "vs Median";
    case "all_play":
      return "All-Play";
    case "blowout":
      return "Margin";
    case "narrow":
      return "Margin";
    case "luck_schedule":
      return "Game Luck";
    case "scoring":
      return "Wk Rank";
    default:
      return "Wk Rank";
  }
}

function isHighlightedGame(
  recordKey: CareerRecordKey,
  variant: BreakdownVariant,
  g: CareerSeasonGameRow
): { highlighted: boolean; isPrimary: boolean } {
  if (variant === "blowout") {
    const win30 =
      Boolean(g.isBlowoutWin30) ||
      (g.result === "W" && g.margin !== null && g.margin >= 30);
    const loss30 =
      Boolean(g.isBlowoutLoss30) ||
      (g.result === "L" && g.margin !== null && g.margin <= -30);
    return { highlighted: win30 || loss30, isPrimary: win30 };
  }
  if (variant === "narrow") {
    const narrowWin =
      g.result === "W" && g.margin !== null && g.margin > 0 && g.margin < 5;
    const narrowLoss =
      g.result === "L" && g.margin !== null && g.margin < 0 && g.margin > -5;
    return { highlighted: narrowWin || narrowLoss, isPrimary: narrowWin };
  }
  if (recordKey === "high_score_weeks") {
    if (g.isHighScoreWeek) return { highlighted: true, isPrimary: true };
    if (g.isTopHalf) return { highlighted: true, isPrimary: false };
    return { highlighted: false, isPrimary: false };
  }
  if (recordKey === "top_half_consistency") {
    if (g.isTopHalf) return { highlighted: true, isPrimary: true };
    return { highlighted: false, isPrimary: false };
  }
  return { highlighted: false, isPrimary: false };
}

function renderContextValue(
  recordKey: CareerRecordKey,
  variant: BreakdownVariant,
  g: CareerSeasonGameRow
) {
  if (recordKey === "high_score_weeks") {
    if (g.isHighScoreWeek) {
      return (
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
          style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
        >
          #1 High Wk
        </span>
      );
    }
    if (g.isTopHalf) {
      return (
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
          style={{ backgroundColor: INSET_BG, color: TEXT }}
        >
          #{g.weeklyRank ?? "—"} Top-Half
        </span>
      );
    }
    return (
      <span className="opacity-55">
        {g.weeklyRank !== null ? `#${g.weeklyRank}` : "—"}
      </span>
    );
  }
  if (recordKey === "top_half_consistency") {
    if (g.isTopHalf) {
      return (
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
          style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
        >
          {g.isHighScoreWeek ? "#1 Top-Half" : `#${g.weeklyRank ?? "—"} Top-Half`}
        </span>
      );
    }
    return (
      <span className="opacity-55">
        {g.weeklyRank !== null ? `#${g.weeklyRank}` : "—"}
      </span>
    );
  }
  switch (variant) {
    case "blowout": {
      const win30 =
        Boolean(g.isBlowoutWin30) ||
        (g.result === "W" && g.margin !== null && g.margin >= 30);
      const loss30 =
        Boolean(g.isBlowoutLoss30) ||
        (g.result === "L" && g.margin !== null && g.margin <= -30);
      if (win30) {
        return (
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
            style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
          >
            30+ Win
          </span>
        );
      }
      if (loss30) {
        return (
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
            style={{ backgroundColor: INSET_BG, color: TEXT }}
          >
            30+ Loss
          </span>
        );
      }
      return <span className="opacity-40">—</span>;
    }
    case "narrow": {
      const narrowWin =
        g.result === "W" && g.margin !== null && g.margin > 0 && g.margin < 5;
      const narrowLoss =
        g.result === "L" && g.margin !== null && g.margin < 0 && g.margin > -5;
      if (narrowWin) {
        return (
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
            style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
          >
            &lt;5 Win
          </span>
        );
      }
      if (narrowLoss) {
        return (
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
            style={{ backgroundColor: INSET_BG, color: TEXT }}
          >
            &lt;5 Loss
          </span>
        );
      }
      return <span className="opacity-40">—</span>;
    }
    case "median": {
      const med = g.weeklyMedian !== null ? fmtPts(g.weeklyMedian) : "—";
      return g.vsMedianResult ? `${g.vsMedianResult} (${med})` : med;
    }
    case "all_play":
      return g.weeklyAllPlayWins !== null && g.weeklyAllPlayLosses !== null
        ? fmtWlt(
            g.weeklyAllPlayWins,
            g.weeklyAllPlayLosses,
            g.weeklyAllPlayTies ?? 0
          )
        : "—";
    case "luck_schedule":
      return g.gameLuck !== null ? fmtSigned(g.gameLuck) : "—";
    default:
      if (g.isHighScoreWeek) return `#1 High`;
      if (g.weeklyRank !== null) {
        return g.isTopHalf ? `#${g.weeklyRank} (Top)` : `#${g.weeklyRank}`;
      }
      return "—";
  }
}

function CloseIcon() {
  return (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
        d="M6 18L18 6M6 6l12 12"
      />
    </svg>
  );
}

function fmtPts(v: number | null | undefined): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtPct3(v: number | null | undefined): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  const s = v.toFixed(3);
  if (s.startsWith("0.")) return s.slice(1);
  if (s.startsWith("-0.")) return `-${s.slice(2)}`;
  return s;
}

function fmtSigned(v: number | null | undefined): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v).toFixed(2);
  if (v > 0) return `+${abs}`;
  if (v < 0) return `-${abs}`;
  return abs;
}

function fmtWlt(w: number, l: number, t: number): string {
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`;
}

function HardwareBadges({ s }: { s: CareerSeasonBreakdownRow }) {
  const badges: { label: string; highlight?: boolean }[] = [];
  if (s.isChampion) badges.push({ label: "Champion", highlight: true });
  if (s.isRunnerUp) badges.push({ label: "Runner-Up" });
  if (s.madePlayoffs) badges.push({ label: "Playoffs" });
  if (s.isRegularSeasonTitle) badges.push({ label: "Reg #1" });
  if (s.isPointsTitle) badges.push({ label: "Pts #1" });
  if (s.isAllPlayTitle) badges.push({ label: "AP #1" });

  if (badges.length === 0) {
    return <span className="opacity-45">—</span>;
  }

  return (
    <div className="flex flex-row flex-wrap gap-1.5">
      {badges.map((b) => (
        <span
          key={b.label}
          className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.08em] border"
          style={
            b.highlight
              ? {
                  backgroundColor: HIGHLIGHT,
                  borderColor: HIGHLIGHT,
                  color: SURFACE,
                }
              : {
                  backgroundColor: INSET_DEEP_BG,
                  borderColor: "var(--vfsn-border)",
                  color: TEXT,
                }
          }
        >
          {b.label}
        </span>
      ))}
    </div>
  );
}

export default function CareerBackingModal({
  card,
  row,
  scope,
  window: windowFilter,
  playoffMode,
  onClose,
}: CareerBackingModalProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<Set<string>>(
    () => new Set()
  );
  const [gamesBySeason, setGamesBySeason] = useState<
    Record<string, CareerSeasonGameRow[]>
  >({});
  const [loadingSeasons, setLoadingSeasons] = useState<Set<string>>(
    () => new Set()
  );
  const [errorSeasons, setErrorSeasons] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const variant = getBreakdownVariant(card.recordKey);
  const cols = VARIANT_COLS[variant];

  const toggleSeason = async (s: CareerSeasonBreakdownRow) => {
    if (variant === "playoffs" && s.playoffGames === 0) return;

    const key = `${s.seasonYear}-${s.leagueId}`;
    const willOpen = !expandedSeasons.has(key);

    setExpandedSeasons((prev) => {
      const next = new Set(prev);
      if (willOpen) next.add(key);
      else next.delete(key);
      return next;
    });

    if (!willOpen || gamesBySeason[key] || loadingSeasons.has(key)) return;

    setLoadingSeasons((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    try {
      const games = await fetchCareerSeasonGames({
        seasonYear: s.seasonYear,
        managerId: row.managerId,
        leagueId: s.leagueId,
        scope,
        window: windowFilter,
        category: card.category,
      });
      setGamesBySeason((prev) => ({ ...prev, [key]: games }));
    } catch {
      setErrorSeasons((prev) => ({
        ...prev,
        [key]: "Failed to load season game log.",
      }));
    } finally {
      setLoadingSeasons((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const scopeLabel =
    SCOPE_OPTIONS.find((s) => s.id === scope)?.label ?? "VFFL";
  const windowLabel = card.supportsWindow
    ? WINDOW_OPTIONS.find((w) => w.id === windowFilter)?.label ??
      "Regular Season"
    : "Full Season (Fixed)";

  const secondaryMetricLabel = card.supportsPlayoffMode
    ? "Per Game"
    : card.supportsAggregation
      ? "Avg / Season"
      : "Rate";
  const secondaryMetricValue = card.supportsPlayoffMode
    ? row.formattedPerGameValue
    : card.supportsAggregation
      ? row.formattedAvgValue
      : row.formattedValue;

  const activeModeTag =
    card.supportsPlayoffMode && playoffMode === "per_game"
      ? "Per Game Mode"
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="career-backing-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1200px] max-h-[88vh] rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
        style={CONFIG_CARD_STYLE}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="px-6 py-5 border-b border-[var(--vfsn-border)] flex flex-row items-start justify-between gap-4 shrink-0"
          style={{ backgroundColor: INSET_DEEP_BG }}
        >
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-row items-center gap-2 text-[11px] font-black uppercase tracking-[0.16em] opacity-70 flex-wrap">
              <span>{card.title}</span>
              <span aria-hidden="true">·</span>
              <span>{scopeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{windowLabel}</span>
              {activeModeTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: HIGHLIGHT }}>{activeModeTag}</span>
                </>
              )}
            </div>
            <h2
              id="career-backing-modal-title"
              className="text-2xl font-black tracking-tight leading-tight"
              style={{ color: HIGHLIGHT }}
            >
              {row.managerName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close backing modal"
            className="p-2 rounded-lg border border-[var(--vfsn-border)] transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            style={{ backgroundColor: INSET_BG, color: TEXT }}
          >
            <CloseIcon />
          </button>
        </div>

        {/* Career Total Summary Strip */}
        <div
          className="px-6 py-4 border-b border-[var(--vfsn-border)] grid grid-cols-4 gap-4 shrink-0"
          style={{ backgroundColor: INSET_BG }}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60">
              Career Total
            </span>
            <span
              className="text-xl font-black tabular-nums"
              style={{ color: HIGHLIGHT }}
            >
              {row.formattedTotalValue}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60">
              {secondaryMetricLabel}
            </span>
            <span className="text-xl font-black tabular-nums">
              {secondaryMetricValue}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60">
              {card.suppColumnLabel ?? "Experience"}
            </span>
            <span className="text-base font-bold tabular-nums pt-0.5">
              {card.suppColumnLabel && row.formattedTotalSupp
                ? row.formattedTotalSupp
                : `${row.totalSeasons} Seasons`}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60">
              {card.supportsPlayoffMode ? "Playoff Games" : "Seasons / Games"}
            </span>
            <span className="text-base font-bold tabular-nums pt-0.5">
              {card.supportsPlayoffMode
                ? `${row.playoffGamesPlayed} PO GP (${row.totalSeasons} Szn)`
                : `${row.totalSeasons} Szn · ${row.gamesPlayed} GP`}
            </span>
          </div>
        </div>

        {/* Season-by-Season Breakdown Table */}
        <div className="flex-1 overflow-y-auto p-6">
          <div
            className="w-full rounded-[10px] border border-[var(--vfsn-border)] overflow-x-auto"
            style={{ backgroundColor: INSET_BG }}
          >
            <table style={FIXED_TABLE_STYLE} className="border-collapse">
              <Colgroup cols={cols} />
              <thead>
                <tr style={{ backgroundColor: INSET_DEEP_BG }}>
                  <th className={`${TH_CLASS} text-left`}>Season</th>
                  <th className={`${TH_CLASS} text-left`}>Div</th>
                  <th className={`${TH_CLASS} text-left`}>Team Name</th>
                  <th className={`${TH_CLASS} text-center`}>
                    {variant === "playoffs" ? "PO GP" : "GP"}
                  </th>

                  {variant === "h2h" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>W-L-T</th>
                      <th className={`${TH_CLASS} text-right`}>Win %</th>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                      <th className={`${TH_CLASS} text-right`}>PA</th>
                    </>
                  )}

                  {variant === "all_play" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>AP W-L-T</th>
                      <th className={`${TH_CLASS} text-right`}>AP %</th>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                    </>
                  )}

                  {variant === "median" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>Med W-L-T</th>
                      <th className={`${TH_CLASS} text-right`}>vs Med %</th>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                    </>
                  )}

                  {variant === "blowout" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>30+ W</th>
                      <th className={`${TH_CLASS} text-right`}>30+ L</th>
                      <th className={`${TH_CLASS} text-right`}>H2H W-L</th>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                    </>
                  )}

                  {variant === "narrow" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>&lt;5 W</th>
                      <th className={`${TH_CLASS} text-right`}>&lt;5 L</th>
                      <th className={`${TH_CLASS} text-right`}>H2H W-L</th>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                    </>
                  )}

                  {variant === "scoring" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>PF</th>
                      <th className={`${TH_CLASS} text-right`}>PA</th>
                      <th className={`${TH_CLASS} text-right`}>High Wk</th>
                      <th className={`${TH_CLASS} text-right`}>Top-Half</th>
                      <th className={`${TH_CLASS} text-right`}>Top-Half %</th>
                    </>
                  )}

                  {variant === "playoffs" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>PO W-L-T</th>
                      <th className={`${TH_CLASS} text-right`}>PO PF</th>
                      <th className={`${TH_CLASS} text-right`}>PO PA</th>
                    </>
                  )}

                  {variant === "hardware" && (
                    <th className={`${TH_CLASS} text-left`}>Season Honors</th>
                  )}

                  {variant === "luck_schedule" && (
                    <>
                      <th className={`${TH_CLASS} text-right`}>Act W</th>
                      <th className={`${TH_CLASS} text-right`}>Des W</th>
                      <th className={`${TH_CLASS} text-right`}>Net Luck</th>
                      <th className={`${TH_CLASS} text-right`}>Opp Pts</th>
                      <th className={`${TH_CLASS} text-right`}>Lg Avg</th>
                      <th className={`${TH_CLASS} text-right`}>Sched Idx</th>
                    </>
                  )}
                  <th className={TH_CLASS} aria-label="Expand season" />
                </tr>
              </thead>

              <tbody>
                {row.seasonBreakdown.map((s) => {
                  const rowMuted =
                    variant === "playoffs" && s.playoffGames === 0;
                  const seasonKey = `${s.seasonYear}-${s.leagueId}`;
                  const canExpand = !(
                    variant === "playoffs" && s.playoffGames === 0
                  );
                  const isOpen = expandedSeasons.has(seasonKey);
                  const isLoading = loadingSeasons.has(seasonKey);
                  const errMsg = errorSeasons[seasonKey];
                  const games = gamesBySeason[seasonKey];

                  return (
                    <Fragment key={seasonKey}>
                    <tr
                      onClick={() => {
                        if (canExpand) void toggleSeason(s);
                      }}
                      className={`transition-colors ${
                        canExpand
                          ? "cursor-pointer hover:bg-white/[0.04]"
                          : ""
                      } ${rowMuted ? "opacity-50" : ""}`}
                    >
                      <td className={`${TD_CLASS} font-black tabular-nums`}>
                        {s.seasonYear}
                      </td>
                      <td className={`${TD_CLASS} opacity-80`}>
                        {shortDivisionLabel(s.leagueName)}
                      </td>
                      <td className={`${TD_CLASS} font-bold truncate`}>
                        {s.teamName || "—"}
                      </td>
                      <td className={`${TD_CLASS} text-center tabular-nums`}>
                        {variant === "playoffs"
                          ? s.playoffGames
                          : s.gamesPlayed}
                      </td>

                      {variant === "h2h" && (
                        <>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {fmtWlt(s.wins, s.losses, s.ties)}
                          </td>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {fmtPct3(s.winPct)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsFor)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {fmtPts(s.pointsAgainst)}
                          </td>
                        </>
                      )}

                      {variant === "all_play" && (
                        <>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {fmtWlt(
                              s.allPlayWins,
                              s.allPlayLosses,
                              s.allPlayTies
                            )}
                          </td>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {fmtPct3(s.allPlayWinPct)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsFor)}
                          </td>
                        </>
                      )}

                      {variant === "median" && (
                        <>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {fmtWlt(s.medianWins, s.medianLosses, s.medianTies)}
                          </td>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {fmtPct3(s.vsMedianPct)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsFor)}
                          </td>
                        </>
                      )}

                      {variant === "blowout" && (
                        <>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {s.blowoutWins30}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {s.blowoutLosses30}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtWlt(s.wins, s.losses, s.ties)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsFor)}
                          </td>
                        </>
                      )}

                      {variant === "narrow" && (
                        <>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {s.narrowWins5}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {s.narrowLosses5}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtWlt(s.wins, s.losses, s.ties)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsFor)}
                          </td>
                        </>
                      )}

                      {variant === "scoring" && (
                        <>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {fmtPts(s.pointsFor)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {fmtPts(s.pointsAgainst)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {s.highScoreWeeks}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {s.topHalfWeeks}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {s.topHalfPct.toFixed(1)}%
                          </td>
                        </>
                      )}

                      {variant === "playoffs" && (
                        <>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {s.playoffGames > 0
                              ? fmtWlt(
                                  s.playoffWins,
                                  s.playoffLosses,
                                  s.playoffTies
                                )
                              : "—"}
                          </td>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{
                              color: s.playoffGames > 0 ? HIGHLIGHT : TEXT,
                            }}
                          >
                            {s.playoffGames > 0
                              ? fmtPts(s.playoffPointsFor)
                              : "—"}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {s.playoffGames > 0
                              ? fmtPts(s.playoffPointsAgainst)
                              : "—"}
                          </td>
                        </>
                      )}

                      {variant === "hardware" && (
                        <td className={TD_CLASS}>
                          <HardwareBadges s={s} />
                        </td>
                      )}

                      {variant === "luck_schedule" && (
                        <>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {s.actualWins}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {s.deservedWins.toFixed(2)}
                          </td>
                          <td
                            className={`${TD_CLASS} text-right tabular-nums font-black`}
                            style={{ color: HIGHLIGHT }}
                          >
                            {fmtSigned(s.luckScore)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums`}>
                            {fmtPts(s.pointsAgainst)}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                            {s.seasonLeagueAvgPpg !== null
                              ? fmtPts(s.seasonLeagueAvgPpg)
                              : "—"}
                          </td>
                          <td className={`${TD_CLASS} text-right tabular-nums font-bold`}>
                            {s.scheduleIndex !== null
                              ? fmtPts(s.scheduleIndex)
                              : "—"}
                          </td>
                        </>
                      )}

                      <td className={`${TD_CLASS} text-center`}>
                        {canExpand ? (
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-label={
                              isOpen
                                ? `Hide ${s.seasonYear} game log`
                                : `Show ${s.seasonYear} game log`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleSeason(s);
                            }}
                            className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[var(--vfsn-border)] cursor-pointer transition-opacity hover:opacity-100"
                            style={{
                              backgroundColor: INSET_DEEP_BG,
                              color: HIGHLIGHT,
                            }}
                          >
                            <ChevronIcon open={isOpen} />
                          </button>
                        ) : (
                          <span className="opacity-35">—</span>
                        )}
                      </td>
                    </tr>

                    {isOpen && (
                      <tr>
                        <td
                          colSpan={cols.length}
                          className="p-0 border-b border-[var(--vfsn-border)]"
                          style={{ backgroundColor: INSET_DEEP_BG }}
                        >
                          {isLoading ? (
                            <div className="px-6 py-4 text-xs font-semibold opacity-65">
                              Loading {s.seasonYear} results...
                            </div>
                          ) : errMsg ? (
                            <div className="px-6 py-4 text-xs font-semibold opacity-75">
                              {errMsg}
                            </div>
                          ) : !games || games.length === 0 ? (
                            <div className="px-6 py-4 text-xs font-semibold opacity-60">
                              No game results found for {s.seasonYear}.
                            </div>
                          ) : variant === "playoffs" ? (
                            <table style={FIXED_TABLE_STYLE} className="text-xs">
                              <colgroup>
                                {PLAYOFF_GAME_LOG_COLS.map((w, idx) => (
                                  <col key={idx} style={{ width: `${w}%` }} />
                                ))}
                              </colgroup>
                              <thead>
                                <tr>
                                  <th className={`${TH_CLASS} pl-6 text-left`}>Wk</th>
                                  <th className={`${TH_CLASS} text-left`}>Round</th>
                                  <th className={`${TH_CLASS} text-left`}>Opponent</th>
                                  <th className={`${TH_CLASS} text-right`}>PF</th>
                                  <th className={`${TH_CLASS} text-right`}>PA</th>
                                  <th className={`${TH_CLASS} text-right`}>Margin</th>
                                  <th className={`${TH_CLASS} pr-6 text-center`}>Res</th>
                                </tr>
                              </thead>
                              <tbody>
                                {games.map((g) => (
                                  <tr
                                    key={`${seasonKey}-wk-${g.week}`}
                                    className="transition-colors hover:bg-white/[0.03]"
                                  >
                                    <td className={`${TD_CLASS} pl-6 font-black tabular-nums opacity-80`}>
                                      W{g.week}
                                    </td>
                                    <td className={`${TD_CLASS} font-bold opacity-85 truncate`}>
                                      {g.matchupType ?? "Playoffs"}
                                    </td>
                                    <td className={TD_CLASS}>
                                      <div className="flex flex-col min-w-0">
                                        <span className="font-bold truncate">
                                          {g.opponentManagerName ?? "Unknown"}
                                        </span>
                                        {g.opponentTeamName && (
                                          <span className="text-[10px] opacity-60 truncate">
                                            {g.opponentTeamName}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td
                                      className={`${TD_CLASS} text-right font-black tabular-nums`}
                                      style={
                                        g.result === "W"
                                          ? { color: HIGHLIGHT }
                                          : undefined
                                      }
                                    >
                                      {fmtPts(g.pointsFor)}
                                    </td>
                                    <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                                      {fmtPts(g.pointsAgainst)}
                                    </td>
                                    <td className={`${TD_CLASS} text-right font-bold tabular-nums`}>
                                      {fmtSigned(g.margin)}
                                    </td>
                                    <td className={`${TD_CLASS} pr-6 text-center`}>
                                      <ResultBadge result={g.result} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <table style={FIXED_TABLE_STYLE} className="text-xs">
                              <colgroup>
                                {GAME_LOG_COLS.map((w, idx) => (
                                  <col key={idx} style={{ width: `${w}%` }} />
                                ))}
                              </colgroup>
                              <thead>
                                <tr>
                                  <th className={`${TH_CLASS} pl-6 text-left`}>Wk</th>
                                  <th className={`${TH_CLASS} text-left`}>Opponent</th>
                                  <th className={`${TH_CLASS} text-right`}>PF</th>
                                  <th className={`${TH_CLASS} text-right`}>PA</th>
                                  <th className={`${TH_CLASS} text-right`}>Margin</th>
                                  <th className={`${TH_CLASS} text-center`}>Res</th>
                                  <th className={`${TH_CLASS} pr-6 text-right`}>
                                    {getContextLabel(variant)}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {games.map((g) => {
                                  const { highlighted, isPrimary } =
                                    isHighlightedGame(card.recordKey, variant, g);
                                  return (
                                  <tr
                                    key={`${seasonKey}-wk-${g.week}`}
                                    className="transition-colors hover:bg-white/[0.03]"
                                    style={
                                      highlighted
                                        ? {
                                            backgroundColor: isPrimary
                                              ? `color-mix(in srgb, ${HIGHLIGHT} 12%, transparent)`
                                              : "rgba(255, 255, 255, 0.04)",
                                          }
                                        : undefined
                                    }
                                  >
                                    <td className={`${TD_CLASS} pl-6 font-black tabular-nums opacity-80`}>
                                      W{g.week}
                                    </td>
                                    <td className={TD_CLASS}>
                                      <div className="flex flex-col min-w-0">
                                        <span className="font-bold truncate">
                                          {g.opponentManagerName ?? "Unknown"}
                                        </span>
                                        {g.opponentTeamName && (
                                          <span className="text-[10px] opacity-60 truncate">
                                            {g.opponentTeamName}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td
                                      className={`${TD_CLASS} text-right font-black tabular-nums`}
                                      style={
                                        g.result === "W"
                                          ? { color: HIGHLIGHT }
                                          : undefined
                                      }
                                    >
                                      {fmtPts(g.pointsFor)}
                                    </td>
                                    <td className={`${TD_CLASS} text-right tabular-nums opacity-80`}>
                                      {fmtPts(g.pointsAgainst)}
                                    </td>
                                    <td
                                      className={`${TD_CLASS} text-right font-bold tabular-nums`}
                                      style={
                                        highlighted && isPrimary
                                          ? { color: HIGHLIGHT }
                                          : undefined
                                      }
                                    >
                                      {fmtSigned(g.margin)}
                                    </td>
                                    <td className={`${TD_CLASS} text-center`}>
                                      <ResultBadge result={g.result} />
                                    </td>
                                    <td className={`${TD_CLASS} pr-6 text-right font-semibold tabular-nums`}>
                                      {renderContextValue(card.recordKey, variant, g)}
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
      </div>
    </div>
  );
}
