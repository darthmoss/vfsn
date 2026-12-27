/**
 * Shared data contract for the VFFL "Hall of Fame: Players & Lineups" page.
 *
 *  - db-specialist produces these shapes in `src/db/queries/hof-players-lineups.ts`
 *    and the Server Action in `src/app/vffl/players-lineups/actions.ts`.
 *  - ui-architect consumes them in `src/components/vffl/players-lineups/*`.
 */

// ---------------------------------------------------------------------------
// URL-Driven Filter Types
// ---------------------------------------------------------------------------

export type HofLeagueFilter = "vffl" | "red" | "black";
export type HofPositionFilter = "all" | "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";
export type HofScopeFilter = "all" | "starter";
export type HofWindowFilter = "all" | "regular" | "playoffs";
export type HofCategory =
  | "player-performances"
  | "lineup-management"
  | "team-raw"
  | "player-raw";
export type HofTimeframe = "career" | "season" | "game";

export type RecordGrain = "career" | "season" | "game";
export type EntityType = "player" | "manager";

export interface HofPlayersLineupsFilters {
  league: HofLeagueFilter;
  manager: string; // "all" | "<manager_id>"
  nfl: string; // "all" | "<nfl_team_abbrev>"
  position: HofPositionFilter;
  scope: HofScopeFilter;
  window: HofWindowFilter;
  category: HofCategory;
  timeframe: HofTimeframe;
}

export const HOF_PLAYERS_LINEUPS_DEFAULTS: HofPlayersLineupsFilters = {
  league: "vffl",
  manager: "all",
  nfl: "all",
  position: "all",
  scope: "starter",
  window: "all",
  category: "player-performances",
  timeframe: "career",
};

// ---------------------------------------------------------------------------
// Filter Options (Static + DB-Populated)
// ---------------------------------------------------------------------------

export const LEAGUE_OPTIONS: { value: HofLeagueFilter; label: string }[] = [
  { value: "vffl", label: "VFFL" },
  { value: "red", label: "Red Division" },
  { value: "black", label: "Black Division" },
];

export const POSITION_OPTIONS: { value: HofPositionFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "QB", label: "QB" },
  { value: "RB", label: "RB" },
  { value: "WR", label: "WR" },
  { value: "TE", label: "TE" },
  { value: "D/ST", label: "D/ST" },
  { value: "K", label: "K" },
];

export const SCOPE_OPTIONS: { value: HofScopeFilter; label: string }[] = [
  { value: "all", label: "All Games" },
  { value: "starter", label: "Starter Only" },
];

export const WINDOW_OPTIONS: { value: HofWindowFilter; label: string }[] = [
  { value: "all", label: "All Games" },
  { value: "regular", label: "Regular Season" },
  { value: "playoffs", label: "Playoffs" },
];

export const CATEGORY_OPTIONS: { value: HofCategory; label: string }[] = [
  { value: "player-performances", label: "Player Performances" },
  { value: "lineup-management", label: "Lineup Management" },
  { value: "team-raw", label: "Team Raw Stats" },
  { value: "player-raw", label: "Player Raw Stats" },
];

export const TIMEFRAME_OPTIONS: { value: HofTimeframe; label: string }[] = [
  { value: "career", label: "Career" },
  { value: "season", label: "Season" },
  { value: "game", label: "Single Game" },
];

export interface HofManagerOption {
  id: number;
  name: string; // Formatted as "First L."
}

export interface HofNflOption {
  abbrev: string;
  label: string; // e.g. "KC — Kansas City Chiefs" or "KC"
}

export interface HofFilterOptions {
  managers: HofManagerOption[];
  nflTeams: HofNflOption[];
}

// ---------------------------------------------------------------------------
// URL Param Parsers
// ---------------------------------------------------------------------------

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pick<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
  fallback: T
): T {
  const v = firstParam(value);
  return (allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback;
}

export const parseLeague = (v?: string | string[]): HofLeagueFilter =>
  pick(v, ["vffl", "red", "black"], HOF_PLAYERS_LINEUPS_DEFAULTS.league);

export const parsePosition = (v?: string | string[]): HofPositionFilter =>
  pick(
    v,
    ["all", "QB", "RB", "WR", "TE", "D/ST", "K"],
    HOF_PLAYERS_LINEUPS_DEFAULTS.position
  );

export const parseScope = (v?: string | string[]): HofScopeFilter =>
  pick(v, ["all", "starter"], HOF_PLAYERS_LINEUPS_DEFAULTS.scope);

export const parseWindow = (v?: string | string[]): HofWindowFilter =>
  pick(v, ["all", "regular", "playoffs"], HOF_PLAYERS_LINEUPS_DEFAULTS.window);

export const parseCategory = (v?: string | string[]): HofCategory =>
  pick(
    v,
    ["player-performances", "lineup-management", "team-raw", "player-raw"],
    HOF_PLAYERS_LINEUPS_DEFAULTS.category
  );

export const parseTimeframe = (v?: string | string[]): HofTimeframe =>
  pick(v, ["career", "season", "game"], HOF_PLAYERS_LINEUPS_DEFAULTS.timeframe);

export const parseManager = (v?: string | string[]): string => {
  const raw = firstParam(v);
  if (!raw || raw === "all") return "all";
  return /^\d+$/.test(raw) ? raw : "all";
};

export const parseNfl = (v?: string | string[]): string => {
  const raw = firstParam(v);
  if (!raw || raw === "all") return "all";
  const cleaned = raw.trim().toUpperCase();
  return /^[A-Z0-9]{2,4}$/.test(cleaned) ? cleaned : "all";
};

export function parseHofFilters(params: {
  league?: string | string[];
  manager?: string | string[];
  nfl?: string | string[];
  position?: string | string[];
  scope?: string | string[];
  window?: string | string[];
  category?: string | string[];
  timeframe?: string | string[];
}): HofPlayersLineupsFilters {
  return {
    league: parseLeague(params.league),
    manager: parseManager(params.manager),
    nfl: parseNfl(params.nfl),
    position: parsePosition(params.position),
    scope: parseScope(params.scope),
    window: parseWindow(params.window),
    category: parseCategory(params.category),
    timeframe: parseTimeframe(params.timeframe),
  };
}

// ---------------------------------------------------------------------------
// Core Record Card Shapes
// ---------------------------------------------------------------------------

export interface HofRowEntry {
  rank: number;
  entityType: EntityType;
  playerId?: number;
  playerName?: string;
  position?: string;
  nflTeam?: string;
  managerId: number;
  managerName: string; // Formatted as "First L."
  teamName: string;
  seasonYear?: number;
  week?: number;
  division?: string;
  primaryValue: number;
  primaryFormatted: string;
  supplementalText: string | null;
  backingKey: string;
}

export interface SeasonLeaderGroup {
  seasonYear: number;
  leader: HofRowEntry;
  top20: HofRowEntry[];
}

export interface HofRecordCardData {
  recordKey: string;
  category: HofCategory;
  timeframe?: HofTimeframe;
  grain: RecordGrain;
  entityType: EntityType;
  title: string;
  definition: string;
  podium: [HofRowEntry?, HofRowEntry?, HofRowEntry?];
  /** Populated when grain === "career". */
  allTimeTop20?: HofRowEntry[];
  /** Populated when grain === "season" || grain === "game", ordered seasonYear desc. */
  seasons?: SeasonLeaderGroup[];
}

// ---------------------------------------------------------------------------
// Lazy-Loaded Backing Modal Payload
// ---------------------------------------------------------------------------

export interface RecordBackingColumn {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
}

export interface RecordBackingPayload {
  title: string;
  subtitle: string;
  grain: RecordGrain;
  entityType: EntityType;
  summaryStats: { label: string; value: string }[];
  columns: RecordBackingColumn[];
  rows: Record<string, string | number | null>[];
  footnote?: string;
}

// ---------------------------------------------------------------------------
// Canonical Record Metadata (82 Records Total)
// ---------------------------------------------------------------------------

export interface StaticRecordMeta {
  recordKey: string;
  title: string;
  definition: string;
  grain: RecordGrain;
  entityType: EntityType;
}

export const PLAYER_PERFORMANCE_RECORDS: StaticRecordMeta[] = [
  {
    recordKey: "best_player_game",
    title: "Best Player Game",
    definition: "Most actual fpts for a single game.",
    grain: "game",
    entityType: "player",
  },
  {
    recordKey: "best_player_season",
    title: "Best Player Season",
    definition: "Most actual fpts for a single season.",
    grain: "season",
    entityType: "player",
  },
  {
    recordKey: "most_career_season_points",
    title: "Most Career Season Points",
    definition: "Most actual fpts across all seasons.",
    grain: "career",
    entityType: "player",
  },
  {
    recordKey: "league_workhorses",
    title: "League Workhorses",
    definition: "Most starts across all seasons.",
    grain: "career",
    entityType: "player",
  },
  {
    recordKey: "franchise_players",
    title: "Franchise Players",
    definition: "Most actual fpts for a single manager.",
    grain: "career",
    entityType: "player",
  },
];

export const LINEUP_MANAGEMENT_RECORDS: StaticRecordMeta[] = [
  {
    recordKey: "lineup_optimization",
    title: "Lineup Optimization",
    definition: "Highest actual fpts vs. optimal fpts.",
    grain: "season",
    entityType: "manager",
  },
  {
    recordKey: "perfect_lineup_rate",
    title: "Perfect Line-up Rate",
    definition: "Perfect lineups (100% optimization) as % of total weeks.",
    grain: "season",
    entityType: "manager",
  },
  {
    recordKey: "best_bench_discipline",
    title: "Best Bench Discipline",
    definition: "Least fpts left on bench (optimal - actual) on avg/week.",
    grain: "season",
    entityType: "manager",
  },
  {
    recordKey: "most_points_left_on_bench",
    title: "Most Points Left on the Bench",
    definition: "Most fpts left on bench (optimal - actual) on avg/week.",
    grain: "season",
    entityType: "manager",
  },
  {
    recordKey: "highest_optimal_lineup",
    title: "Highest Optimal Lineup",
    definition: "Highest optimal fpts for a single game.",
    grain: "game",
    entityType: "manager",
  },
];

export interface RawStatRecordMeta {
  statKey: string;
  title: string;
  definition: string;
}

export const RAW_STAT_RECORDS: RawStatRecordMeta[] = [
  { statKey: "passing_yards", title: "Passing Yards", definition: "Total passing yards." },
  { statKey: "passing_tds", title: "Passing TDs", definition: "Total passing TDs." },
  { statKey: "interceptions_thrown", title: "Interceptions Thrown", definition: "Total interceptions thrown." },
  { statKey: "rushing_yards", title: "Rushing Yards", definition: "Total rushing yards." },
  { statKey: "rushing_tds", title: "Rushing TDs", definition: "Total rushing TDs." },
  { statKey: "receptions", title: "Receptions", definition: "Total receptions." },
  { statKey: "receiving_yards", title: "Receiving Yards", definition: "Total receiving yards." },
  { statKey: "receiving_tds", title: "Receiving TDs", definition: "Total receiving TDs." },
  { statKey: "defensive_tds", title: "Defensive TDs", definition: "Number of TDs by D/ST." },
  { statKey: "field_goals_made", title: "Field Goals Made", definition: "Number of FGs made." },
  { statKey: "field_goal_yards_made", title: "Field Goal Yards Made", definition: "Total FG yards made." },
  { statKey: "fumbles", title: "Fumbles", definition: "Number of fumbles by D/ST." },
];
