/**
 * Shared data contract for the VFFL "Player Analysis" page (/vffl/players).
 *
 * OWNERSHIP:
 *  - db-specialist implements the queries in `player-analysis-queries.ts` that return these shapes.
 *  - ui-architect consumes these shapes in `src/app/vffl/players/*` and `src/components/vffl/player-analysis/*`.
 *
 * These are UI-facing DTOs. Raw rows should be typed with Drizzle's InferSelectModel inside the
 * query layer and mapped to these shapes. Any field that cannot (yet) be derived from the
 * database must be returned as `null` and flagged in the query file with a `// TODO(db):` comment.
 */

export const ANALYSIS_POSITIONS = ["QB", "RB", "WR", "TE", "K", "D/ST"] as const;
export type AnalysisPosition = (typeof ANALYSIS_POSITIONS)[number];

export const PLAYER_RANK_PAGE_SIZE = 50;

/** One row in the left-column ranked list. */
export interface PlayerRankRow {
  rank: number; // 1-based overall rank by actualFpts desc (stable across pages and search)
  playerId: string;
  playerName: string;
  nflTeam: string | null;
  position: AnalysisPosition;
  actualFpts: number;
}

export interface PlayerRankingsResult {
  rows: PlayerRankRow[];
  total: number; // total matching rows (after search filter) for pagination
  page: number;
  pageSize: number;
  /** actualFpts of the #1 player for this position/season (unfiltered) — bar-chart scale. */
  maxFpts: number;
}

export interface PlayerProfile {
  playerId: string;
  playerName: string;
  position: AnalysisPosition;
  nflTeam: string | null;
}

/**
 * Union stat line covering every position's columns. Fields irrelevant to a position are null.
 * Rates/percentages are stored as fractions 0–1 (e.g. compPct 0.654), UI formats them.
 */
export interface PlayerStatLine {
  actualFpts: number | null;
  // Passing (QB)
  passAtt: number | null;
  passComp: number | null;
  compPct: number | null;
  passYds: number | null;
  passTds: number | null;
  ydsPerPass: number | null;
  // Rushing (QB/RB/WR/TE)
  rushAtt: number | null;
  rushYds: number | null;
  rushTds: number | null;
  ydsPerRush: number | null;
  rushShare: number | null;
  // Receiving (RB/WR/TE)
  targets: number | null;
  receptions: number | null;
  recYds: number | null;
  recTds: number | null;
  ydsPerRec: number | null;
  targetShare: number | null;
  /** Catch-rate proxy: 1 - receptions/targets (fraction 0–1). Season/career use summed totals. */
  dropRate: number | null;
  // Kicking (K)
  fgAtt: number | null;
  fgMade: number | null;
  fgPct: number | null;
  fgMadeYds: number | null;
  patMade: number | null;
  // Defense (D/ST)
  pointsAllowed: number | null;
  yardsAllowed: number | null;
  fumbles: number | null;
  interceptions: number | null;
  sacks: number | null;
  defTds: number | null;
}

export type StatKey = keyof PlayerStatLine;
export type StatMetricMode = "value" | "points";
export type StatPointsMap = Partial<Record<StatKey, number | null>>;

export interface PlayerSeasonStatRow extends PlayerStatLine {
  season: number;
  gamesPlayed: number;
  points: StatPointsMap;
}

export type WeekPlayStatus = "played" | "injured" | "bye" | "dnp";

export interface PlayerWeeklyStatRow extends PlayerStatLine {
  season: number;
  week: number;
  opponent: string | null; // NFL opponent if available, else null
  status: WeekPlayStatus;
  /** Raw injury status from vffl.weekly_player_status when injured (e.g. "OUT", "IR", "DOUBTFUL"), else null. */
  injuryStatus: string | null;
  points: StatPointsMap;
}

export interface PlayerStatsBundle {
  profile: PlayerProfile;
  career: PlayerStatLine & { gamesPlayed: number; points: StatPointsMap }; // "All Seasons" rollup
  seasons: PlayerSeasonStatRow[]; // sorted season DESC
  weekly: PlayerWeeklyStatRow[]; // sorted season ASC, week ASC
}

/**
 * Query function signatures (implemented in src/lib/vffl/player-analysis-queries.ts):
 *
 *   getAnalysisSeasons(): Promise<number[]>                         // DESC, latest first
 *   getPlayerRankings(args: {
 *     pos: AnalysisPosition; season: number; q?: string; page?: number;
 *   }): Promise<PlayerRankingsResult>
 *   getPlayerStatsBundle(playerId: string, pos: AnalysisPosition): Promise<PlayerStatsBundle | null>
 */
