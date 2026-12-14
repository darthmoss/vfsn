/**
 * Shared data contract for the VFFL Hall of Fame — "Career" Records page (/vffl/records/career).
 *
 * OWNERSHIP:
 *  - db-specialist implements the queries in `career-records-queries.ts` returning these shapes.
 *  - ui-architect consumes these shapes in `src/app/vffl/records/career/*` and `src/components/vffl/career-records/*`.
 */

// -----------------------------------------------------------------------------
// Filter Dimensions
// -----------------------------------------------------------------------------
export const CAREER_RECORD_SCOPES = ["vffl", "red", "black"] as const;
export type CareerRecordScope = (typeof CAREER_RECORD_SCOPES)[number];

export const CAREER_RECORD_WINDOWS = ["regular", "full"] as const;
export type CareerRecordWindow = (typeof CAREER_RECORD_WINDOWS)[number];

export const CAREER_RECORD_AGGREGATIONS = ["total", "avg"] as const;
export type CareerRecordAggregation = (typeof CAREER_RECORD_AGGREGATIONS)[number];

export const PLAYOFF_CARD_MODES = ["total", "per_game"] as const;
export type PlayoffCardMode = (typeof PLAYOFF_CARD_MODES)[number];

export const CAREER_RECORD_CATEGORIES = [
  "winning",
  "scoring",
  "playoffs",
  "hardware",
  "luck_schedule",
] as const;
export type CareerRecordCategory = (typeof CAREER_RECORD_CATEGORIES)[number];

export type DbCareerScope = "VFFL" | "RED" | "BLACK";
export type DbCareerWindow = "REGULAR" | "FULL";

export interface CareerRecordFilters {
  scope: CareerRecordScope;
  window: CareerRecordWindow;
  aggregation: CareerRecordAggregation;
}

// -----------------------------------------------------------------------------
// 25 Career Record Identifiers
// -----------------------------------------------------------------------------
export const CAREER_RECORD_KEYS = [
  // Winning (9)
  "career_wins",
  "career_losses",
  "best_win_pct",
  "career_all_play_wins",
  "career_all_play_losses",
  "best_record_vs_median",
  "best_all_play_record",
  "blowout_wins",
  "narrow_wins",
  // Scoring (3)
  "career_points",
  "high_score_weeks",
  "top_half_consistency",
  // Playoffs (3)
  "playoff_wins",
  "playoff_losses",
  "playoff_points",
  // Hardware (6)
  "championships",
  "championship_appearances",
  "playoff_appearances",
  "regular_season_titles",
  "points_titles",
  "all_play_titles",
  // Luck & Schedule (4)
  "luckiest_career",
  "unluckiest_career",
  "hardest_career_schedule",
  "easiest_career_schedule",
] as const;

export type CareerRecordKey = (typeof CAREER_RECORD_KEYS)[number];

/** Minimum games played in the active scope to qualify for rate stats & Avg/Season podiums. */
export const CAREER_QUALIFICATION_MIN_GAMES = 14;

// -----------------------------------------------------------------------------
// Backing Modal: Season-by-Season Breakdown (preserves historical teamName)
// -----------------------------------------------------------------------------
export interface CareerSeasonBreakdownRow {
  seasonYear: number;
  leagueId: number;
  leagueName: string;
  teamName: string;
  gamesPlayed: number;

  // H2H & Scoring (respects active Window)
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pointsFor: number;
  pointsAgainst: number;

  // All-Play & Median (respects active Window)
  allPlayWins: number;
  allPlayLosses: number;
  allPlayTies: number;
  allPlayWinPct: number;
  medianWins: number;
  medianLosses: number;
  medianTies: number;
  vsMedianPct: number;

  // Scoring Consistency & Margins (respects active Window)
  topHalfWeeks: number;
  bottomHalfWeeks: number;
  topHalfPct: number;
  highScoreWeeks: number;
  blowoutWins30: number;
  blowoutLosses30: number;
  narrowWins5: number;
  narrowLosses5: number;

  // Luck & Schedule (respects active Window)
  luckScore: number;
  actualWins: number;
  deservedWins: number;
  seasonLeagueAvgPpg: number | null;
  scheduleIndex: number | null;

  // Playoffs (Winner's Bracket 1–6 Seed Only, fixed across Window)
  playoffGames: number;
  playoffWins: number;
  playoffLosses: number;
  playoffTies: number;
  playoffPointsFor: number;
  playoffPointsAgainst: number;

  // Hardware (fixed across Window)
  madePlayoffs: boolean;
  isChampion: boolean;
  isRunnerUp: boolean;
  isRegularSeasonTitle: boolean;
  isPointsTitle: boolean;
  isAllPlayTitle: boolean;
}

// -----------------------------------------------------------------------------
// Leaderboard & Podium Payloads
// -----------------------------------------------------------------------------
export interface CareerLeaderboardRow {
  rank: number;
  managerId: number;
  managerName: string;
  active: boolean;
  totalSeasons: number;
  gamesPlayed: number;
  playoffGamesPlayed: number;
  isQualified: boolean;

  /** Active metric value used for sorting under the current filters. */
  primaryValue: number | null;
  formattedValue: string;

  /** Explicit Total / Avg / Per-Game variants for client-side toggles & tooltips. */
  totalPrimaryValue: number | null;
  formattedTotalValue: string;
  avgPrimaryValue: number | null;
  formattedAvgValue: string;
  perGamePrimaryValue: number | null;
  formattedPerGameValue: string;

  /** Supplemental column (null when N/A, e.g., top_half_consistency & schedule). */
  formattedSupp: string | null;
  formattedTotalSupp: string | null;
  formattedAvgSupp: string | null;
  formattedPerGameSupp: string | null;

  /** Per-season rows for the Backing Modal (sorted newest-first). */
  seasonBreakdown: CareerSeasonBreakdownRow[];
}

export interface CareerPodiumEntry extends CareerLeaderboardRow {
  slot: 1 | 2 | 3;
}

export interface CareerRecordCardPayload {
  recordKey: CareerRecordKey;
  category: CareerRecordCategory;
  title: string;
  subtitle: string;
  isRateStat: boolean;
  requiresQualification: boolean;
  supportsAggregation: boolean;
  supportsWindow: boolean;
  supportsPlayoffMode: boolean;
  valueColumnLabel: string;
  suppColumnLabel: string | null;
  podium: CareerPodiumEntry[];
  leaderboard: CareerLeaderboardRow[];
}

export interface CareerRecordsPayload {
  filters: CareerRecordFilters;
  generatedAt: string;
  records: CareerRecordCardPayload[];
  recordsByCategory: Record<CareerRecordCategory, CareerRecordCardPayload[]>;
}
