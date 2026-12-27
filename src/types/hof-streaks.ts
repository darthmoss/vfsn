/**
 * Shared data contract for the VFFL "Hall of Fame: Streaks" page.
 *
 *  - db-specialist produces these shapes in `src/db/queries/hof-streaks.ts`
 *    and the Server Action in `src/app/vffl/hof/streaks/actions.ts`.
 *  - ui-architect consumes them in `src/components/vffl/streaks/*`.
 */

// ---------------------------------------------------------------------------
// URL-Driven Filter Types
// ---------------------------------------------------------------------------

export type StreakLeagueFilter = "vffl" | "red" | "black";
export type StreakWindowFilter = "regular" | "full";
export type StreakCategory = "weekly-streaks" | "droughts" | "season-streaks";
export type StreakGrain = "week" | "season";

export interface StreakFilters {
  league: StreakLeagueFilter;
  manager: string; // "all" | "<manager_id>"
  window: StreakWindowFilter;
  category: StreakCategory;
}

export const STREAK_FILTER_DEFAULTS: StreakFilters = {
  league: "vffl",
  manager: "all",
  window: "regular",
  category: "weekly-streaks",
};

// ---------------------------------------------------------------------------
// Filter Options (Static + DB-Populated)
// ---------------------------------------------------------------------------

export const STREAK_LEAGUE_OPTIONS: { value: StreakLeagueFilter; label: string }[] = [
  { value: "vffl", label: "VFFL" },
  { value: "red", label: "Red Division" },
  { value: "black", label: "Black Division" },
];

export const STREAK_WINDOW_OPTIONS: { value: StreakWindowFilter; label: string }[] = [
  { value: "regular", label: "Regular Season" },
  { value: "full", label: "Full Season" },
];

export const STREAK_CATEGORY_OPTIONS: { value: StreakCategory; label: string }[] = [
  { value: "weekly-streaks", label: "Weekly Streaks" },
  { value: "droughts", label: "Droughts" },
  { value: "season-streaks", label: "Season Streaks" },
];

export interface StreakManagerOption {
  id: number;
  name: string; // Formatted as "First L."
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

export const parseStreakLeague = (v?: string | string[]): StreakLeagueFilter =>
  pick(v, ["vffl", "red", "black"], STREAK_FILTER_DEFAULTS.league);

export const parseStreakWindow = (v?: string | string[]): StreakWindowFilter =>
  pick(v, ["regular", "full"], STREAK_FILTER_DEFAULTS.window);

export const parseStreakCategory = (v?: string | string[]): StreakCategory =>
  pick(
    v,
    ["weekly-streaks", "droughts", "season-streaks"],
    STREAK_FILTER_DEFAULTS.category
  );

export const parseStreakManager = (v?: string | string[]): string => {
  const raw = firstParam(v);
  if (!raw || raw === "all") return "all";
  return /^\d+$/.test(raw) ? raw : "all";
};

export function parseStreakFilters(params: {
  league?: string | string[];
  manager?: string | string[];
  window?: string | string[];
  category?: string | string[];
}): StreakFilters {
  return {
    league: parseStreakLeague(params.league),
    manager: parseStreakManager(params.manager),
    window: parseStreakWindow(params.window),
    category: parseStreakCategory(params.category),
  };
}

// ---------------------------------------------------------------------------
// Core Record Card Shapes
// ---------------------------------------------------------------------------

export interface StreakRowEntry {
  rank: number;
  managerId: number;
  managerName: string; // Formatted as "First L."
  teamName: string; // Team name at the end of the streak, or most recent team name in scope
  primaryValue: number;
  primaryFormatted: string; // e.g., "9 Weeks", "4 Seasons"
  supplementalText: string; // e.g., "2024 W11 – 2025 W5" or "2022 – 2025"
  isActive: boolean; // true if ongoing as of latest completed week/season
  /**
   * Identifier passed to the Backing Modal Server Action.
   * Format:
   *  - week grain:   "<recordKey>:<managerId>:<startYear>:<startWeek>:<endYear>:<endWeek>"
   *  - season grain: "<recordKey>:<managerId>:<startYear>:<endYear>"
   */
  backingKey: string;
}

export interface StreakRecordCardData {
  recordKey: string;
  category: StreakCategory;
  grain: StreakGrain;
  title: string;
  definition: string;
  podium: [StreakRowEntry?, StreakRowEntry?, StreakRowEntry?];
  /** Complete ranked leaderboard across all qualifying managers (no Top-20 cap). */
  allManagers: StreakRowEntry[];
}

// ---------------------------------------------------------------------------
// Lazy-Loaded Backing Modal Payload
// ---------------------------------------------------------------------------

export interface StreakBackingColumn {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
}

export interface StreakBackingPayload {
  recordKey: string;
  title: string;
  subtitle: string;
  grain: StreakGrain;
  isActive: boolean;
  summaryStats: { label: string; value: string }[];
  columns: StreakBackingColumn[];
  rows: Record<string, string | number | null>[];
  footnote?: string;
}

// ---------------------------------------------------------------------------
// Canonical 14-Record Metadata
// ---------------------------------------------------------------------------

export type StreakRecordKey =
  | "longest_win_streak"
  | "longest_losing_skid"
  | "high_score_streak"
  | "top_3_streak"
  | "top_half_streak"
  | "high_score_drought"
  | "top_3_drought"
  | "top_half_drought"
  | "playoff_drought"
  | "championship_drought"
  | "winning_season_streak"
  | "playoff_appearances_streak"
  | "championship_appearances_streak"
  | "championship_streak";

export interface StreakRecordMeta {
  recordKey: StreakRecordKey;
  category: StreakCategory;
  grain: StreakGrain;
  title: string;
  definition: string;
}

export const STREAK_RECORDS: StreakRecordMeta[] = [
  // Category 1: Weekly Streaks
  {
    recordKey: "longest_win_streak",
    category: "weekly-streaks",
    grain: "week",
    title: "Longest Win Streak",
    definition: "Most consecutive wins.",
  },
  {
    recordKey: "longest_losing_skid",
    category: "weekly-streaks",
    grain: "week",
    title: "Longest Losing Skid",
    definition: "Most consecutive losses.",
  },
  {
    recordKey: "high_score_streak",
    category: "weekly-streaks",
    grain: "week",
    title: "High-Score Streak",
    definition: "Most consecutive weeks as the top scorer.",
  },
  {
    recordKey: "top_3_streak",
    category: "weekly-streaks",
    grain: "week",
    title: "Top-3 Streak",
    definition: "Most consecutive weeks finishing in the top-3 scorers.",
  },
  {
    recordKey: "top_half_streak",
    category: "weekly-streaks",
    grain: "week",
    title: "Top-Half Streak",
    definition: "Most consecutive weeks finishing in the top-half of scorers.",
  },

  // Category 2: Droughts
  {
    recordKey: "high_score_drought",
    category: "droughts",
    grain: "week",
    title: "High-Score Drought",
    definition: "Most consecutive weeks without being the top scorer.",
  },
  {
    recordKey: "top_3_drought",
    category: "droughts",
    grain: "week",
    title: "Top-3 Drought",
    definition: "Most consecutive weeks without being in the top-3 scorers.",
  },
  {
    recordKey: "top_half_drought",
    category: "droughts",
    grain: "week",
    title: "Top-Half Drought",
    definition: "Most consecutive weeks without being in the top-half of scorers.",
  },
  {
    recordKey: "playoff_drought",
    category: "droughts",
    grain: "season",
    title: "Playoff Drought",
    definition: "Most consecutive seasons without making the playoffs.",
  },
  {
    recordKey: "championship_drought",
    category: "droughts",
    grain: "season",
    title: "Championship Drought",
    definition: "Most consecutive seasons without winning a championship.",
  },

  // Category 3: Season Streaks
  {
    recordKey: "winning_season_streak",
    category: "season-streaks",
    grain: "season",
    title: "Winning Season Streak",
    definition: "Most consecutive winning seasons.",
  },
  {
    recordKey: "playoff_appearances_streak",
    category: "season-streaks",
    grain: "season",
    title: "Playoff Appearances Streak",
    definition: "Most consecutive seasons making the playoffs.",
  },
  {
    recordKey: "championship_appearances_streak",
    category: "season-streaks",
    grain: "season",
    title: "Championship Appearances Streak",
    definition: "Most consecutive seasons making the championship game.",
  },
  {
    recordKey: "championship_streak",
    category: "season-streaks",
    grain: "season",
    title: "Championship Streak",
    definition: "Most consecutive seasons winning the championship game.",
  },
];

export const STREAK_RECORD_MAP: Record<StreakRecordKey, StreakRecordMeta> =
  STREAK_RECORDS.reduce(
    (acc, meta) => {
      acc[meta.recordKey] = meta;
      return acc;
    },
    {} as Record<StreakRecordKey, StreakRecordMeta>
  );
