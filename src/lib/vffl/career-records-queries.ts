/**
 * Server-side Drizzle & PostgreSQL queries for the VFFL Hall of Fame — "Career" Records page.
 *
 * Contract: ./career-records-types.ts
 *
 * Sources:
 *  - vffl.vw_season_records_base    — pre-aggregated season metrics scoped by VFFL/RED/BLACK & REGULAR/FULL
 *  - vffl.vw_season_record_backing  — game-level margins for narrow wins/losses (< 5 pts)
 *  - vffl.matchups + vffl.leagues   — Winner's Bracket (1–6 seed) playoff games, scores & appearances
 *  - vffl.vw_manager_season_history — Championships, Runner-Ups, Points Titles
 *  - vffl.vw_standings              — Regular-Season Titles (#1 at final regular-season week)
 *  - vffl.vw_div_all_play_standings — All-Play Titles (#1 at final week of completed seasons)
 *  - vffl.managers                  — active status
 */

import { and, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  vfflManagers,
  vfflVwManagerSeasonHistory,
  vfflVwSeasonRecordBacking,
  vfflVwSeasonRecordsBase,
} from "@/db/schema";
import {
  CAREER_QUALIFICATION_MIN_GAMES,
  CAREER_RECORD_AGGREGATIONS,
  CAREER_RECORD_CATEGORIES,
  CAREER_RECORD_SCOPES,
  CAREER_RECORD_WINDOWS,
  type CareerLeaderboardRow,
  type CareerPodiumEntry,
  type CareerRecordAggregation,
  type CareerRecordCardPayload,
  type CareerRecordCategory,
  type CareerRecordFilters,
  type CareerRecordKey,
  type CareerRecordScope,
  type CareerRecordWindow,
  type CareerRecordsPayload,
  type CareerSeasonBreakdownRow,
  type DbCareerScope,
  type DbCareerWindow,
} from "./career-records-types";

// -----------------------------------------------------------------------------
// Drizzle-Derived Row Types
// -----------------------------------------------------------------------------
type SeasonRecordsBaseRow = typeof vfflVwSeasonRecordsBase.$inferSelect;

interface NarrowGamesAggRow {
  seasonYear: number;
  leagueId: number;
  managerId: number;
  narrowWins5: number;
  narrowLosses5: number;
}

interface PlayoffAggRow {
  seasonYear: number;
  leagueId: number;
  managerId: number;
  playoffGames: number;
  playoffWins: number;
  playoffLosses: number;
  playoffTies: number;
  playoffPointsFor: number;
  playoffPointsAgainst: number;
}

interface SeasonTitleRow {
  seasonYear: number;
  leagueId: number;
  managerId: number;
}

// -----------------------------------------------------------------------------
// Filter Parsers & DB Mappers
// -----------------------------------------------------------------------------
export function parseCareerScope(raw: string | undefined): CareerRecordScope {
  const normalized = raw?.toLowerCase();
  const match = CAREER_RECORD_SCOPES.find((s) => s === normalized);
  return match ?? "vffl";
}

export function parseCareerWindow(raw: string | undefined): CareerRecordWindow {
  const normalized = raw?.toLowerCase();
  const match = CAREER_RECORD_WINDOWS.find((w) => w === normalized);
  return match ?? "regular";
}

export function parseCareerAggregation(
  raw: string | undefined
): CareerRecordAggregation {
  const normalized = raw?.toLowerCase();
  const match = CAREER_RECORD_AGGREGATIONS.find((a) => a === normalized);
  return match ?? "total";
}

export function scopeToDb(scope: CareerRecordScope): DbCareerScope {
  switch (scope) {
    case "red":
      return "RED";
    case "black":
      return "BLACK";
    default:
      return "VFFL";
  }
}

export function windowToDb(window: CareerRecordWindow): DbCareerWindow {
  return window === "full" ? "FULL" : "REGULAR";
}

// -----------------------------------------------------------------------------
// Formatting Helpers (matches VFFL broadcast conventions)
// -----------------------------------------------------------------------------
const TWO_DECIMALS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

const ONE_DECIMAL: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

function isNum(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function fmtCount(v: number | null | undefined): string {
  return isNum(v) ? Math.round(v).toLocaleString("en-US") : "—";
}

function fmtAvgCount(v: number | null | undefined): string {
  return isNum(v) ? v.toLocaleString("en-US", TWO_DECIMALS) : "—";
}

function fmtPts(v: number | null | undefined): string {
  return isNum(v) ? v.toLocaleString("en-US", TWO_DECIMALS) : "—";
}

function fmtPct3(v: number | null | undefined): string {
  if (!isNum(v)) return "—";
  const s = v.toFixed(3);
  if (s.startsWith("0.")) return s.slice(1);
  if (s.startsWith("-0.")) return `-${s.slice(2)}`;
  return s;
}

function fmtPercent1(v: number | null | undefined): string {
  return isNum(v) ? `${v.toFixed(1)}%` : "—";
}

function fmtLuck(v: number | null | undefined): string {
  if (!isNum(v)) return "—";
  const abs = Math.abs(v).toFixed(2);
  if (v > 0) return `+${abs}`;
  if (v < 0) return `-${abs}`;
  return abs;
}

function fmtRecord(w: number, l: number, t = 0): string {
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`;
}

function fmtActualVsDeserved(actualWins: number, deservedWins: number, digitsActual = 1): string {
  const act = actualWins.toLocaleString("en-US", {
    minimumFractionDigits: digitsActual,
    maximumFractionDigits: digitsActual,
  });
  const exp = deservedWins.toLocaleString("en-US", TWO_DECIMALS);
  return `${act} W / ${exp} Exp`;
}

// -----------------------------------------------------------------------------
// Internal Career Rollup Structure (1 per Manager in active Scope)
// -----------------------------------------------------------------------------
interface ManagerCareerRollup {
  managerId: number;
  managerName: string;
  active: boolean;
  totalSeasons: number;
  gamesPlayed: number;
  isQualified: boolean;

  // Winning
  wins: number;
  losses: number;
  ties: number;
  winPct: number | null;
  allPlayWins: number;
  allPlayLosses: number;
  allPlayTies: number;
  allPlayWinPct: number | null;
  medianWins: number;
  medianLosses: number;
  medianTies: number;
  vsMedianPct: number | null;
  blowoutWins30: number;
  blowoutLosses30: number;
  narrowWins5: number;
  narrowLosses5: number;

  // Scoring
  pointsFor: number;
  pointsAgainst: number;
  highScoreWeeks: number;
  topHalfWeeks: number;
  bottomHalfWeeks: number;
  topHalfPct: number | null;

  // Playoffs (Winner's Bracket 1–6 Seed Only)
  playoffGamesPlayed: number;
  playoffWins: number;
  playoffLosses: number;
  playoffTies: number;
  playoffPointsFor: number;
  playoffPointsAgainst: number;

  // Hardware
  championships: number;
  runnerUps: number;
  championshipAppearances: number;
  playoffAppearances: number;
  regularSeasonTitles: number;
  pointsTitles: number;
  allPlayTitles: number;

  // Luck & Schedule
  luckScore: number;
  actualWins: number;
  deservedWins: number;
  scheduleScore: number | null;

  seasonBreakdown: CareerSeasonBreakdownRow[];
}

// -----------------------------------------------------------------------------
// Database Fetch Helpers
// -----------------------------------------------------------------------------
function getScopeLeagueNamePattern(scope: CareerRecordScope): string | null {
  if (scope === "red") return "%Red%";
  if (scope === "black") return "%Black%";
  return null;
}

function buildWindowWeekFilter(window: CareerRecordWindow): SQL {
  const max2025 = window === "full" ? 17 : 14;
  const max2026 = window === "full" ? 16 : 13;
  return or(
    and(
      lte(vfflVwSeasonRecordBacking.seasonYear, 2025),
      lte(vfflVwSeasonRecordBacking.week, max2025)
    ),
    and(
      gte(vfflVwSeasonRecordBacking.seasonYear, 2026),
      lte(vfflVwSeasonRecordBacking.week, max2026)
    )
  )!;
}

async function fetchNarrowGames(
  dbScope: DbCareerScope,
  window: CareerRecordWindow
): Promise<NarrowGamesAggRow[]> {
  const rows = await db
    .select({
      seasonYear: vfflVwSeasonRecordBacking.seasonYear,
      leagueId: vfflVwSeasonRecordBacking.leagueId,
      managerId: vfflVwSeasonRecordBacking.managerId,
      narrowWins5: sql<number>`COALESCE(SUM(CASE WHEN ${vfflVwSeasonRecordBacking.result} = 'W' AND ${vfflVwSeasonRecordBacking.margin} > 0 AND ${vfflVwSeasonRecordBacking.margin} < 5 THEN 1 ELSE 0 END), 0)::int`,
      narrowLosses5: sql<number>`COALESCE(SUM(CASE WHEN ${vfflVwSeasonRecordBacking.result} = 'L' AND ${vfflVwSeasonRecordBacking.margin} < 0 AND ${vfflVwSeasonRecordBacking.margin} > -5 THEN 1 ELSE 0 END), 0)::int`,
    })
    .from(vfflVwSeasonRecordBacking)
    .where(
      and(
        eq(vfflVwSeasonRecordBacking.scope, dbScope),
        buildWindowWeekFilter(window)
      )
    )
    .groupBy(
      vfflVwSeasonRecordBacking.seasonYear,
      vfflVwSeasonRecordBacking.leagueId,
      vfflVwSeasonRecordBacking.managerId
    );

  return rows
    .filter(
      (r): r is {
        seasonYear: number;
        leagueId: number;
        managerId: number;
        narrowWins5: number;
        narrowLosses5: number;
      } =>
        r.seasonYear !== null && r.leagueId !== null && r.managerId !== null
    )
    .map((r) => ({
      seasonYear: Number(r.seasonYear),
      leagueId: Number(r.leagueId),
      managerId: Number(r.managerId),
      narrowWins5: Number(r.narrowWins5 ?? 0),
      narrowLosses5: Number(r.narrowLosses5 ?? 0),
    }));
}

async function fetchPlayoffAgg(scope: CareerRecordScope): Promise<PlayoffAggRow[]> {
  const leaguePattern = getScopeLeagueNamePattern(scope);
  const leagueFilter = leaguePattern
    ? sql`l.name ILIKE ${leaguePattern}`
    : sql`TRUE`;

  const result = await db.execute<{
    season_year: number;
    league_id: number;
    manager_id: number;
    playoff_games: number;
    playoff_wins: number;
    playoff_losses: number;
    playoff_ties: number;
    playoff_points_for: number;
    playoff_points_against: number;
  }>(sql`
    WITH winner_bracket_games AS (
      SELECT
        m.season_year,
        m.league_id,
        m.home_manager_id AS manager_id,
        m.home_score AS pf,
        m.away_score AS pa
      FROM vffl.matchups m
      JOIN vffl.leagues l ON m.league_id = l.league_id
      WHERE m.week > 0
        AND m.matchup_type IN ('Bye Week', 'Wild Card', 'Semifinals', 'Championship', 'Money Game')
        AND m.home_manager_id IS NOT NULL
        AND m.home_score IS NOT NULL
        AND (m.away_score IS NOT NULL OR m.matchup_type = 'Bye Week')
        AND ${leagueFilter}
      UNION ALL
      SELECT
        m.season_year,
        m.league_id,
        m.away_manager_id AS manager_id,
        m.away_score AS pf,
        m.home_score AS pa
      FROM vffl.matchups m
      JOIN vffl.leagues l ON m.league_id = l.league_id
      WHERE m.week > 0
        AND m.matchup_type IN ('Bye Week', 'Wild Card', 'Semifinals', 'Championship', 'Money Game')
        AND m.away_manager_id IS NOT NULL
        AND m.home_manager_id IS NOT NULL
        AND m.away_score IS NOT NULL
        AND m.home_score IS NOT NULL
        AND ${leagueFilter}
    )
    SELECT
      season_year::int AS season_year,
      league_id::int AS league_id,
      manager_id::int AS manager_id,
      COUNT(*)::int AS playoff_games,
      SUM(CASE WHEN pf > COALESCE(pa, 0::real) THEN 1 ELSE 0 END)::int AS playoff_wins,
      SUM(CASE WHEN pf < COALESCE(pa, 0::real) THEN 1 ELSE 0 END)::int AS playoff_losses,
      SUM(CASE WHEN pa IS NOT NULL AND pf = pa THEN 1 ELSE 0 END)::int AS playoff_ties,
      ROUND(SUM(pf)::numeric, 2)::real AS playoff_points_for,
      ROUND(SUM(COALESCE(pa, 0::real))::numeric, 2)::real AS playoff_points_against
    FROM winner_bracket_games
    GROUP BY season_year, league_id, manager_id
  `);

  return (result.rows ?? []).map((r) => ({
    seasonYear: Number(r.season_year),
    leagueId: Number(r.league_id),
    managerId: Number(r.manager_id),
    playoffGames: Number(r.playoff_games ?? 0),
    playoffWins: Number(r.playoff_wins ?? 0),
    playoffLosses: Number(r.playoff_losses ?? 0),
    playoffTies: Number(r.playoff_ties ?? 0),
    playoffPointsFor: Number(r.playoff_points_for ?? 0),
    playoffPointsAgainst: Number(r.playoff_points_against ?? 0),
  }));
}

async function fetchRegularSeasonTitles(
  scope: CareerRecordScope
): Promise<SeasonTitleRow[]> {
  const leaguePattern = getScopeLeagueNamePattern(scope);
  const leagueFilter = leaguePattern
    ? sql`s.league_name ILIKE ${leaguePattern}`
    : sql`TRUE`;

  const result = await db.execute<{
    season_year: number;
    league_id: number;
    manager_id: number;
  }>(sql`
    SELECT DISTINCT
      s.season_year::int AS season_year,
      s.league_id::int AS league_id,
      s.manager_id::int AS manager_id
    FROM vffl.vw_standings s
    WHERE s.standing = 1
      AND s.week = (CASE WHEN s.season_year <= 2025 THEN 14 ELSE 13 END)
      AND (s.wins + s.losses + s.ties) >= (CASE WHEN s.season_year <= 2025 THEN 14 ELSE 13 END)
      AND ${leagueFilter}
  `);

  return (result.rows ?? []).map((r) => ({
    seasonYear: Number(r.season_year),
    leagueId: Number(r.league_id),
    managerId: Number(r.manager_id),
  }));
}

async function fetchAllPlayTitles(
  scope: CareerRecordScope
): Promise<SeasonTitleRow[]> {
  const leaguePattern = getScopeLeagueNamePattern(scope);
  const leagueFilter = leaguePattern
    ? sql`ap.league_name ILIKE ${leaguePattern}`
    : sql`TRUE`;

  const result = await db.execute<{
    season_year: number;
    league_id: number;
    manager_id: number;
  }>(sql`
    WITH completed_seasons AS (
      SELECT DISTINCT season_year, league_id
      FROM vffl.matchups
      WHERE matchup_type = 'Championship'
        AND home_score IS NOT NULL
        AND away_score IS NOT NULL
    ),
    final_ap_week AS (
      SELECT
        ap.season_year,
        ap.league_id,
        MAX(ap.week) AS max_week
      FROM vffl.vw_div_all_play_standings ap
      JOIN completed_seasons cs
        ON ap.season_year = cs.season_year
        AND ap.league_id = cs.league_id
      WHERE ap.week > 0
      GROUP BY ap.season_year, ap.league_id
    )
    SELECT DISTINCT
      ap.season_year::int AS season_year,
      ap.league_id::int AS league_id,
      ap.manager_id::int AS manager_id
    FROM vffl.vw_div_all_play_standings ap
    JOIN final_ap_week fw
      ON ap.season_year = fw.season_year
      AND ap.league_id = fw.league_id
      AND ap.week = fw.max_week
    WHERE ap.standing = 1
      AND ${leagueFilter}
  `);

  return (result.rows ?? []).map((r) => ({
    seasonYear: Number(r.season_year),
    leagueId: Number(r.league_id),
    managerId: Number(r.manager_id),
  }));
}

// -----------------------------------------------------------------------------
// Record Specifications (All 25 Career Records)
// -----------------------------------------------------------------------------
interface CareerRecordSpec {
  recordKey: CareerRecordKey;
  category: CareerRecordCategory;
  title: string;
  subtitle: string;
  isRateStat: boolean;
  supportsAggregation: boolean;
  supportsWindow: boolean;
  supportsPlayoffMode: boolean;
  direction: "desc" | "asc";
  valueColumnLabel: (agg: CareerRecordAggregation) => string;
  suppColumnLabel: string | null;
  getTotalMetric: (m: ManagerCareerRollup) => number | null;
  getAvgMetric: (m: ManagerCareerRollup) => number | null;
  getPerGameMetric: (m: ManagerCareerRollup) => number | null;
  formatTotalValue: (m: ManagerCareerRollup) => string;
  formatAvgValue: (m: ManagerCareerRollup) => string;
  formatPerGameValue: (m: ManagerCareerRollup) => string;
  formatTotalSupp: (m: ManagerCareerRollup) => string | null;
  formatAvgSupp: (m: ManagerCareerRollup) => string | null;
  formatPerGameSupp: (m: ManagerCareerRollup) => string | null;
}

const CAREER_RECORD_SPECS: CareerRecordSpec[] = [
  // ===========================================================================
  // WINNING (9)
  // ===========================================================================
  {
    recordKey: "career_wins",
    category: "winning",
    title: "Career Wins",
    subtitle: "Most career wins",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Wins / Szn" : "Wins"),
    suppColumnLabel: "H2H W-L",
    getTotalMetric: (m) => m.wins,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.wins / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.wins),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.wins / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatAvgSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "career_losses",
    category: "winning",
    title: "Career Losses",
    subtitle: "Most career losses",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Losses / Szn" : "Losses"),
    suppColumnLabel: "H2H W-L",
    getTotalMetric: (m) => m.losses,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.losses / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.losses),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.losses / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatAvgSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "best_win_pct",
    category: "winning",
    title: "Best Win %",
    subtitle: "Best career Win %",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: () => "Win %",
    suppColumnLabel: "H2H W-L",
    getTotalMetric: (m) => m.winPct,
    getAvgMetric: (m) => m.winPct,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPct3(m.winPct),
    formatAvgValue: (m) => fmtPct3(m.winPct),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatAvgSupp: (m) => fmtRecord(m.wins, m.losses, m.ties),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "career_all_play_wins",
    category: "winning",
    title: "Career All-Play Wins",
    subtitle: "Most career all-play wins",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "AP Wins / Szn" : "AP Wins"),
    suppColumnLabel: "All-Play W-L",
    getTotalMetric: (m) => m.allPlayWins,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.allPlayWins / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.allPlayWins),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.allPlayWins / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatAvgSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "career_all_play_losses",
    category: "winning",
    title: "Career All-Play Losses",
    subtitle: "Most career all-play losses",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "AP Losses / Szn" : "AP Losses"),
    suppColumnLabel: "All-Play W-L",
    getTotalMetric: (m) => m.allPlayLosses,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.allPlayLosses / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.allPlayLosses),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.allPlayLosses / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatAvgSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "best_record_vs_median",
    category: "winning",
    title: "Best Record vs Median",
    subtitle: "Win % against the weekly league median",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: () => "vs Med %",
    suppColumnLabel: "vs Med W-L",
    getTotalMetric: (m) => m.vsMedianPct,
    getAvgMetric: (m) => m.vsMedianPct,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPct3(m.vsMedianPct),
    formatAvgValue: (m) => fmtPct3(m.vsMedianPct),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.medianWins, m.medianLosses, m.medianTies),
    formatAvgSupp: (m) => fmtRecord(m.medianWins, m.medianLosses, m.medianTies),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "best_all_play_record",
    category: "winning",
    title: "Best All-Play Record",
    subtitle: "All-Play Win %",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: () => "All-Play %",
    suppColumnLabel: "All-Play W-L",
    getTotalMetric: (m) => m.allPlayWinPct,
    getAvgMetric: (m) => m.allPlayWinPct,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPct3(m.allPlayWinPct),
    formatAvgValue: (m) => fmtPct3(m.allPlayWinPct),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatAvgSupp: (m) => fmtRecord(m.allPlayWins, m.allPlayLosses, m.allPlayTies),
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "blowout_wins",
    category: "winning",
    title: "Blowout Wins",
    subtitle: "Number of wins by 30+ points",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "30+ W / Szn" : "30+ Wins"),
    suppColumnLabel: "30+ Losses",
    getTotalMetric: (m) => m.blowoutWins30,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.blowoutWins30 / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.blowoutWins30),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.blowoutWins30 / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${fmtCount(m.blowoutLosses30)} 30+ L`,
    formatAvgSupp: (m) =>
      `${fmtAvgCount(m.totalSeasons > 0 ? m.blowoutLosses30 / m.totalSeasons : null)} 30+ L`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "narrow_wins",
    category: "winning",
    title: "Narrow Wins",
    subtitle: "Number of wins by < 5 points",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "<5 W / Szn" : "<5 Wins"),
    suppColumnLabel: "<5 Losses",
    getTotalMetric: (m) => m.narrowWins5,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.narrowWins5 / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.narrowWins5),
    formatAvgValue: (m) => fmtAvgCount(m.totalSeasons > 0 ? m.narrowWins5 / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${fmtCount(m.narrowLosses5)} <5 L`,
    formatAvgSupp: (m) =>
      `${fmtAvgCount(m.totalSeasons > 0 ? m.narrowLosses5 / m.totalSeasons : null)} <5 L`,
    formatPerGameSupp: () => null,
  },

  // ===========================================================================
  // SCORING (3)
  // ===========================================================================
  {
    recordKey: "career_points",
    category: "scoring",
    title: "Career Points",
    subtitle: "Most career points",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Pts / Szn" : "Points For"),
    suppColumnLabel: "Points Against",
    getTotalMetric: (m) => m.pointsFor,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.pointsFor / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPts(m.pointsFor),
    formatAvgValue: (m) => fmtPts(m.totalSeasons > 0 ? m.pointsFor / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${fmtPts(m.pointsAgainst)} PA`,
    formatAvgSupp: (m) =>
      `${fmtPts(m.totalSeasons > 0 ? m.pointsAgainst / m.totalSeasons : null)} PA`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "high_score_weeks",
    category: "scoring",
    title: "High-Score Weeks",
    subtitle: "Number of weeks finished with the weekly high score",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "High Wks / Szn" : "High Wks"),
    suppColumnLabel: "Top-Half Wks",
    getTotalMetric: (m) => m.highScoreWeeks,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.highScoreWeeks / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.highScoreWeeks),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.highScoreWeeks / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${fmtCount(m.topHalfWeeks)} Top-Half`,
    formatAvgSupp: (m) =>
      `${fmtAvgCount(m.totalSeasons > 0 ? m.topHalfWeeks / m.totalSeasons : null)} Top-Half`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "top_half_consistency",
    category: "scoring",
    title: "Top-Half Consistency",
    subtitle: "Highest share of weeks finished in the top-half",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: () => "Top-Half %",
    suppColumnLabel: null,
    getTotalMetric: (m) => m.topHalfPct,
    getAvgMetric: (m) => m.topHalfPct,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPercent1(m.topHalfPct),
    formatAvgValue: (m) => fmtPercent1(m.topHalfPct),
    formatPerGameValue: () => "—",
    formatTotalSupp: () => null,
    formatAvgSupp: () => null,
    formatPerGameSupp: () => null,
  },

  // ===========================================================================
  // PLAYOFFS (3 — Winner's Bracket 1–6 Seed Only)
  // ===========================================================================
  {
    recordKey: "playoff_wins",
    category: "playoffs",
    title: "Playoff Wins",
    subtitle: "Winner's bracket (1–6 seed) wins only",
    isRateStat: false,
    supportsAggregation: false,
    supportsWindow: false,
    supportsPlayoffMode: true,
    direction: "desc",
    valueColumnLabel: () => "PO Wins",
    suppColumnLabel: "Playoff W-L",
    getTotalMetric: (m) => m.playoffWins,
    getAvgMetric: (m) => m.playoffWins,
    getPerGameMetric: (m) =>
      m.playoffGamesPlayed > 0 ? m.playoffWins / m.playoffGamesPlayed : null,
    formatTotalValue: (m) => fmtCount(m.playoffWins),
    formatAvgValue: (m) => fmtCount(m.playoffWins),
    formatPerGameValue: (m) =>
      fmtAvgCount(m.playoffGamesPlayed > 0 ? m.playoffWins / m.playoffGamesPlayed : null),
    formatTotalSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
    formatAvgSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
    formatPerGameSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
  },
  {
    recordKey: "playoff_losses",
    category: "playoffs",
    title: "Playoff Losses",
    subtitle: "Winner's bracket (1–6 seed) losses only",
    isRateStat: false,
    supportsAggregation: false,
    supportsWindow: false,
    supportsPlayoffMode: true,
    direction: "desc",
    valueColumnLabel: () => "PO Losses",
    suppColumnLabel: "Playoff W-L",
    getTotalMetric: (m) => m.playoffLosses,
    getAvgMetric: (m) => m.playoffLosses,
    getPerGameMetric: (m) =>
      m.playoffGamesPlayed > 0 ? m.playoffLosses / m.playoffGamesPlayed : null,
    formatTotalValue: (m) => fmtCount(m.playoffLosses),
    formatAvgValue: (m) => fmtCount(m.playoffLosses),
    formatPerGameValue: (m) =>
      fmtAvgCount(m.playoffGamesPlayed > 0 ? m.playoffLosses / m.playoffGamesPlayed : null),
    formatTotalSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
    formatAvgSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
    formatPerGameSupp: (m) => fmtRecord(m.playoffWins, m.playoffLosses, m.playoffTies),
  },
  {
    recordKey: "playoff_points",
    category: "playoffs",
    title: "Playoff Points",
    subtitle: "Winner's bracket (1–6 seed) points",
    isRateStat: false,
    supportsAggregation: false,
    supportsWindow: false,
    supportsPlayoffMode: true,
    direction: "desc",
    valueColumnLabel: () => "PO Points",
    suppColumnLabel: "PO Points Against",
    getTotalMetric: (m) => m.playoffPointsFor,
    getAvgMetric: (m) => m.playoffPointsFor,
    getPerGameMetric: (m) =>
      m.playoffGamesPlayed > 0 ? m.playoffPointsFor / m.playoffGamesPlayed : null,
    formatTotalValue: (m) => fmtPts(m.playoffPointsFor),
    formatAvgValue: (m) => fmtPts(m.playoffPointsFor),
    formatPerGameValue: (m) =>
      fmtPts(m.playoffGamesPlayed > 0 ? m.playoffPointsFor / m.playoffGamesPlayed : null),
    formatTotalSupp: (m) => `${fmtPts(m.playoffPointsAgainst)} PA`,
    formatAvgSupp: (m) => `${fmtPts(m.playoffPointsAgainst)} PA`,
    formatPerGameSupp: (m) =>
      `${fmtPts(m.playoffGamesPlayed > 0 ? m.playoffPointsAgainst / m.playoffGamesPlayed : null)} PA/G`,
  },

  // ===========================================================================
  // HARDWARE (6)
  // ===========================================================================
  {
    recordKey: "championships",
    category: "hardware",
    title: "Championships",
    subtitle: "Championships won",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Titles / Szn" : "Titles"),
    suppColumnLabel: "Playoffs / 2nd",
    getTotalMetric: (m) => m.championships,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.championships / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.championships),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.championships / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.playoffAppearances} PO · ${m.runnerUps} 2nd`,
    formatAvgSupp: (m) => `${m.playoffAppearances} PO · ${m.runnerUps} 2nd`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "championship_appearances",
    category: "hardware",
    title: "Championship Appearances",
    subtitle: "Number of appearances in championship game",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Finals / Szn" : "Finals"),
    suppColumnLabel: "Playoff Trips",
    getTotalMetric: (m) => m.championshipAppearances,
    getAvgMetric: (m) =>
      m.totalSeasons > 0 ? m.championshipAppearances / m.totalSeasons : null,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.championshipAppearances),
    formatAvgValue: (m) =>
      fmtAvgCount(
        m.totalSeasons > 0 ? m.championshipAppearances / m.totalSeasons : null
      ),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.playoffAppearances} PO`,
    formatAvgSupp: (m) => `${m.playoffAppearances} PO`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "playoff_appearances",
    category: "hardware",
    title: "Playoff Appearances",
    subtitle: "Number of times making the playoffs (1–6 seed)",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Trips / Szn" : "Playoffs"),
    suppColumnLabel: "Total Seasons",
    getTotalMetric: (m) => m.playoffAppearances,
    getAvgMetric: (m) =>
      m.totalSeasons > 0 ? m.playoffAppearances / m.totalSeasons : null,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.playoffAppearances),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.playoffAppearances / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.totalSeasons} Szn`,
    formatAvgSupp: (m) => `${m.totalSeasons} Szn`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "regular_season_titles",
    category: "hardware",
    title: "Regular-Season Titles",
    subtitle: "Number of times finishing the regular season #1",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Reg #1 / Szn" : "Reg #1"),
    suppColumnLabel: "Total Seasons",
    getTotalMetric: (m) => m.regularSeasonTitles,
    getAvgMetric: (m) =>
      m.totalSeasons > 0 ? m.regularSeasonTitles / m.totalSeasons : null,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.regularSeasonTitles),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.regularSeasonTitles / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.totalSeasons} Szn`,
    formatAvgSupp: (m) => `${m.totalSeasons} Szn`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "points_titles",
    category: "hardware",
    title: "Points Titles",
    subtitle: "Number of times finishing with the most points",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Pts Titles / Szn" : "Pts Titles"),
    suppColumnLabel: "Total Seasons",
    getTotalMetric: (m) => m.pointsTitles,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.pointsTitles / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.pointsTitles),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.pointsTitles / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.totalSeasons} Szn`,
    formatAvgSupp: (m) => `${m.totalSeasons} Szn`,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "all_play_titles",
    category: "hardware",
    title: "All-Play Titles",
    subtitle: "Number of times finishing #1 in all-play",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: false,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "AP Titles / Szn" : "AP Titles"),
    suppColumnLabel: "Total Seasons",
    getTotalMetric: (m) => m.allPlayTitles,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.allPlayTitles / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtCount(m.allPlayTitles),
    formatAvgValue: (m) =>
      fmtAvgCount(m.totalSeasons > 0 ? m.allPlayTitles / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => `${m.totalSeasons} Szn`,
    formatAvgSupp: (m) => `${m.totalSeasons} Szn`,
    formatPerGameSupp: () => null,
  },

  // ===========================================================================
  // LUCK & SCHEDULE (4)
  // ===========================================================================
  {
    recordKey: "luckiest_career",
    category: "luck_schedule",
    title: "Luckiest Career",
    subtitle: "Most wins beyond what their scores deserved",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Luck / Szn" : "Net Luck"),
    suppColumnLabel: "Actual vs Deserved",
    getTotalMetric: (m) => m.luckScore,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.luckScore / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtLuck(m.luckScore),
    formatAvgValue: (m) => fmtLuck(m.totalSeasons > 0 ? m.luckScore / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtActualVsDeserved(m.actualWins, m.deservedWins, 1),
    formatAvgSupp: (m) =>
      m.totalSeasons > 0
        ? fmtActualVsDeserved(
            m.actualWins / m.totalSeasons,
            m.deservedWins / m.totalSeasons,
            1
          )
        : "—",
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "unluckiest_career",
    category: "luck_schedule",
    title: "Unluckiest Career",
    subtitle: "Most wins short of what their scores deserved",
    isRateStat: false,
    supportsAggregation: true,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "asc",
    valueColumnLabel: (agg) => (agg === "avg" ? "Luck / Szn" : "Net Luck"),
    suppColumnLabel: "Actual vs Deserved",
    getTotalMetric: (m) => m.luckScore,
    getAvgMetric: (m) => (m.totalSeasons > 0 ? m.luckScore / m.totalSeasons : null),
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtLuck(m.luckScore),
    formatAvgValue: (m) => fmtLuck(m.totalSeasons > 0 ? m.luckScore / m.totalSeasons : null),
    formatPerGameValue: () => "—",
    formatTotalSupp: (m) => fmtActualVsDeserved(m.actualWins, m.deservedWins, 1),
    formatAvgSupp: (m) =>
      m.totalSeasons > 0
        ? fmtActualVsDeserved(
            m.actualWins / m.totalSeasons,
            m.deservedWins / m.totalSeasons,
            1
          )
        : "—",
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "hardest_career_schedule",
    category: "luck_schedule",
    title: "Hardest Career Schedule",
    subtitle: "Highest career schedule score",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "desc",
    valueColumnLabel: () => "Sched Score",
    suppColumnLabel: null,
    getTotalMetric: (m) => m.scheduleScore,
    getAvgMetric: (m) => m.scheduleScore,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPts(m.scheduleScore),
    formatAvgValue: (m) => fmtPts(m.scheduleScore),
    formatPerGameValue: () => "—",
    formatTotalSupp: () => null,
    formatAvgSupp: () => null,
    formatPerGameSupp: () => null,
  },
  {
    recordKey: "easiest_career_schedule",
    category: "luck_schedule",
    title: "Easiest Career Schedule",
    subtitle: "Lowest career schedule score",
    isRateStat: true,
    supportsAggregation: false,
    supportsWindow: true,
    supportsPlayoffMode: false,
    direction: "asc",
    valueColumnLabel: () => "Sched Score",
    suppColumnLabel: null,
    getTotalMetric: (m) => m.scheduleScore,
    getAvgMetric: (m) => m.scheduleScore,
    getPerGameMetric: () => null,
    formatTotalValue: (m) => fmtPts(m.scheduleScore),
    formatAvgValue: (m) => fmtPts(m.scheduleScore),
    formatPerGameValue: () => "—",
    formatTotalSupp: () => null,
    formatAvgSupp: () => null,
    formatPerGameSupp: () => null,
  },
];

// -----------------------------------------------------------------------------
// Aggregation & Ranking Engine
// -----------------------------------------------------------------------------
function seasonKey(seasonYear: number, leagueId: number, managerId: number): string {
  return `${seasonYear}-${leagueId}-${managerId}`;
}

function buildManagerRollups(
  baseRows: SeasonRecordsBaseRow[],
  narrowRows: NarrowGamesAggRow[],
  playoffRows: PlayoffAggRow[],
  historyRows: {
    seasonYear: number | null;
    leagueId: number | null;
    managerId: number | null;
    isChampion: boolean | null;
    isRunnerUp: boolean | null;
    isPointsTitle: boolean | null;
  }[],
  regSeasonTitleRows: SeasonTitleRow[],
  allPlayTitleRows: SeasonTitleRow[],
  managerActiveMap: Map<number, boolean>
): ManagerCareerRollup[] {
  const narrowMap = new Map<string, NarrowGamesAggRow>();
  for (const r of narrowRows) {
    narrowMap.set(seasonKey(r.seasonYear, r.leagueId, r.managerId), r);
  }

  const playoffMap = new Map<string, PlayoffAggRow>();
  for (const r of playoffRows) {
    playoffMap.set(seasonKey(r.seasonYear, r.leagueId, r.managerId), r);
  }

  const historyMap = new Map<
    string,
    { isChampion: boolean; isRunnerUp: boolean; isPointsTitle: boolean }
  >();
  for (const r of historyRows) {
    if (r.seasonYear === null || r.leagueId === null || r.managerId === null) continue;
    historyMap.set(seasonKey(r.seasonYear, r.leagueId, r.managerId), {
      isChampion: Boolean(r.isChampion),
      isRunnerUp: Boolean(r.isRunnerUp),
      isPointsTitle: Boolean(r.isPointsTitle),
    });
  }

  const regTitleSet = new Set<string>(
    regSeasonTitleRows.map((r) => seasonKey(r.seasonYear, r.leagueId, r.managerId))
  );
  const apTitleSet = new Set<string>(
    allPlayTitleRows.map((r) => seasonKey(r.seasonYear, r.leagueId, r.managerId))
  );

  // Group season rows by managerId
  const byManager = new Map<
    number,
    {
      managerName: string;
      seasons: CareerSeasonBreakdownRow[];
    }
  >();

  for (const row of baseRows) {
    if (
      row.managerId === null ||
      row.seasonYear === null ||
      row.leagueId === null
    ) {
      continue;
    }

    const key = seasonKey(row.seasonYear, row.leagueId, row.managerId);
    const narrow = narrowMap.get(key);
    const po = playoffMap.get(key);
    const hist = historyMap.get(key);

    const seasonEntry: CareerSeasonBreakdownRow = {
      seasonYear: row.seasonYear,
      leagueId: row.leagueId,
      leagueName: row.leagueName ?? "",
      teamName: row.teamName ?? "",
      gamesPlayed: row.gamesPlayed ?? 0,

      wins: row.wins ?? 0,
      losses: row.losses ?? 0,
      ties: row.ties ?? 0,
      winPct: row.winPct ?? 0,
      pointsFor: row.pointsFor ?? 0,
      pointsAgainst: row.pointsAgainst ?? 0,

      allPlayWins: row.allPlayWins ?? 0,
      allPlayLosses: row.allPlayLosses ?? 0,
      allPlayTies: row.allPlayTies ?? 0,
      allPlayWinPct: row.allPlayWinPct ?? 0,
      medianWins: row.medianWins ?? 0,
      medianLosses: row.medianLosses ?? 0,
      medianTies: row.medianTies ?? 0,
      vsMedianPct: row.vsMedianPct ?? 0,

      topHalfWeeks: row.topHalfWeeks ?? 0,
      bottomHalfWeeks: row.bottomHalfWeeks ?? 0,
      topHalfPct: row.topHalfPct ?? 0,
      highScoreWeeks: row.highScoreWeeks ?? 0,
      blowoutWins30: row.blowoutWins30 ?? 0,
      blowoutLosses30: row.blowoutLosses30 ?? 0,
      narrowWins5: narrow?.narrowWins5 ?? 0,
      narrowLosses5: narrow?.narrowLosses5 ?? 0,

      luckScore: row.luckScore ?? 0,
      actualWins: row.actualWins ?? 0,
      deservedWins: row.deservedWins ?? 0,
      seasonLeagueAvgPpg: row.seasonLeagueAvgPpg ?? null,
      scheduleIndex: row.scheduleIndex ?? null,

      playoffGames: po?.playoffGames ?? 0,
      playoffWins: po?.playoffWins ?? 0,
      playoffLosses: po?.playoffLosses ?? 0,
      playoffTies: po?.playoffTies ?? 0,
      playoffPointsFor: po?.playoffPointsFor ?? 0,
      playoffPointsAgainst: po?.playoffPointsAgainst ?? 0,

      madePlayoffs: (po?.playoffGames ?? 0) > 0,
      isChampion: hist?.isChampion ?? false,
      isRunnerUp: hist?.isRunnerUp ?? false,
      isRegularSeasonTitle: regTitleSet.has(key),
      isPointsTitle: hist?.isPointsTitle ?? false,
      isAllPlayTitle: apTitleSet.has(key),
    };

    const existing = byManager.get(row.managerId);
    if (existing) {
      existing.seasons.push(seasonEntry);
    } else {
      byManager.set(row.managerId, {
        managerName: row.managerName ?? `Manager #${row.managerId}`,
        seasons: [seasonEntry],
      });
    }
  }

  const rollups: ManagerCareerRollup[] = [];

  for (const [managerId, { managerName, seasons }] of byManager.entries()) {
    seasons.sort(
      (a, b) => b.seasonYear - a.seasonYear || a.leagueId - b.leagueId
    );

    const distinctYears = new Set(seasons.map((s) => s.seasonYear));
    const totalSeasons = distinctYears.size;

    let gamesPlayed = 0;
    let wins = 0;
    let losses = 0;
    let ties = 0;
    let allPlayWins = 0;
    let allPlayLosses = 0;
    let allPlayTies = 0;
    let medianWins = 0;
    let medianLosses = 0;
    let medianTies = 0;
    let blowoutWins30 = 0;
    let blowoutLosses30 = 0;
    let narrowWins5 = 0;
    let narrowLosses5 = 0;

    let pointsFor = 0;
    let pointsAgainst = 0;
    let highScoreWeeks = 0;
    let topHalfWeeks = 0;
    let bottomHalfWeeks = 0;

    let playoffGamesPlayed = 0;
    let playoffWins = 0;
    let playoffLosses = 0;
    let playoffTies = 0;
    let playoffPointsFor = 0;
    let playoffPointsAgainst = 0;

    let championships = 0;
    let runnerUps = 0;
    let playoffAppearances = 0;
    let regularSeasonTitles = 0;
    let pointsTitles = 0;
    let allPlayTitles = 0;

    let luckScore = 0;
    let actualWins = 0;
    let deservedWins = 0;
    let expectedOppPoints = 0;

    for (const s of seasons) {
      gamesPlayed += s.gamesPlayed;
      wins += s.wins;
      losses += s.losses;
      ties += s.ties;
      allPlayWins += s.allPlayWins;
      allPlayLosses += s.allPlayLosses;
      allPlayTies += s.allPlayTies;
      medianWins += s.medianWins;
      medianLosses += s.medianLosses;
      medianTies += s.medianTies;
      blowoutWins30 += s.blowoutWins30;
      blowoutLosses30 += s.blowoutLosses30;
      narrowWins5 += s.narrowWins5;
      narrowLosses5 += s.narrowLosses5;

      pointsFor += s.pointsFor;
      pointsAgainst += s.pointsAgainst;
      highScoreWeeks += s.highScoreWeeks;
      topHalfWeeks += s.topHalfWeeks;
      bottomHalfWeeks += s.bottomHalfWeeks;

      playoffGamesPlayed += s.playoffGames;
      playoffWins += s.playoffWins;
      playoffLosses += s.playoffLosses;
      playoffTies += s.playoffTies;
      playoffPointsFor += s.playoffPointsFor;
      playoffPointsAgainst += s.playoffPointsAgainst;

      if (s.isChampion) championships += 1;
      if (s.isRunnerUp) runnerUps += 1;
      if (s.madePlayoffs) playoffAppearances += 1;
      if (s.isRegularSeasonTitle) regularSeasonTitles += 1;
      if (s.isPointsTitle) pointsTitles += 1;
      if (s.isAllPlayTitle) allPlayTitles += 1;

      luckScore += s.luckScore;
      actualWins += s.actualWins;
      deservedWins += s.deservedWins;
      if (isNum(s.seasonLeagueAvgPpg) && s.gamesPlayed > 0) {
        expectedOppPoints += s.gamesPlayed * s.seasonLeagueAvgPpg;
      }
    }

    const h2hTotal = wins + losses + ties;
    const apTotal = allPlayWins + allPlayLosses + allPlayTies;
    const medTotal = medianWins + medianLosses + medianTies;
    const halfTotal = topHalfWeeks + bottomHalfWeeks;

    rollups.push({
      managerId,
      managerName,
      active: managerActiveMap.get(managerId) ?? true,
      totalSeasons,
      gamesPlayed,
      isQualified: gamesPlayed >= CAREER_QUALIFICATION_MIN_GAMES,

      wins,
      losses,
      ties,
      winPct: h2hTotal > 0 ? (wins + ties * 0.5) / h2hTotal : null,
      allPlayWins,
      allPlayLosses,
      allPlayTies,
      allPlayWinPct: apTotal > 0 ? (allPlayWins + allPlayTies * 0.5) / apTotal : null,
      medianWins,
      medianLosses,
      medianTies,
      vsMedianPct: medTotal > 0 ? (medianWins + medianTies * 0.5) / medTotal : null,
      blowoutWins30,
      blowoutLosses30,
      narrowWins5,
      narrowLosses5,

      pointsFor,
      pointsAgainst,
      highScoreWeeks,
      topHalfWeeks,
      bottomHalfWeeks,
      topHalfPct: halfTotal > 0 ? (topHalfWeeks / halfTotal) * 100 : null,

      playoffGamesPlayed,
      playoffWins,
      playoffLosses,
      playoffTies,
      playoffPointsFor,
      playoffPointsAgainst,

      championships,
      runnerUps,
      championshipAppearances: championships + runnerUps,
      playoffAppearances,
      regularSeasonTitles,
      pointsTitles,
      allPlayTitles,

      luckScore,
      actualWins,
      deservedWins,
      scheduleScore:
        expectedOppPoints > 0 ? (pointsAgainst / expectedOppPoints) * 100 : null,

      seasonBreakdown: seasons,
    });
  }

  return rollups;
}

function buildCardPayload(
  spec: CareerRecordSpec,
  rollups: ManagerCareerRollup[],
  aggregation: CareerRecordAggregation
): CareerRecordCardPayload {
  const effectiveAggregation: CareerRecordAggregation = spec.supportsAggregation
    ? aggregation
    : "total";

  const requiresQualification =
    spec.isRateStat ||
    (spec.supportsAggregation && effectiveAggregation === "avg");

  const getActiveMetric = (m: ManagerCareerRollup): number | null => {
    if (spec.supportsAggregation && effectiveAggregation === "avg") {
      return spec.getAvgMetric(m);
    }
    return spec.getTotalMetric(m);
  };

  const formatActiveValue = (m: ManagerCareerRollup): string => {
    if (spec.supportsAggregation && effectiveAggregation === "avg") {
      return spec.formatAvgValue(m);
    }
    return spec.formatTotalValue(m);
  };

  const formatActiveSupp = (m: ManagerCareerRollup): string | null => {
    if (spec.supportsAggregation && effectiveAggregation === "avg") {
      return spec.formatAvgSupp(m);
    }
    return spec.formatTotalSupp(m);
  };

  const sorted = [...rollups].sort((a, b) => {
    // Qualified managers always rank ahead of unqualified managers when qualification applies
    if (requiresQualification && a.isQualified !== b.isQualified) {
      return a.isQualified ? -1 : 1;
    }

    const av = getActiveMetric(a);
    const bv = getActiveMetric(b);
    const aValid = isNum(av);
    const bValid = isNum(bv);
    if (aValid !== bValid) return aValid ? -1 : 1;

    if (aValid && bValid && av !== bv) {
      return spec.direction === "asc" ? av - bv : bv - av;
    }

    // Secondary tiebreakers: games played desc, manager name asc
    if (a.gamesPlayed !== b.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
    return a.managerName.localeCompare(b.managerName);
  });

  const leaderboard: CareerLeaderboardRow[] = sorted.map((m, idx) => ({
    rank: idx + 1,
    managerId: m.managerId,
    managerName: m.managerName,
    active: m.active,
    totalSeasons: m.totalSeasons,
    gamesPlayed: m.gamesPlayed,
    playoffGamesPlayed: m.playoffGamesPlayed,
    isQualified: m.isQualified,

    primaryValue: getActiveMetric(m),
    formattedValue: formatActiveValue(m),

    totalPrimaryValue: spec.getTotalMetric(m),
    formattedTotalValue: spec.formatTotalValue(m),
    avgPrimaryValue: spec.getAvgMetric(m),
    formattedAvgValue: spec.formatAvgValue(m),
    perGamePrimaryValue: spec.getPerGameMetric(m),
    formattedPerGameValue: spec.formatPerGameValue(m),

    formattedSupp: formatActiveSupp(m),
    formattedTotalSupp: spec.formatTotalSupp(m),
    formattedAvgSupp: spec.formatAvgSupp(m),
    formattedPerGameSupp: spec.formatPerGameSupp(m),

    seasonBreakdown: m.seasonBreakdown,
  }));

  const podiumCandidates = requiresQualification
    ? leaderboard.filter((r) => r.isQualified)
    : leaderboard;

  const podium: CareerPodiumEntry[] = podiumCandidates
    .slice(0, 3)
    .map((entry, idx) => ({
      ...entry,
      slot: (idx + 1) as 1 | 2 | 3,
    }));

  return {
    recordKey: spec.recordKey,
    category: spec.category,
    title: spec.title,
    subtitle: spec.subtitle,
    isRateStat: spec.isRateStat,
    requiresQualification,
    supportsAggregation: spec.supportsAggregation,
    supportsWindow: spec.supportsWindow,
    supportsPlayoffMode: spec.supportsPlayoffMode,
    valueColumnLabel: spec.valueColumnLabel(effectiveAggregation),
    suppColumnLabel: spec.suppColumnLabel,
    podium,
    leaderboard,
  };
}

// -----------------------------------------------------------------------------
// Public Query Entrypoint
// -----------------------------------------------------------------------------
export async function getCareerRecordsData(
  filters: CareerRecordFilters
): Promise<CareerRecordsPayload> {
  const dbScope = scopeToDb(filters.scope);
  const dbWindow = windowToDb(filters.window);
  const leaguePattern = getScopeLeagueNamePattern(filters.scope);

  const [
    baseRows,
    narrowRows,
    playoffRows,
    historyRows,
    regSeasonTitleRows,
    allPlayTitleRows,
    managerRows,
  ] = await Promise.all([
    db
      .select()
      .from(vfflVwSeasonRecordsBase)
      .where(
        and(
          eq(vfflVwSeasonRecordsBase.scope, dbScope),
          eq(vfflVwSeasonRecordsBase.seasonType, dbWindow)
        )
      ),
    fetchNarrowGames(dbScope, filters.window),
    fetchPlayoffAgg(filters.scope),
    db
      .select({
        seasonYear: vfflVwManagerSeasonHistory.seasonYear,
        leagueId: vfflVwManagerSeasonHistory.leagueId,
        managerId: vfflVwManagerSeasonHistory.managerId,
        isChampion: vfflVwManagerSeasonHistory.isChampion,
        isRunnerUp: vfflVwManagerSeasonHistory.isRunnerUp,
        isPointsTitle: vfflVwManagerSeasonHistory.isPointsTitle,
      })
      .from(vfflVwManagerSeasonHistory)
      .where(
        leaguePattern
          ? ilike(vfflVwManagerSeasonHistory.leagueName, leaguePattern)
          : undefined
      ),
    fetchRegularSeasonTitles(filters.scope),
    fetchAllPlayTitles(filters.scope),
    db
      .select({
        id: vfflManagers.id,
        active: vfflManagers.active,
      })
      .from(vfflManagers),
  ]);

  const managerActiveMap = new Map<number, boolean>();
  for (const m of managerRows) {
    managerActiveMap.set(m.id, Boolean(m.active ?? true));
  }

  const rollups = buildManagerRollups(
    baseRows,
    narrowRows,
    playoffRows,
    historyRows,
    regSeasonTitleRows,
    allPlayTitleRows,
    managerActiveMap
  );

  const records = CAREER_RECORD_SPECS.map((spec) =>
    buildCardPayload(spec, rollups, filters.aggregation)
  );

  const recordsByCategory = CAREER_RECORD_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = records.filter((r) => r.category === cat);
      return acc;
    },
    {} as Record<CareerRecordCategory, CareerRecordCardPayload[]>
  );

  return {
    filters,
    generatedAt: new Date().toISOString(),
    records,
    recordsByCategory,
  };
}
