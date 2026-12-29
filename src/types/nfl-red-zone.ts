/**
 * Shared TypeScript contract for the VFFL NFL Red Zone page
 * (`/vffl/nfl-red-zone`).
 *
 *  - `src/db/queries/nfl-red-zone.ts` produces these shapes from Drizzle
 *    queries against `nfl.games`, `nfl.teams`, `nfl.vw_fantasy_games`,
 *    `nfl.vw_standings`, `nfl.vw_fantasy_standings`, and `vffl.vw_player_stats`.
 */

import type { Table, View } from "drizzle-orm";
import type {
  nflGames,
  nflTeams,
  nflVwFantasyGames,
  nflVwFantasyStandings,
  nflVwStandings,
  vfflVwPlayerStats,
} from "@/db/schema";

// Polymorphic view/table select model helper (avoids TS2344 on pgView definitions)
export type InferSelectModel<T extends Table | View> = T["$inferSelect"];

export type NflTeamSchemaRow = InferSelectModel<typeof nflTeams>;
export type NflGameSchemaRow = InferSelectModel<typeof nflGames>;
export type NflFantasyGameSchemaRow = InferSelectModel<typeof nflVwFantasyGames>;
export type NflStandingSchemaRow = InferSelectModel<typeof nflVwStandings>;
export type NflFantasyStandingSchemaRow = InferSelectModel<typeof nflVwFantasyStandings>;
export type VfflPlayerStatSchemaRow = InferSelectModel<typeof vfflVwPlayerStats>;

// ---------------------------------------------------------------------------
// Constants & Ordering
// ---------------------------------------------------------------------------

export const NFL_FANTASY_POSITIONS = [
  "QB",
  "RB",
  "WR",
  "TE",
  "D/ST",
  "K",
] as const;

export type NflFantasyPosition = (typeof NFL_FANTASY_POSITIONS)[number];

export const NFL_CONFERENCES = ["AFC", "NFC"] as const;
export type NflConference = (typeof NFL_CONFERENCES)[number];

export const NFL_DIVISIONS = ["North", "South", "East", "West"] as const;
export type NflDivision = (typeof NFL_DIVISIONS)[number];

// ---------------------------------------------------------------------------
// URL Filter Parsing
// ---------------------------------------------------------------------------

export interface NflRedZoneFilters {
  season: number | null;
  week: number | null;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePositiveIntParam(
  value?: string | string[]
): number | null {
  const v = firstParam(value);
  if (!v || !/^\d+$/.test(v)) return null;
  const parsed = Number.parseInt(v, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseNflRedZoneFilters(params: {
  season?: string | string[];
  week?: string | string[];
}): NflRedZoneFilters {
  return {
    season: parsePositiveIntParam(params.season),
    week: parsePositiveIntParam(params.week),
  };
}

// ---------------------------------------------------------------------------
// Seasons & Weeks
// ---------------------------------------------------------------------------

export interface NflRedZoneSeasonsAndWeeks {
  seasons: number[];
  weeksBySeason: Record<number, number[]>;
  weeks: number[];
  latestSeason: number;
  latestWeek: number;
  selectedSeason: number;
}

// ---------------------------------------------------------------------------
// Matchups & Fantasy Scoring Breakdown
// ---------------------------------------------------------------------------

export interface NflRedZoneTeamMeta {
  teamId: NflTeamSchemaRow["id"];
  abbreviation: NflTeamSchemaRow["abbreviation"];
  displayName: NflTeamSchemaRow["displayName"];
  shortDisplayName: string;
  name: NflTeamSchemaRow["name"];
  location: NflTeamSchemaRow["location"];
  conference: NflConference;
  division: NflDivision;
  logo: NflTeamSchemaRow["logoUrl"];
  logoDark: NflTeamSchemaRow["logoDarkUrl"];
  color: NflTeamSchemaRow["color"];
  alternateColor: NflTeamSchemaRow["alternateColor"];
}

export interface NflRedZoneQuarterScores {
  q1: NflGameSchemaRow["homeQ1"];
  q2: NflGameSchemaRow["homeQ2"];
  q3: NflGameSchemaRow["homeQ3"];
  q4: NflGameSchemaRow["homeQ4"];
  ot: NflGameSchemaRow["homeOt"];
  final: NflGameSchemaRow["homeScore"];
}

export type NflRedZonePositionalTotals = Record<NflFantasyPosition, number>;

export interface NflRedZonePlayerEntry {
  playerId: NonNullable<VfflPlayerStatSchemaRow["playerId"]>;
  playerName: string;
  position: NflFantasyPosition;
  actualFpts: number;
}

export type NflRedZonePlayersByPosition = Record<
  NflFantasyPosition,
  NflRedZonePlayerEntry[]
>;

export type PositionalBattleWinner = "away" | "home" | "tie";

export interface NflRedZonePositionalBattle {
  position: NflFantasyPosition;
  awayFpts: number;
  homeFpts: number;
  diff: number;
  winner: PositionalBattleWinner;
}

export interface NflRedZoneFantasySummary {
  awayTotal: number;
  homeTotal: number;
  awayByPosition: NflRedZonePositionalTotals;
  homeByPosition: NflRedZonePositionalTotals;
  fptsMargin: number;
  fptsWinnerId: number | null;
  isOutcomeFlipped: boolean;
  awayPlayerCount: number;
  homePlayerCount: number;
}

export interface NflRedZoneModalPayload {
  awayPlayersByPosition: NflRedZonePlayersByPosition;
  homePlayersByPosition: NflRedZonePlayersByPosition;
  positionalBattles: NflRedZonePositionalBattle[];
}

export interface NflRedZoneMatchup {
  gameId: NflGameSchemaRow["id"];
  seasonYear: NflGameSchemaRow["seasonYear"];
  seasonType: NflGameSchemaRow["seasonType"];
  week: NflGameSchemaRow["week"];
  roundName: NflGameSchemaRow["roundName"];
  kickoffTime: string | null;
  status: NflGameSchemaRow["status"];
  statusDetail: NflGameSchemaRow["statusDetail"];
  venueName: NflGameSchemaRow["venueName"];
  venueCity: NflGameSchemaRow["venueCity"];
  venueState: NflGameSchemaRow["venueState"];
  isIndoor: NflGameSchemaRow["isIndoor"];
  isNeutralSite: NflGameSchemaRow["isNeutralSite"];
  broadcastNetwork: NflGameSchemaRow["broadcast"];
  awayTeam: NflRedZoneTeamMeta;
  homeTeam: NflRedZoneTeamMeta;
  awayScore: NflRedZoneQuarterScores;
  homeScore: NflRedZoneQuarterScores;
  realWinnerId: number | null;
  realMargin: number | null;
  fantasy: NflRedZoneFantasySummary;
  modalPayload: NflRedZoneModalPayload;
}

// ---------------------------------------------------------------------------
// Standings (Real-World & Fantasy)
// ---------------------------------------------------------------------------

export interface NflRedZoneStandingRow {
  teamId: NonNullable<NflStandingSchemaRow["teamId"]>;
  abbreviation: string;
  displayName: string;
  shortDisplayName: string;
  location: string;
  logo: string | null;
  conference: NflConference;
  division: NflDivision;
  gamesPlayed: number;
  divisionRank: number;
  conferenceRank: number;
  leagueRank: number;
  standingDiff: number | null;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pointsFor: number;
  pointsAgainst: number;
  pointsDiff: number;
  avgPointsDiff: number;
  // Populated on fantasy standings rows for real-vs-fantasy comparison
  realWins?: number | null;
  realLosses?: number | null;
  realTies?: number | null;
  realLeagueRank?: number | null;
  rankDiffVsReal?: number | null;
}

export interface NflRedZoneDivisionStandings {
  conference: NflConference;
  division: NflDivision;
  teams: NflRedZoneStandingRow[];
}

export interface NflRedZoneConferenceStandings {
  conference: NflConference;
  divisions: NflRedZoneDivisionStandings[];
}

export interface NflRedZoneStandingsData {
  seasonYear: number;
  requestedWeek: number;
  effectiveWeek: number;
  real: NflRedZoneConferenceStandings[];
  fantasy: NflRedZoneConferenceStandings[];
}

// ---------------------------------------------------------------------------
// Combined Page Payload
// ---------------------------------------------------------------------------

export interface NflRedZonePageData {
  seasonsAndWeeks: NflRedZoneSeasonsAndWeeks;
  selectedSeason: number;
  selectedWeek: number;
  matchups: NflRedZoneMatchup[];
  standings: NflRedZoneStandingsData;
}
