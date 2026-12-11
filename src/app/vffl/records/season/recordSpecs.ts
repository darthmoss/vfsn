import type { CSSProperties } from "react";
import type {
  RecordCategoryTab,
  SeasonRecordsBaseRow,
} from "./mockData";

// -----------------------------------------------------------------------------
// Theme Tokens (ZERO hardcoded hex values)
// -----------------------------------------------------------------------------
export const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
export const SURFACE = "var(--nav-background, var(--vfsn-surface))";
export const TEXT = "var(--nav-text, var(--vfsn-text))";
export const BORDER = "var(--vfsn-border)";
export const INSET_BG = "rgba(0, 0, 0, 0.22)";
export const INSET_DEEP_BG = "rgba(0, 0, 0, 0.32)";

export const CONFIG_CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

export const CONFIG_CARD_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  color: TEXT,
};

export const FIXED_TABLE_STYLE: CSSProperties = {
  tableLayout: "fixed",
  width: "100%",
};

export const TH_CLASS =
  "px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.14em] opacity-65 border-b border-[var(--vfsn-border)]";

export const TD_CLASS =
  "px-3 py-2.5 border-b border-[var(--vfsn-border)]";

// -----------------------------------------------------------------------------
// VFFL Formatting Helpers
// -----------------------------------------------------------------------------
const TWO_DECIMALS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

const ONE_DECIMAL: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

export function isNum(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Comma-formatted 2-decimal number (no redundant FPTS suffix). */
export function fmtPts(v: number | null | undefined): string {
  return isNum(v) ? v.toLocaleString("en-US", TWO_DECIMALS) : "—";
}

/** Signed 2-decimal margin/differential (`+28.45` / `-12.10`). */
export function fmtSignedPts(v: number | null | undefined): string {
  if (!isNum(v)) return "—";
  const abs = Math.abs(v).toLocaleString("en-US", TWO_DECIMALS);
  if (v > 0) return `+${abs}`;
  if (v < 0) return `-${abs}`;
  return abs;
}

/** Baseball-style 3-decimal rate (`.786`, `1.000`, `.000`). */
export function fmtPct3(v: number | null | undefined): string {
  if (!isNum(v)) return "—";
  const s = v.toFixed(3);
  if (s.startsWith("0.")) return s.slice(1);
  if (s.startsWith("-0.")) return `-${s.slice(2)}`;
  return s;
}

/** W-L when ties === 0 (`13-1`), W-L-T when ties > 0 (`10-3-1`). */
export function fmtRecord(
  w: number | null | undefined,
  l: number | null | undefined,
  t?: number | null | undefined
): string {
  if (!isNum(w) && !isNum(l)) return "—";
  const wins = w ?? 0;
  const losses = l ?? 0;
  const ties = t ?? 0;
  return ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

/** Signed luck score (`+3.85`, `-3.62`, or 3 decimals `+0.222`). */
export function fmtLuck(v: number | null | undefined, digits = 2): string {
  if (!isNum(v)) return "—";
  const abs = Math.abs(v).toFixed(digits);
  if (v > 0) return `+${abs}`;
  if (v < 0) return `-${abs}`;
  return abs;
}

export function fmtCount(v: number | null | undefined): string {
  return isNum(v) ? v.toLocaleString("en-US") : "—";
}

function fmtActualVsDeserved(
  actualWins: number | null | undefined,
  deservedWins: number | null | undefined
): string {
  const act = isNum(actualWins)
    ? actualWins.toLocaleString("en-US", ONE_DECIMAL)
    : "—";
  const exp = isNum(deservedWins)
    ? deservedWins.toLocaleString("en-US", TWO_DECIMALS)
    : "—";
  return `${act} W / ${exp} Exp`;
}

// -----------------------------------------------------------------------------
// Record Identifiers & Serializable Payloads
// -----------------------------------------------------------------------------
export type RecordKey =
  // Tab 1: Best Seasons (9)
  | "most_wins"
  | "best_win_pct"
  | "most_points"
  | "best_vs_median"
  | "best_all_play"
  | "most_all_play_wins"
  | "best_point_diff"
  | "most_high_score_weeks"
  | "most_consistent"
  // Tab 2: Lowlights (4)
  | "most_all_play_losses"
  | "most_losses"
  | "fewest_points"
  | "most_blowout_losses"
  // Tab 3: Luck & Schedule (4)
  | "luckiest_season"
  | "unluckiest_season"
  | "toughest_schedule"
  | "easiest_schedule";

export interface RankedRecordEntry {
  entryKey: string;
  rank: number;
  managerId: number;
  managerName: string;
  teamName: string;
  seasonYear: number;
  leagueId: number | null;
  leagueName: string | null;
  gamesPlayed: number;
  formattedValue: string;
  formattedSupp: string;
  seasonLeagueAvgPpg: number | null;
}

export interface PodiumRecordEntry extends RankedRecordEntry {
  slot: 1 | 2 | 3;
}

export interface YearlyLeaderGroup {
  seasonYear: number;
  leader: RankedRecordEntry;
  tiedLeadersCount: number;
  isPartialSeason: boolean;
  rows: RankedRecordEntry[];
}

export interface RecordCardPayload {
  recordKey: RecordKey;
  tab: RecordCategoryTab;
  title: string;
  subtitle: string;
  valueColumnLabel: string;
  suppColumnLabel: string;
  interactiveSuppHint?: boolean;
  podium: PodiumRecordEntry[];
  yearlyLeaders: YearlyLeaderGroup[];
}

export interface BackingModalTarget {
  recordKey: RecordKey;
  recordTitle: string;
  recordSubtitle: string;
  valueColumnLabel: string;
  suppColumnLabel: string;
  rank: number;
  managerId: number;
  managerName: string;
  teamName: string;
  seasonYear: number;
  leagueId: number | null;
  leagueName: string | null;
  formattedValue: string;
  formattedSupp: string;
  seasonLeagueAvgPpg: number | null;
}

// -----------------------------------------------------------------------------
// 17 Single-Season Record Specifications
// -----------------------------------------------------------------------------
interface RecordSpec {
  recordKey: RecordKey;
  tab: RecordCategoryTab;
  title: string;
  subtitle: string;
  valueColumnLabel: string;
  suppColumnLabel: string;
  interactiveSuppHint?: boolean;
  getPrimaryMetric: (r: SeasonRecordsBaseRow) => number | null;
  compare: (a: SeasonRecordsBaseRow, b: SeasonRecordsBaseRow) => number;
  formatValue: (r: SeasonRecordsBaseRow) => string;
  formatSupp: (r: SeasonRecordsBaseRow) => string;
}

function cmpDesc(
  a: number | null | undefined,
  b: number | null | undefined
): number {
  const av = isNum(a) ? a : Number.NEGATIVE_INFINITY;
  const bv = isNum(b) ? b : Number.NEGATIVE_INFINITY;
  return bv - av;
}

function cmpAsc(
  a: number | null | undefined,
  b: number | null | undefined
): number {
  const av = isNum(a) ? a : Number.POSITIVE_INFINITY;
  const bv = isNum(b) ? b : Number.POSITIVE_INFINITY;
  return av - bv;
}

function fallbackIdentityTiebreak(
  a: SeasonRecordsBaseRow,
  b: SeasonRecordsBaseRow
): number {
  return (
    cmpDesc(a.seasonYear, b.seasonYear) ||
    (a.managerName ?? "").localeCompare(b.managerName ?? "") ||
    (a.teamName ?? "").localeCompare(b.teamName ?? "")
  );
}

export const SEASON_RECORD_SPECS: RecordSpec[] = [
  // ===========================================================================
  // TAB 1: BEST SEASONS (9)
  // ===========================================================================
  {
    recordKey: "most_wins",
    tab: "best",
    title: "Most Wins",
    subtitle: "Most H2H wins",
    valueColumnLabel: "Wins",
    suppColumnLabel: "Record",
    getPrimaryMetric: (r) => r.wins,
    compare: (a, b) =>
      cmpDesc(a.wins, b.wins) ||
      cmpDesc(a.winPct, b.winPct) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.wins),
    formatSupp: (r) => fmtRecord(r.wins, r.losses, r.ties),
  },
  {
    recordKey: "best_win_pct",
    tab: "best",
    title: "Best Win %",
    subtitle: "Best H2H win %",
    valueColumnLabel: "Win %",
    suppColumnLabel: "Record",
    getPrimaryMetric: (r) => r.winPct,
    compare: (a, b) =>
      cmpDesc(a.winPct, b.winPct) ||
      cmpDesc(a.wins, b.wins) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPct3(r.winPct),
    formatSupp: (r) => fmtRecord(r.wins, r.losses, r.ties),
  },
  {
    recordKey: "most_points",
    tab: "best",
    title: "Most Points",
    subtitle: "Most actual FPTS",
    valueColumnLabel: "Points",
    suppColumnLabel: "Avg / Gm",
    getPrimaryMetric: (r) => r.pointsFor,
    compare: (a, b) =>
      cmpDesc(a.pointsFor, b.pointsFor) ||
      cmpDesc(a.avgPf, b.avgPf) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPts(r.pointsFor),
    formatSupp: (r) => `${fmtPts(r.avgPf)} PPG`,
  },
  {
    recordKey: "best_vs_median",
    tab: "best",
    title: "Best vs the Median",
    subtitle: "Team score compared to scoped weekly median",
    valueColumnLabel: "vs Med %",
    suppColumnLabel: "vs Median",
    getPrimaryMetric: (r) => r.vsMedianPct,
    compare: (a, b) =>
      cmpDesc(a.vsMedianPct, b.vsMedianPct) ||
      cmpDesc(a.medianWins, b.medianWins) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPct3(r.vsMedianPct),
    formatSupp: (r) =>
      `${fmtRecord(r.medianWins, r.medianLosses, r.medianTies)} vs Med`,
  },
  {
    recordKey: "best_all_play",
    tab: "best",
    title: "Best All-Play",
    subtitle: "Best all-play win %",
    valueColumnLabel: "All-Play %",
    suppColumnLabel: "All-Play",
    getPrimaryMetric: (r) => r.allPlayWinPct,
    compare: (a, b) =>
      cmpDesc(a.allPlayWinPct, b.allPlayWinPct) ||
      cmpDesc(a.allPlayWins, b.allPlayWins) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPct3(r.allPlayWinPct),
    formatSupp: (r) =>
      fmtRecord(r.allPlayWins, r.allPlayLosses, r.allPlayTies),
  },
  {
    recordKey: "most_all_play_wins",
    tab: "best",
    title: "Most All-Play Wins",
    subtitle: "Most all-play wins",
    valueColumnLabel: "AP Wins",
    suppColumnLabel: "All-Play",
    getPrimaryMetric: (r) => r.allPlayWins,
    compare: (a, b) =>
      cmpDesc(a.allPlayWins, b.allPlayWins) ||
      cmpDesc(a.allPlayWinPct, b.allPlayWinPct) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.allPlayWins),
    formatSupp: (r) =>
      fmtRecord(r.allPlayWins, r.allPlayLosses, r.allPlayTies),
  },
  {
    recordKey: "best_point_diff",
    tab: "best",
    title: "Best Point Differential",
    subtitle: "Average scoring margin",
    valueColumnLabel: "Avg Margin",
    suppColumnLabel: "PF / PA",
    getPrimaryMetric: (r) => r.avgPointDiff,
    compare: (a, b) =>
      cmpDesc(a.avgPointDiff, b.avgPointDiff) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtSignedPts(r.avgPointDiff),
    formatSupp: (r) => `${fmtPts(r.pointsFor)} / ${fmtPts(r.pointsAgainst)}`,
  },
  {
    recordKey: "most_high_score_weeks",
    tab: "best",
    title: "Most High Score Weeks",
    subtitle: "# of times holder was the highest scoring team",
    valueColumnLabel: "#1 Weeks",
    suppColumnLabel: "Game Log",
    interactiveSuppHint: true,
    getPrimaryMetric: (r) => r.highScoreWeeks,
    compare: (a, b) =>
      cmpDesc(a.highScoreWeeks, b.highScoreWeeks) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.highScoreWeeks),
    formatSupp: () => "Click magnifying glass for high-score games",
  },
  {
    recordKey: "most_consistent",
    tab: "best",
    title: "Most Consistent Season",
    subtitle: "Team points for in the top-half",
    valueColumnLabel: "Top-Half %",
    suppColumnLabel: "Top / Bot",
    getPrimaryMetric: (r) => r.topHalfPct,
    compare: (a, b) =>
      cmpDesc(a.topHalfPct, b.topHalfPct) ||
      cmpDesc(a.topHalfWeeks, b.topHalfWeeks) ||
      cmpDesc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPct3(r.topHalfPct),
    formatSupp: (r) =>
      `${fmtCount(r.topHalfWeeks)} Top / ${fmtCount(r.bottomHalfWeeks)} Bot`,
  },

  // ===========================================================================
  // TAB 2: LOWLIGHTS (4)
  // ===========================================================================
  {
    recordKey: "most_all_play_losses",
    tab: "lowlights",
    title: "Most All-Play Losses",
    subtitle: "Most All-Play losses",
    valueColumnLabel: "AP Losses",
    suppColumnLabel: "All-Play",
    getPrimaryMetric: (r) => r.allPlayLosses,
    compare: (a, b) =>
      cmpDesc(a.allPlayLosses, b.allPlayLosses) ||
      cmpAsc(a.allPlayWinPct, b.allPlayWinPct) ||
      cmpAsc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.allPlayLosses),
    formatSupp: (r) =>
      fmtRecord(r.allPlayWins, r.allPlayLosses, r.allPlayTies),
  },
  {
    recordKey: "most_losses",
    tab: "lowlights",
    title: "Most Losses",
    subtitle: "Most H2H losses",
    valueColumnLabel: "Losses",
    suppColumnLabel: "Record",
    getPrimaryMetric: (r) => r.losses,
    compare: (a, b) =>
      cmpDesc(a.losses, b.losses) ||
      cmpAsc(a.winPct, b.winPct) ||
      cmpAsc(a.pointsFor, b.pointsFor) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.losses),
    formatSupp: (r) => fmtRecord(r.wins, r.losses, r.ties),
  },
  {
    recordKey: "fewest_points",
    tab: "lowlights",
    title: "Fewest Points",
    subtitle: "Fewest actual FPTS",
    valueColumnLabel: "Points",
    suppColumnLabel: "Avg / Gm",
    getPrimaryMetric: (r) => r.pointsFor,
    compare: (a, b) =>
      cmpAsc(a.pointsFor, b.pointsFor) ||
      cmpAsc(a.avgPf, b.avgPf) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPts(r.pointsFor),
    formatSupp: (r) => `${fmtPts(r.avgPf)} PPG`,
  },
  {
    recordKey: "most_blowout_losses",
    tab: "lowlights",
    title: "Most Blowout Losses",
    subtitle: "Losses by 30+ points",
    valueColumnLabel: "30+ Losses",
    suppColumnLabel: "30+ Wins",
    getPrimaryMetric: (r) => r.blowoutLosses30,
    compare: (a, b) =>
      cmpDesc(a.blowoutLosses30, b.blowoutLosses30) ||
      cmpAsc(a.avgPointDiff, b.avgPointDiff) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtCount(r.blowoutLosses30),
    formatSupp: (r) => `${fmtCount(r.blowoutWins30)} 30+ W`,
  },

  // ===========================================================================
  // TAB 3: LUCK & SCHEDULE (4)
  // ===========================================================================
  {
    recordKey: "luckiest_season",
    tab: "luck",
    title: "Luckiest Season",
    subtitle: "Most wins beyond what score deserved",
    valueColumnLabel: "Luck Score",
    suppColumnLabel: "Act / Exp",
    getPrimaryMetric: (r) => r.luckScore,
    compare: (a, b) =>
      cmpDesc(a.luckScore, b.luckScore) ||
      cmpDesc(a.winPct, b.winPct) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtLuck(r.luckScore, 2),
    formatSupp: (r) => fmtActualVsDeserved(r.actualWins, r.deservedWins),
  },
  {
    recordKey: "unluckiest_season",
    tab: "luck",
    title: "Unluckiest Season",
    subtitle: "Most wins short of what score deserved",
    valueColumnLabel: "Luck Score",
    suppColumnLabel: "Act / Exp",
    getPrimaryMetric: (r) => r.luckScore,
    compare: (a, b) =>
      cmpAsc(a.luckScore, b.luckScore) ||
      cmpAsc(a.winPct, b.winPct) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtLuck(r.luckScore, 2),
    formatSupp: (r) => fmtActualVsDeserved(r.actualWins, r.deservedWins),
  },
  {
    recordKey: "toughest_schedule",
    tab: "luck",
    title: "Toughest Schedule",
    subtitle: "Opponent scoring indexed to season league average",
    valueColumnLabel: "Sched Index",
    suppColumnLabel: "Avg PA",
    getPrimaryMetric: (r) => r.scheduleIndex,
    compare: (a, b) =>
      cmpDesc(a.scheduleIndex, b.scheduleIndex) ||
      cmpDesc(a.avgPa, b.avgPa) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPts(r.scheduleIndex),
    formatSupp: (r) => `${fmtPts(r.avgPa)} PA/G`,
  },
  {
    recordKey: "easiest_schedule",
    tab: "luck",
    title: "Easiest Schedule",
    subtitle: "Lowest opponent scoring relative to season league average",
    valueColumnLabel: "Sched Index",
    suppColumnLabel: "Avg PA",
    getPrimaryMetric: (r) => r.scheduleIndex,
    compare: (a, b) =>
      cmpAsc(a.scheduleIndex, b.scheduleIndex) ||
      cmpAsc(a.avgPa, b.avgPa) ||
      fallbackIdentityTiebreak(a, b),
    formatValue: (r) => fmtPts(r.scheduleIndex),
    formatSupp: (r) => `${fmtPts(r.avgPa)} PA/G`,
  },
];

// -----------------------------------------------------------------------------
// Server-Side Ranking Engine -> Serializable RecordCardPayload[]
// -----------------------------------------------------------------------------
type ValidatedBaseRow = SeasonRecordsBaseRow & {
  seasonYear: number;
  managerId: number;
};

function isValidRow(r: SeasonRecordsBaseRow): r is ValidatedBaseRow {
  return (
    isNum(r.seasonYear) &&
    isNum(r.managerId) &&
    (r.gamesPlayed ?? 0) > 0
  );
}

function rankRowsForSpec(
  rows: ValidatedBaseRow[],
  spec: RecordSpec
): RankedRecordEntry[] {
  const sorted = [...rows]
    .filter((r) => isNum(spec.getPrimaryMetric(r)))
    .sort(spec.compare);

  let currentRank = 1;
  return sorted.map((row, idx) => {
    if (idx > 0) {
      const prevMetric = spec.getPrimaryMetric(sorted[idx - 1]);
      const currMetric = spec.getPrimaryMetric(row);
      if (
        !isNum(prevMetric) ||
        !isNum(currMetric) ||
        Math.abs(prevMetric - currMetric) >= 1e-6
      ) {
        currentRank = idx + 1;
      }
    }

    return {
      entryKey: `${row.seasonYear}-${row.leagueId ?? 0}-${row.managerId}`,
      rank: currentRank,
      managerId: row.managerId,
      managerName: row.managerName ?? "Unknown Manager",
      teamName: row.teamName ?? "Unknown Team",
      seasonYear: row.seasonYear,
      leagueId: row.leagueId,
      leagueName: row.leagueName,
      gamesPlayed: row.gamesPlayed ?? 0,
      formattedValue: spec.formatValue(row),
      formattedSupp: spec.formatSupp(row),
      seasonLeagueAvgPpg: row.seasonLeagueAvgPpg,
    };
  });
}

/**
 * Builds serializable `RecordCardPayload[]` for the requested category tab.
 * Guards All-Time Podium slots against partial/in-progress seasons (< 10 games)
 * whenever full historical seasons (>= 10 games) exist in the dataset.
 */
export function buildRecordPayloads(
  rows: SeasonRecordsBaseRow[],
  tab: RecordCategoryTab
): RecordCardPayload[] {
  const validRows = rows.filter(isValidRow);
  const maxGamesOverall = validRows.reduce(
    (max, r) => Math.max(max, r.gamesPlayed ?? 0),
    0
  );
  const minEligibleGames =
    maxGamesOverall >= 16 ? 15 : maxGamesOverall >= 10 ? 10 : 1;

  const podiumPool = validRows.filter(
    (r) => (r.gamesPlayed ?? 0) >= minEligibleGames
  );
  const effectivePodiumPool = podiumPool.length > 0 ? podiumPool : validRows;

  // Group rows by seasonYear DESC for yearly leaders & full-season tables
  const bySeason = new Map<number, ValidatedBaseRow[]>();
  for (const r of validRows) {
    let list = bySeason.get(r.seasonYear);
    if (!list) {
      list = [];
      bySeason.set(r.seasonYear, list);
    }
    list.push(r);
  }
  const sortedYears = Array.from(bySeason.keys()).sort((a, b) => b - a);

  const activeSpecs = SEASON_RECORD_SPECS.filter((s) => s.tab === tab);

  return activeSpecs.map((spec) => {
    const rankedAllTime = rankRowsForSpec(effectivePodiumPool, spec);
    const podium: PodiumRecordEntry[] = rankedAllTime
      .slice(0, 3)
      .map((entry, idx) => ({
        ...entry,
        slot: (idx + 1) as 1 | 2 | 3,
      }));

    const yearlyLeaders: YearlyLeaderGroup[] = [];
    for (const year of sortedYears) {
      const yearRows = bySeason.get(year) ?? [];
      const maxSeasonGames = yearRows.reduce(
        (max, r) => Math.max(max, r.gamesPlayed ?? 0),
        0
      );
      const rankedSeason = rankRowsForSpec(yearRows, spec);
      if (rankedSeason.length === 0) continue;

      const tiedLeadersCount = rankedSeason.filter((r) => r.rank === 1).length;
      yearlyLeaders.push({
        seasonYear: year,
        leader: rankedSeason[0],
        tiedLeadersCount,
        isPartialSeason:
          maxGamesOverall >= 10 && maxSeasonGames < minEligibleGames,
        rows: rankedSeason,
      });
    }

    return {
      recordKey: spec.recordKey,
      tab: spec.tab,
      title: spec.title,
      subtitle: spec.subtitle,
      valueColumnLabel: spec.valueColumnLabel,
      suppColumnLabel: spec.suppColumnLabel,
      interactiveSuppHint: spec.interactiveSuppHint,
      podium,
      yearlyLeaders,
    };
  });
}
