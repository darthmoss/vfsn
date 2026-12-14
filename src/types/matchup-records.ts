/**
 * Shared data contract for the VFFL "Hall of Fame: Matchup Records" page
 * (/vffl/records/matchups).
 *
 *  - db-specialist produces these shapes in `src/db/queries/matchup-records.ts`
 *    and the server action in `src/app/vffl/records/matchups/actions.ts`.
 *  - ui-architect consumes them in `src/components/vffl/matchup-records/*`.
 */

// ---------------------------------------------------------------------------
// URL-driven filters
// ---------------------------------------------------------------------------

export type MatchupRecordScope = "vffl" | "red" | "black";
export type MatchupRecordWindow = "regular" | "playoffs" | "full";
export type MatchupRecordManagers = "all" | "active";
export type MatchupRecordCategory = "scoring" | "margins";

export interface MatchupRecordFilters {
  scope: MatchupRecordScope;
  window: MatchupRecordWindow;
  managers: MatchupRecordManagers;
}

export const MATCHUP_RECORD_DEFAULTS = {
  scope: "vffl",
  window: "regular",
  managers: "all",
  category: "scoring",
} as const satisfies MatchupRecordFilters & { category: MatchupRecordCategory };

export const SCOPE_OPTIONS: { value: MatchupRecordScope; label: string }[] = [
  { value: "vffl", label: "VFFL" },
  { value: "red", label: "Red Division" },
  { value: "black", label: "Black Division" },
];

export const WINDOW_OPTIONS: { value: MatchupRecordWindow; label: string }[] = [
  { value: "regular", label: "Regular Season" },
  { value: "playoffs", label: "Playoffs" },
  { value: "full", label: "Full Season" },
];

export const MANAGERS_OPTIONS: { value: MatchupRecordManagers; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
];

export const CATEGORY_OPTIONS: { value: MatchupRecordCategory; label: string }[] = [
  { value: "scoring", label: "Scoring" },
  { value: "margins", label: "Margins & Drama" },
];

function pick<T extends string>(value: string | string[] | undefined, allowed: readonly T[], fallback: T): T {
  const v = Array.isArray(value) ? value[0] : value;
  return (allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback;
}

export const parseScope = (v?: string | string[]) =>
  pick<MatchupRecordScope>(v, ["vffl", "red", "black"], MATCHUP_RECORD_DEFAULTS.scope);
export const parseWindow = (v?: string | string[]) =>
  pick<MatchupRecordWindow>(v, ["regular", "playoffs", "full"], MATCHUP_RECORD_DEFAULTS.window);
export const parseManagers = (v?: string | string[]) =>
  pick<MatchupRecordManagers>(v, ["all", "active"], MATCHUP_RECORD_DEFAULTS.managers);
export const parseCategory = (v?: string | string[]) =>
  pick<MatchupRecordCategory>(v, ["scoring", "margins"], MATCHUP_RECORD_DEFAULTS.category);

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export type MatchupRecordKey =
  | "highest_team_score"
  | "lowest_team_score"
  | "highest_combined_score"
  | "lowest_combined_score"
  | "biggest_blowout"
  | "narrowest_win"
  | "highest_score_in_loss"
  | "lowest_score_in_win"
  | "largest_share_of_game";

export interface MatchupRecordEntry {
  rank: number;
  season: number;
  week: number;
  /** Division of the record-holding team, e.g. "Red" | "Black". */
  division: string;
  managerName: string;
  teamName: string;
  opponentManagerName: string;
  opponentTeamName: string;
  teamScore: number;
  opponentScore: number;
  /** Raw numeric value used for ranking (score, margin, combined, or share 0–1). */
  recordValue: number;
  /** Display string, e.g. "187.42", "+64.10", "68.4%". */
  recordValueFormatted: string;
  /** e.g. "vs. Jane Doe (Team Name) · 187.42 – 123.32" */
  supplementalText: string;
}

export interface SeasonRecordSummary {
  season: number;
  topRecord: MatchupRecordEntry;
  /** #1 for each week of that season, ordered by week ascending. */
  weeklyLeaders: MatchupRecordEntry[];
}

export interface MatchupRecordCardData {
  key: MatchupRecordKey;
  category: MatchupRecordCategory;
  title: string;
  definition: string;
  podium: [MatchupRecordEntry?, MatchupRecordEntry?, MatchupRecordEntry?];
  /** Ordered by season descending (most recent first). */
  seasons: SeasonRecordSummary[];
}

export interface WeekMatchupGame {
  season: number;
  week: number;
  division: string;
  homeManager: string;
  homeTeam: string;
  homeScore: number;
  awayManager: string;
  awayTeam: string;
  awayScore: number;
  matchupType: string;
}

/** Static metadata — order defines card order within each category. */
export const MATCHUP_RECORD_META: {
  key: MatchupRecordKey;
  category: MatchupRecordCategory;
  title: string;
  definition: string;
}[] = [
  { key: "highest_team_score", category: "scoring", title: "Highest Team Score", definition: "Highest single-game team score." },
  { key: "lowest_team_score", category: "scoring", title: "Lowest Team Score", definition: "Lowest single-game team score." },
  { key: "highest_combined_score", category: "scoring", title: "Highest Combined Score", definition: "Highest combined score of both teams in a matchup." },
  { key: "lowest_combined_score", category: "scoring", title: "Lowest Combined Score", definition: "Lowest combined score of both teams in a matchup." },
  { key: "biggest_blowout", category: "margins", title: "Biggest Blowout", definition: "Widest margin of victory." },
  { key: "narrowest_win", category: "margins", title: "Narrowest Win", definition: "Narrowest margin of victory (ties excluded)." },
  { key: "highest_score_in_loss", category: "margins", title: "Highest Score in a Loss", definition: "Highest score by a losing team." },
  { key: "lowest_score_in_win", category: "margins", title: "Lowest Score in a Win", definition: "Lowest score by a winning team." },
  { key: "largest_share_of_game", category: "margins", title: "Largest Share of the Game", definition: "Largest share of the combined score (team score ÷ combined score)." },
];
