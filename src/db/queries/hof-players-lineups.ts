/**
 * Server-side database queries for the VFFL "Hall of Fame: Players & Lineups" page.
 *
 * Contract: src/types/hof-players-lineups.ts
 *
 * Schema notes (verified against live Neon PostgreSQL `vffl` namespace):
 *  - `vffl.leagues` only stores active-season rows; join strictly on `league_id` ONLY.
 *  - Starting lineup slots: `slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21')`.
 *  - Optimal lineup slot rules:
 *      * 2023:  1 QB, 2 RB, 2 WR, 1 TE, 2 FLEX (RB/WR/TE), 1 D/ST, 1 K
 *      * 2024+: 1 QB, 1 RB, 1 WR, 1 TE, 4 FLEX (RB/WR/TE), 1 D/ST, 1 K
 *  - Completed matchups: `week > 0`, both manager IDs present, both scores NOT NULL,
 *    and NOT `(home_score = 0 AND away_score = 0)`.
 *  - Window matchup_type mapping (matching `src/db/queries/matchup-records.ts`):
 *      * regular:  'Regular Season'
 *      * playoffs: 'Wild Card', 'Semifinals', 'Championship', 'Money Game'
 *      * all:      regular + playoffs (excludes Consolation, Round Robin, Bye Week)
 *  - Raw stat IDs in `vffl.matchup_player_stats`:
 *      * Field Goal Yards Made: `'214'`
 *      * Defensive TDs (D/ST):  `'defensivePlusSpecialTeamsTouchdowns'` (D/ST only)
 *      * Fumbles (D/ST):        `'defensiveFumbles'` (D/ST fumble recoveries, 2 pts each)
 */

import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  LINEUP_MANAGEMENT_RECORDS,
  PLAYER_PERFORMANCE_RECORDS,
  RAW_STAT_RECORDS,
  type EntityType,
  type HofFilterOptions,
  type HofLeagueFilter,
  type HofPlayersLineupsFilters,
  type HofRecordCardData,
  type HofRowEntry,
  type HofScopeFilter,
  type HofTimeframe,
  type HofWindowFilter,
  type RecordBackingColumn,
  type RecordBackingPayload,
  type SeasonLeaderGroup,
} from "@/types/hof-players-lineups";

// ---------------------------------------------------------------------------
// Constants & SQL Fragment Helpers
// ---------------------------------------------------------------------------

const REGULAR_SEASON_TYPES = ["Regular Season"] as const;
const WINNERS_BRACKET_TYPES = [
  "Wild Card",
  "Semifinals",
  "Championship",
  "Money Game",
] as const;

const RAW_STAT_IDS = [
  "passingYards",
  "passingTouchdowns",
  "passingInterceptions",
  "passingCompletions",
  "passingAttempts",
  "rushingYards",
  "rushingTouchdowns",
  "rushingAttempts",
  "receivingReceptions",
  "receivingTargets",
  "receivingYards",
  "receivingTouchdowns",
  "defensivePlusSpecialTeamsTouchdowns",
  "madeFieldGoals",
  "attemptedFieldGoals",
  "214",
  "defensiveFumbles",
] as const;

const STAT_META_BY_KEY = new Map(RAW_STAT_RECORDS.map((r) => [r.statKey, r]));

function matchupTypesForWindow(window: HofWindowFilter): readonly string[] {
  switch (window) {
    case "playoffs":
      return WINNERS_BRACKET_TYPES;
    case "regular":
      return REGULAR_SEASON_TYPES;
    case "all":
    default:
      return [...REGULAR_SEASON_TYPES, ...WINNERS_BRACKET_TYPES];
  }
}

function windowFilterSql(window: HofWindowFilter, alias = "m"): SQL {
  const types = matchupTypesForWindow(window);
  return sql`${sql.raw(alias)}.matchup_type IN (${sql.join(
    types.map((t) => sql`${t}`),
    sql`, `
  )})`;
}

function leagueFilterSql(league: HofLeagueFilter, alias = "ll"): SQL {
  if (league === "red") return sql`${sql.raw(alias)}.name ILIKE '%Red%'`;
  if (league === "black") return sql`${sql.raw(alias)}.name ILIKE '%Black%'`;
  return sql`TRUE`;
}

function managerFilterSql(manager: string, alias = "mr"): SQL {
  if (manager === "all" || !/^\d+$/.test(manager)) return sql`TRUE`;
  return sql`${sql.raw(alias)}.manager_id = ${Number(manager)}`;
}

function nflFilterSql(nfl: string, alias = "n"): SQL {
  if (nfl === "all") return sql`TRUE`;
  return sql`${sql.raw(alias)}.abbrev = ${nfl}`;
}

function positionFilterSql(position: string, alias = "p"): SQL {
  if (position === "all") return sql`TRUE`;
  return sql`${sql.raw(alias)}."position" = ${position}`;
}

function scopeFilterSql(scope: HofScopeFilter, alias = "mr"): SQL {
  if (scope === "starter") {
    return sql`${sql.raw(alias)}.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21')`;
  }
  return sql`TRUE`;
}

const MANAGER_NAME_EXPR = (alias: string) =>
  sql.raw(`(INITCAP(${alias}.first_name) || ' ' || UPPER(LEFT(${alias}.last_name, 1)) || '.')`);

const LEAGUE_LOOKUP_CTE = sql`
  league_lookup AS (
    SELECT DISTINCT ON (league_id) league_id, name
    FROM vffl.leagues
    ORDER BY league_id, season_year DESC
  )
`;

const LATEST_TEAM_CTE = sql`
  latest_teams AS (
    SELECT DISTINCT ON (manager_id)
      manager_id,
      team_name,
      league_id
    FROM vffl.teams
    ORDER BY manager_id, season_year DESC, id DESC
  )
`;

function completedMatchupsCte(filters: HofPlayersLineupsFilters): SQL {
  return sql`
    completed_matchups AS (
      SELECT
        m.id AS matchup_id,
        m.season_year,
        m.league_id,
        m.week,
        m.matchup_type,
        CASE
          WHEN ll.name ILIKE '%Red%' THEN 'Red'
          WHEN ll.name ILIKE '%Black%' THEN 'Black'
          ELSE COALESCE(ll.name, 'VFFL')
        END AS division
      FROM vffl.matchups m
      LEFT JOIN league_lookup ll ON m.league_id = ll.league_id
      WHERE m.week > 0
        AND m.home_manager_id IS NOT NULL
        AND m.away_manager_id IS NOT NULL
        AND m.home_score IS NOT NULL
        AND m.away_score IS NOT NULL
        AND NOT (m.home_score = 0 AND m.away_score = 0)
        AND ${windowFilterSql(filters.window, "m")}
        AND ${leagueFilterSql(filters.league, "ll")}
    )
  `;
}

// ---------------------------------------------------------------------------
// Formatting Helpers
// ---------------------------------------------------------------------------

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function fmtDec(n: number, digits = 2): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

function safeDiv(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

function buildPodiumAndGroups(
  rows: (HofRowEntry & { overallRank: number; seasonRank?: number })[],
  grain: "career" | "season" | "game"
): {
  podium: [HofRowEntry?, HofRowEntry?, HofRowEntry?];
  allTimeTop20?: HofRowEntry[];
  seasons?: SeasonLeaderGroup[];
} {
  const podiumRows = rows
    .filter((r) => r.overallRank <= 3)
    .sort((a, b) => a.overallRank - b.overallRank);

  const stripMeta = (
    r: HofRowEntry & { overallRank: number; seasonRank?: number },
    rank: number
  ): HofRowEntry => ({
    rank,
    entityType: r.entityType,
    playerId: r.playerId,
    playerName: r.playerName,
    position: r.position,
    nflTeam: r.nflTeam,
    managerId: r.managerId,
    managerName: r.managerName,
    teamName: r.teamName,
    seasonYear: r.seasonYear,
    week: r.week,
    division: r.division,
    primaryValue: r.primaryValue,
    primaryFormatted: r.primaryFormatted,
    supplementalText: r.supplementalText,
    backingKey: r.backingKey,
  });

  const podium: [HofRowEntry?, HofRowEntry?, HofRowEntry?] = [
    podiumRows[0] ? stripMeta(podiumRows[0], 1) : undefined,
    podiumRows[1] ? stripMeta(podiumRows[1], 2) : undefined,
    podiumRows[2] ? stripMeta(podiumRows[2], 3) : undefined,
  ];

  if (grain === "career") {
    const allTimeTop20 = rows
      .filter((r) => r.overallRank <= 20)
      .sort((a, b) => a.overallRank - b.overallRank)
      .map((r) => stripMeta(r, r.overallRank));
    return { podium, allTimeTop20 };
  }

  const seasonBuckets = new Map<
    number,
    (HofRowEntry & { overallRank: number; seasonRank?: number })[]
  >();
  for (const r of rows) {
    if (r.seasonYear == null) continue;
    if (r.seasonRank != null && r.seasonRank <= 20) {
      const list = seasonBuckets.get(r.seasonYear);
      if (list) list.push(r);
      else seasonBuckets.set(r.seasonYear, [r]);
    }
  }

  const seasons: SeasonLeaderGroup[] = [...seasonBuckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([seasonYear, list]) => {
      const sorted = list
        .sort((a, b) => (a.seasonRank ?? 99) - (b.seasonRank ?? 99))
        .map((r, idx) => stripMeta(r, r.seasonRank ?? idx + 1));
      return {
        seasonYear,
        leader: sorted[0],
        top20: sorted,
      };
    })
    .filter((g) => Boolean(g.leader));

  return { podium, seasons };
}

// ---------------------------------------------------------------------------
// 1. getHofFilterOptions
// ---------------------------------------------------------------------------

interface ManagerOptionRow extends Record<string, unknown> {
  id: number;
  name: string;
}

interface NflOptionRow extends Record<string, unknown> {
  abbrev: string;
  location: string | null;
  name: string | null;
}

export async function getHofFilterOptions(): Promise<HofFilterOptions> {
  const [mgrRes, nflRes] = await Promise.all([
    db.execute<ManagerOptionRow>(sql`
      SELECT
        mg.id::int AS id,
        (INITCAP(mg.first_name) || ' ' || UPPER(LEFT(mg.last_name, 1))) AS name
      FROM vffl.managers mg
      WHERE EXISTS (
        SELECT 1 FROM vffl.matchup_rosters mr WHERE mr.manager_id = mg.id
      )
      ORDER BY LOWER(mg.first_name), LOWER(mg.last_name)
    `),
    db.execute<NflOptionRow>(sql`
      SELECT abbrev, location, name
      FROM vffl.nfl
      ORDER BY abbrev ASC
    `),
  ]);

  return {
    managers: (mgrRes.rows ?? []).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
    })),
    nflTeams: (nflRes.rows ?? []).map((r) => {
      const fullName = [r.location, r.name].filter(Boolean).join(" ").trim();
      return {
        abbrev: String(r.abbrev),
        label: fullName ? `${r.abbrev} — ${fullName}` : String(r.abbrev),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// 2. Category 1: Player Performances (5 Cards)
// ---------------------------------------------------------------------------

interface PlayerPerfRow extends Record<string, unknown> {
  record_key: string;
  player_id: number;
  player_name: string;
  position: string;
  nfl_team: string | null;
  manager_id: number;
  manager_name: string | null;
  team_name: string | null;
  season_year: number | null;
  league_id: number | null;
  week: number | null;
  matchup_id: number | null;
  division: string | null;
  primary_value: string | number;
  supp_a: string | number;
  supp_b: string | number;
  overall_rank: number;
  season_rank: number;
}

async function getPlayerPerformancesCards(
  filters: HofPlayersLineupsFilters
): Promise<HofRecordCardData[]> {
  const basePlayerWhere = sql`
    ${managerFilterSql(filters.manager, "mr")}
    AND ${nflFilterSql(filters.nfl, "n")}
    AND ${positionFilterSql(filters.position, "p")}
  `;
  const scopeWhere = scopeFilterSql(filters.scope, "mr");

  const [gameRes, seasonRes, careerPtsRes, workhorsesRes, franchiseRes] =
    await Promise.all([
      // 1. Best Player Game
      db.execute<PlayerPerfRow>(sql`
        WITH
        ${LEAGUE_LOOKUP_CTE},
        ${completedMatchupsCte(filters)},
        base AS (
          SELECT
            mr.id AS roster_id,
            cm.matchup_id,
            cm.season_year,
            cm.league_id,
            cm.week,
            cm.division,
            mr.manager_id,
            mr.player_id,
            p.name AS player_name,
            p."position" AS position,
            n.abbrev AS nfl_team,
            ${MANAGER_NAME_EXPR("mg")} AS manager_name,
            t.team_name,
            ROUND(COALESCE(mr.actual_fpts, 0)::numeric, 2) AS primary_value,
            ROUND(COALESCE(mr.proj_fpts, 0)::numeric, 2) AS supp_a
          FROM vffl.matchup_rosters mr
          JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
          JOIN vffl.players p ON p.id = mr.player_id
          LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
          LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
          LEFT JOIN vffl.teams t
            ON t.manager_id = mr.manager_id AND t.league_id = cm.league_id AND t.season_year = cm.season_year
          WHERE ${basePlayerWhere} AND ${scopeWhere}
        ),
        ranked AS (
          SELECT
            'best_player_game'::text AS record_key,
            b.*,
            0::numeric AS supp_b,
            ROW_NUMBER() OVER (ORDER BY b.primary_value DESC, b.season_year ASC, b.week ASC, b.roster_id ASC)::int AS overall_rank,
            ROW_NUMBER() OVER (PARTITION BY b.season_year ORDER BY b.primary_value DESC, b.week ASC, b.roster_id ASC)::int AS season_rank
          FROM base b
        )
        SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
      `),

      // 2. Best Player Season (grouped by season_year, league_id, player_id to prevent Red+Black double-counting)
      db.execute<PlayerPerfRow>(sql`
        WITH
        ${LEAGUE_LOOKUP_CTE},
        ${completedMatchupsCte(filters)},
        agg AS (
          SELECT
            cm.season_year,
            cm.league_id,
            MAX(cm.division) AS division,
            mr.player_id,
            p.name AS player_name,
            p."position" AS position,
            n.abbrev AS nfl_team,
            (ARRAY_AGG(mr.manager_id ORDER BY cm.week DESC, cm.matchup_id DESC))[1] AS manager_id,
            ROUND(SUM(COALESCE(mr.actual_fpts, 0))::numeric, 2) AS primary_value,
            ROUND(SUM(COALESCE(mr.proj_fpts, 0))::numeric, 2) AS supp_a
          FROM vffl.matchup_rosters mr
          JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
          JOIN vffl.players p ON p.id = mr.player_id
          LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
          WHERE ${basePlayerWhere} AND ${scopeWhere}
          GROUP BY cm.season_year, cm.league_id, mr.player_id, p.name, p."position", n.abbrev
        ),
        enriched AS (
          SELECT
            'best_player_season'::text AS record_key,
            a.player_id,
            a.player_name,
            a.position,
            a.nfl_team,
            a.manager_id,
            ${MANAGER_NAME_EXPR("mg")} AS manager_name,
            t.team_name,
            a.season_year,
            a.league_id,
            NULL::int AS week,
            NULL::int AS matchup_id,
            a.division,
            a.primary_value,
            a.supp_a,
            0::numeric AS supp_b
          FROM agg a
          LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
          LEFT JOIN vffl.teams t
            ON t.manager_id = a.manager_id AND t.league_id = a.league_id AND t.season_year = a.season_year
        ),
        ranked AS (
          SELECT
            e.*,
            ROW_NUMBER() OVER (ORDER BY e.primary_value DESC, e.season_year ASC, e.player_id ASC)::int AS overall_rank,
            ROW_NUMBER() OVER (PARTITION BY e.season_year ORDER BY e.primary_value DESC, e.player_id ASC)::int AS season_rank
          FROM enriched e
        )
        SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
      `),

      // 3. Most Career Season Points
      db.execute<PlayerPerfRow>(sql`
        WITH
        ${LEAGUE_LOOKUP_CTE},
        ${LATEST_TEAM_CTE},
        ${completedMatchupsCte(filters)},
        agg AS (
          SELECT
            mr.player_id,
            p.name AS player_name,
            p."position" AS position,
            n.abbrev AS nfl_team,
            (ARRAY_AGG(mr.manager_id ORDER BY cm.season_year DESC, cm.week DESC, cm.matchup_id DESC))[1] AS manager_id,
            (ARRAY_AGG(cm.division ORDER BY cm.season_year DESC, cm.week DESC, cm.matchup_id DESC))[1] AS division,
            ROUND(SUM(COALESCE(mr.actual_fpts, 0))::numeric, 2) AS primary_value,
            ROUND(SUM(COALESCE(mr.proj_fpts, 0))::numeric, 2) AS supp_a
          FROM vffl.matchup_rosters mr
          JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
          JOIN vffl.players p ON p.id = mr.player_id
          LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
          WHERE ${basePlayerWhere} AND ${scopeWhere}
          GROUP BY mr.player_id, p.name, p."position", n.abbrev
        ),
        ranked AS (
          SELECT
            'most_career_season_points'::text AS record_key,
            a.player_id,
            a.player_name,
            a.position,
            a.nfl_team,
            a.manager_id,
            ${MANAGER_NAME_EXPR("mg")} AS manager_name,
            lt.team_name,
            NULL::int AS season_year,
            NULL::int AS league_id,
            NULL::int AS week,
            NULL::int AS matchup_id,
            a.division,
            a.primary_value,
            a.supp_a,
            0::numeric AS supp_b,
            ROW_NUMBER() OVER (ORDER BY a.primary_value DESC, a.player_id ASC)::int AS overall_rank,
            0::int AS season_rank
          FROM agg a
          LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
          LEFT JOIN latest_teams lt ON lt.manager_id = a.manager_id
        )
        SELECT * FROM ranked WHERE overall_rank <= 20
      `),

      // 4. League Workhorses (Most starts across all seasons; supp = X / Y games (Z.Z%))
      db.execute<PlayerPerfRow>(sql`
        WITH
        ${LEAGUE_LOOKUP_CTE},
        ${LATEST_TEAM_CTE},
        ${completedMatchupsCte(filters)},
        agg AS (
          SELECT
            mr.player_id,
            p.name AS player_name,
            p."position" AS position,
            n.abbrev AS nfl_team,
            (ARRAY_AGG(mr.manager_id ORDER BY cm.season_year DESC, cm.week DESC, cm.matchup_id DESC))[1] AS manager_id,
            (ARRAY_AGG(cm.division ORDER BY cm.season_year DESC, cm.week DESC, cm.matchup_id DESC))[1] AS division,
            COUNT(*) FILTER (WHERE mr.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21'))::int AS starts,
            COUNT(*) FILTER (
              WHERE NOT (
                mr.slot_position IN ('BE', 'IR', 'Bench', '20', '21')
                AND COALESCE(mr.proj_fpts, 0) = 0
                AND COALESCE(mr.actual_fpts, 0) = 0
              )
            )::int AS total_rostered,
            ROUND(SUM(COALESCE(mr.actual_fpts, 0)) FILTER (WHERE mr.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21'))::numeric, 2) AS starter_pts
          FROM vffl.matchup_rosters mr
          JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
          JOIN vffl.players p ON p.id = mr.player_id
          LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
          WHERE ${basePlayerWhere}
          GROUP BY mr.player_id, p.name, p."position", n.abbrev
          HAVING COUNT(*) FILTER (WHERE mr.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21')) > 0
        ),
        ranked AS (
          SELECT
            'league_workhorses'::text AS record_key,
            a.player_id,
            a.player_name,
            a.position,
            a.nfl_team,
            a.manager_id,
            ${MANAGER_NAME_EXPR("mg")} AS manager_name,
            lt.team_name,
            NULL::int AS season_year,
            NULL::int AS league_id,
            NULL::int AS week,
            NULL::int AS matchup_id,
            a.division,
            a.starts::numeric AS primary_value,
            a.total_rostered::numeric AS supp_a,
            COALESCE(a.starter_pts, 0)::numeric AS supp_b,
            ROW_NUMBER() OVER (ORDER BY a.starts DESC, COALESCE(a.starter_pts, 0) DESC, a.player_id ASC)::int AS overall_rank,
            0::int AS season_rank
          FROM agg a
          LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
          LEFT JOIN latest_teams lt ON lt.manager_id = a.manager_id
        )
        SELECT * FROM ranked WHERE overall_rank <= 20
      `),

      // 5. Franchise Players (Most actual fpts for a single manager)
      db.execute<PlayerPerfRow>(sql`
        WITH
        ${LEAGUE_LOOKUP_CTE},
        ${LATEST_TEAM_CTE},
        ${completedMatchupsCte(filters)},
        agg AS (
          SELECT
            mr.player_id,
            mr.manager_id,
            p.name AS player_name,
            p."position" AS position,
            n.abbrev AS nfl_team,
            (ARRAY_AGG(cm.division ORDER BY cm.season_year DESC, cm.week DESC, cm.matchup_id DESC))[1] AS division,
            ROUND(SUM(COALESCE(mr.actual_fpts, 0))::numeric, 2) AS primary_value,
            ROUND(SUM(COALESCE(mr.proj_fpts, 0))::numeric, 2) AS supp_a
          FROM vffl.matchup_rosters mr
          JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
          JOIN vffl.players p ON p.id = mr.player_id
          LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
          WHERE ${basePlayerWhere} AND ${scopeWhere}
          GROUP BY mr.player_id, mr.manager_id, p.name, p."position", n.abbrev
        ),
        ranked AS (
          SELECT
            'franchise_players'::text AS record_key,
            a.player_id,
            a.player_name,
            a.position,
            a.nfl_team,
            a.manager_id,
            ${MANAGER_NAME_EXPR("mg")} AS manager_name,
            lt.team_name,
            NULL::int AS season_year,
            NULL::int AS league_id,
            NULL::int AS week,
            NULL::int AS matchup_id,
            a.division,
            a.primary_value,
            a.supp_a,
            0::numeric AS supp_b,
            ROW_NUMBER() OVER (ORDER BY a.primary_value DESC, a.player_id ASC, a.manager_id ASC)::int AS overall_rank,
            0::int AS season_rank
          FROM agg a
          LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
          LEFT JOIN latest_teams lt ON lt.manager_id = a.manager_id
        )
        SELECT * FROM ranked WHERE overall_rank <= 20
      `),
    ]);

  const rowsByKey = new Map<string, PlayerPerfRow[]>([
    ["best_player_game", gameRes.rows ?? []],
    ["best_player_season", seasonRes.rows ?? []],
    ["most_career_season_points", careerPtsRes.rows ?? []],
    ["league_workhorses", workhorsesRes.rows ?? []],
    ["franchise_players", franchiseRes.rows ?? []],
  ]);

  return PLAYER_PERFORMANCE_RECORDS.map((meta) => {
    const rawRows = rowsByKey.get(meta.recordKey) ?? [];
    const mapped = rawRows.map((r) => {
      const val = Number(r.primary_value);
      const suppA = Number(r.supp_a);
      let primaryFormatted: string;
      let supplementalText: string | null;
      let backingKey: string;

      if (meta.recordKey === "league_workhorses") {
        primaryFormatted = fmtInt(val);
        const pct = safeDiv(val, suppA) * 100;
        supplementalText = `${fmtInt(val)} / ${fmtInt(suppA)} games (${fmtPct(pct, 1)})`;
        backingKey = `pp:league_workhorses:career:${r.player_id}`;
      } else if (meta.recordKey === "best_player_game") {
        primaryFormatted = fmtDec(val, 2);
        supplementalText = `Proj: ${fmtDec(suppA, 2)}`;
        backingKey = `pp:best_player_game:game:${r.matchup_id}:${r.manager_id}:${r.player_id}`;
      } else if (meta.recordKey === "best_player_season") {
        primaryFormatted = fmtDec(val, 2);
        supplementalText = `Proj: ${fmtDec(suppA, 2)}`;
        backingKey = `pp:best_player_season:season:${r.season_year}:${r.league_id}:${r.player_id}`;
      } else if (meta.recordKey === "franchise_players") {
        primaryFormatted = fmtDec(val, 2);
        supplementalText = `Proj: ${fmtDec(suppA, 2)}`;
        backingKey = `pp:franchise_players:career:${r.player_id}:${r.manager_id}`;
      } else {
        primaryFormatted = fmtDec(val, 2);
        supplementalText = `Proj: ${fmtDec(suppA, 2)}`;
        backingKey = `pp:most_career_season_points:career:${r.player_id}`;
      }

      return {
        rank: Number(r.overall_rank),
        overallRank: Number(r.overall_rank),
        seasonRank: Number(r.season_rank),
        entityType: "player" as const,
        playerId: Number(r.player_id),
        playerName: String(r.player_name),
        position: String(r.position),
        nflTeam: r.nfl_team ? String(r.nfl_team) : undefined,
        managerId: Number(r.manager_id),
        managerName: r.manager_name ? String(r.manager_name) : "Unknown",
        teamName: r.team_name ? String(r.team_name) : "Unknown Team",
        seasonYear: r.season_year != null ? Number(r.season_year) : undefined,
        week: r.week != null ? Number(r.week) : undefined,
        division: r.division ? String(r.division) : undefined,
        primaryValue: val,
        primaryFormatted,
        supplementalText,
        backingKey,
      };
    });

    const { podium, allTimeTop20, seasons } = buildPodiumAndGroups(mapped, meta.grain);
    return {
      recordKey: meta.recordKey,
      category: "player-performances",
      grain: meta.grain,
      entityType: meta.entityType,
      title: meta.title,
      definition: meta.definition,
      podium,
      ...(allTimeTop20 ? { allTimeTop20 } : {}),
      ...(seasons ? { seasons } : {}),
    };
  });
}

// ---------------------------------------------------------------------------
// 3. Category 2: Lineup Management (5 Cards)
// ---------------------------------------------------------------------------

/**
 * Shared CTE computing exact weekly actual & optimal fpts from `vffl.matchup_rosters`.
 * Honors season-specific starting lineup slot rules:
 *  - 2023:  1 QB, 2 RB, 2 WR, 1 TE, 2 FLEX (RB/WR/TE), 1 D/ST, 1 K
 *  - 2024+: 1 QB, 1 RB, 1 WR, 1 TE, 4 FLEX (RB/WR/TE), 1 D/ST, 1 K
 */
function weeklyOptimalCte(filters: HofPlayersLineupsFilters, extraWhere: SQL = sql`TRUE`): SQL {
  return sql`
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)},
    roster_pos_ranked AS (
      SELECT
        cm.matchup_id,
        cm.season_year,
        cm.league_id,
        cm.week,
        cm.matchup_type,
        cm.division,
        mr.manager_id,
        mr.player_id,
        p."position" AS pos,
        mr.slot_position,
        GREATEST(COALESCE(mr.actual_fpts, 0.0::real), 0.0::real)::double precision AS pos_pts,
        COALESCE(mr.actual_fpts, 0.0::real)::double precision AS raw_pts,
        COALESCE(mr.proj_fpts, 0.0::real)::double precision AS proj_pts,
        ROW_NUMBER() OVER (
          PARTITION BY cm.matchup_id, mr.manager_id, p."position"
          ORDER BY COALESCE(mr.actual_fpts, 0.0::real) DESC, COALESCE(mr.proj_fpts, 0.0::real) DESC, mr.id ASC
        ) AS pos_rn
      FROM vffl.matchup_rosters mr
      JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
      JOIN vffl.players p ON p.id = mr.player_id
      WHERE ${managerFilterSql(filters.manager, "mr")}
        AND ${extraWhere}
    ),
    roster_flex_ranked AS (
      SELECT
        rpr.*,
        CASE
          WHEN rpr.season_year = 2023 THEN
            (rpr.pos IN ('QB', 'TE', 'D/ST', 'K') AND rpr.pos_rn = 1 AND rpr.pos_pts > 0)
            OR (rpr.pos IN ('RB', 'WR') AND rpr.pos_rn <= 2 AND rpr.pos_pts > 0)
          ELSE
            (rpr.pos IN ('QB', 'RB', 'WR', 'TE', 'D/ST', 'K') AND rpr.pos_rn = 1 AND rpr.pos_pts > 0)
        END AS is_core_opt,
        CASE
          WHEN rpr.pos IN ('RB', 'WR', 'TE')
            AND rpr.pos_pts > 0
            AND (
              (rpr.season_year = 2023 AND ((rpr.pos IN ('RB', 'WR') AND rpr.pos_rn > 2) OR (rpr.pos = 'TE' AND rpr.pos_rn > 1)))
              OR (rpr.season_year <> 2023 AND rpr.pos_rn > 1)
            )
          THEN ROW_NUMBER() OVER (
            PARTITION BY
              rpr.matchup_id,
              rpr.manager_id,
              (
                rpr.pos IN ('RB', 'WR', 'TE')
                AND rpr.pos_pts > 0
                AND (
                  (rpr.season_year = 2023 AND ((rpr.pos IN ('RB', 'WR') AND rpr.pos_rn > 2) OR (rpr.pos = 'TE' AND rpr.pos_rn > 1)))
                  OR (rpr.season_year <> 2023 AND rpr.pos_rn > 1)
                )
              )
            ORDER BY rpr.pos_pts DESC, rpr.proj_pts DESC, rpr.player_id ASC
          )
          ELSE NULL::bigint
        END AS flex_rn
      FROM roster_pos_ranked rpr
    ),
    roster_opt_flagged AS (
      SELECT
        rfr.*,
        (
          rfr.is_core_opt
          OR (rfr.flex_rn IS NOT NULL AND rfr.flex_rn <= CASE WHEN rfr.season_year = 2023 THEN 2 ELSE 4 END)
        ) AS is_optimal_starter,
        (rfr.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21')) AS is_actual_starter
      FROM roster_flex_ranked rfr
    ),
    weekly_optimal AS (
      SELECT
        rof.matchup_id,
        rof.season_year,
        rof.league_id,
        rof.week,
        rof.matchup_type,
        rof.division,
        rof.manager_id,
        ROUND(SUM(CASE WHEN rof.is_actual_starter THEN rof.raw_pts ELSE 0 END)::numeric, 2) AS wk_act_fpts,
        ROUND(SUM(CASE WHEN rof.is_optimal_starter THEN rof.pos_pts ELSE 0 END)::numeric, 2) AS wk_opt_fpts
      FROM roster_opt_flagged rof
      GROUP BY rof.matchup_id, rof.season_year, rof.league_id, rof.week, rof.matchup_type, rof.division, rof.manager_id
    )
  `;
}

interface LineupMgmtRow extends Record<string, unknown> {
  record_key: string;
  season_year: number;
  league_id: number;
  week: number | null;
  matchup_id: number | null;
  division: string;
  manager_id: number;
  manager_name: string | null;
  team_name: string | null;
  primary_value: string | number;
  supp_a: string | number;
  supp_b: string | number;
  overall_rank: number;
  season_rank: number;
}

async function getLineupManagementCards(
  filters: HofPlayersLineupsFilters
): Promise<HofRecordCardData[]> {
  const res = await db.execute<LineupMgmtRow>(sql`
    WITH
    ${weeklyOptimalCte(filters)},
    weekly_calc AS (
      SELECT
        wo.*,
        GREATEST(wo.wk_opt_fpts - wo.wk_act_fpts, 0::numeric) AS bench_left,
        CASE WHEN wo.wk_opt_fpts > 0 AND wo.wk_act_fpts >= wo.wk_opt_fpts THEN 1 ELSE 0 END AS is_perfect
      FROM weekly_optimal wo
    ),
    season_agg AS (
      SELECT
        wc.season_year,
        wc.league_id,
        MAX(wc.division) AS division,
        wc.manager_id,
        COUNT(*)::int AS weeks_played,
        SUM(wc.is_perfect)::int AS perfect_weeks,
        ROUND(SUM(wc.wk_act_fpts), 2) AS total_act,
        ROUND(SUM(wc.wk_opt_fpts), 2) AS total_opt,
        ROUND(SUM(wc.bench_left), 2) AS total_left,
        ROUND(AVG(wc.bench_left), 2) AS avg_left,
        ROUND(
          CASE WHEN SUM(wc.wk_opt_fpts) > 0
            THEN (SUM(wc.wk_act_fpts) / SUM(wc.wk_opt_fpts)) * 100.0
            ELSE 0
          END, 2
        ) AS opt_pct,
        ROUND((SUM(wc.is_perfect)::numeric / NULLIF(COUNT(*), 0)) * 100.0, 2) AS perfect_pct
      FROM weekly_calc wc
      GROUP BY wc.season_year, wc.league_id, wc.manager_id
      HAVING SUM(wc.wk_opt_fpts) > 0
    ),
    candidates AS (
      SELECT
        'lineup_optimization'::text AS record_key,
        sa.season_year, sa.league_id, NULL::int AS week, NULL::int AS matchup_id,
        sa.division, sa.manager_id,
        sa.opt_pct AS primary_value,
        sa.total_act AS supp_a,
        sa.total_opt AS supp_b,
        1 AS dir,
        sa.total_act AS tie_a
      FROM season_agg sa
      UNION ALL
      SELECT
        'perfect_lineup_rate',
        sa.season_year, sa.league_id, NULL::int, NULL::int,
        sa.division, sa.manager_id,
        sa.perfect_pct,
        sa.perfect_weeks::numeric,
        sa.weeks_played::numeric,
        1,
        sa.opt_pct
      FROM season_agg sa
      UNION ALL
      SELECT
        'best_bench_discipline',
        sa.season_year, sa.league_id, NULL::int, NULL::int,
        sa.division, sa.manager_id,
        sa.avg_left,
        sa.total_left,
        sa.weeks_played::numeric,
        -1,
        sa.opt_pct
      FROM season_agg sa
      UNION ALL
      SELECT
        'most_points_left_on_bench',
        sa.season_year, sa.league_id, NULL::int, NULL::int,
        sa.division, sa.manager_id,
        sa.avg_left,
        sa.total_left,
        sa.weeks_played::numeric,
        1,
        sa.total_left
      FROM season_agg sa
      UNION ALL
      SELECT
        'highest_optimal_lineup',
        wc.season_year, wc.league_id, wc.week, wc.matchup_id,
        wc.division, wc.manager_id,
        wc.wk_opt_fpts,
        wc.wk_act_fpts,
        CASE WHEN wc.wk_opt_fpts > 0 THEN ROUND((wc.wk_act_fpts / wc.wk_opt_fpts) * 100.0, 1) ELSE 0 END,
        1,
        wc.wk_act_fpts
      FROM weekly_calc wc
    ),
    ranked AS (
      SELECT
        c.record_key,
        c.season_year,
        c.league_id,
        c.week,
        c.matchup_id,
        c.division,
        c.manager_id,
        ${MANAGER_NAME_EXPR("mg")} AS manager_name,
        t.team_name,
        c.primary_value,
        c.supp_a,
        c.supp_b,
        ROW_NUMBER() OVER (
          PARTITION BY c.record_key
          ORDER BY (c.primary_value * c.dir) DESC, c.tie_a DESC, c.season_year ASC, COALESCE(c.week, 0) ASC, c.manager_id ASC
        )::int AS overall_rank,
        ROW_NUMBER() OVER (
          PARTITION BY c.record_key, c.season_year
          ORDER BY (c.primary_value * c.dir) DESC, c.tie_a DESC, COALESCE(c.week, 0) ASC, c.manager_id ASC
        )::int AS season_rank
      FROM candidates c
      LEFT JOIN vffl.managers mg ON mg.id = c.manager_id
      LEFT JOIN vffl.teams t
        ON t.manager_id = c.manager_id AND t.league_id = c.league_id AND t.season_year = c.season_year
    )
    SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
  `);

  const byKey = new Map<string, LineupMgmtRow[]>();
  for (const row of res.rows ?? []) {
    const list = byKey.get(row.record_key);
    if (list) list.push(row);
    else byKey.set(row.record_key, [row]);
  }

  return LINEUP_MANAGEMENT_RECORDS.map((meta) => {
    const rawRows = byKey.get(meta.recordKey) ?? [];
    const mapped = rawRows.map((r) => {
      const val = Number(r.primary_value);
      const suppA = Number(r.supp_a);
      const suppB = Number(r.supp_b);

      let primaryFormatted: string;
      let supplementalText: string | null;
      let backingKey: string;

      switch (meta.recordKey) {
        case "lineup_optimization":
          primaryFormatted = fmtPct(val, 1);
          supplementalText = `${fmtDec(suppA, 1)} / ${fmtDec(suppB, 1)}`;
          backingKey = `lm:lineup_optimization:season:${r.season_year}:${r.league_id}:${r.manager_id}`;
          break;
        case "perfect_lineup_rate":
          primaryFormatted = fmtPct(val, 1);
          supplementalText = `${fmtInt(suppA)} / ${fmtInt(suppB)} weeks`;
          backingKey = `lm:perfect_lineup_rate:season:${r.season_year}:${r.league_id}:${r.manager_id}`;
          break;
        case "best_bench_discipline":
          primaryFormatted = fmtDec(val, 2);
          supplementalText = `${fmtDec(suppA, 1)} total (${fmtInt(suppB)} wks)`;
          backingKey = `lm:best_bench_discipline:season:${r.season_year}:${r.league_id}:${r.manager_id}`;
          break;
        case "most_points_left_on_bench":
          primaryFormatted = fmtDec(val, 2);
          supplementalText = `${fmtDec(suppA, 1)} total (${fmtInt(suppB)} wks)`;
          backingKey = `lm:most_points_left_on_bench:season:${r.season_year}:${r.league_id}:${r.manager_id}`;
          break;
        case "highest_optimal_lineup":
        default:
          primaryFormatted = fmtDec(val, 2);
          supplementalText = `Actual: ${fmtDec(suppA, 2)} (${fmtPct(suppB, 1)} opt)`;
          backingKey = `lm:highest_optimal_lineup:game:${r.matchup_id}:${r.manager_id}`;
          break;
      }

      return {
        rank: Number(r.overall_rank),
        overallRank: Number(r.overall_rank),
        seasonRank: Number(r.season_rank),
        entityType: "manager" as const,
        managerId: Number(r.manager_id),
        managerName: r.manager_name ? String(r.manager_name) : "Unknown",
        teamName: r.team_name ? String(r.team_name) : "Unknown Team",
        seasonYear: Number(r.season_year),
        week: r.week != null ? Number(r.week) : undefined,
        division: String(r.division),
        primaryValue: val,
        primaryFormatted,
        supplementalText,
        backingKey,
      };
    });

    const { podium, seasons } = buildPodiumAndGroups(mapped, meta.grain);
    return {
      recordKey: meta.recordKey,
      category: "lineup-management",
      grain: meta.grain,
      entityType: meta.entityType,
      title: meta.title,
      definition: meta.definition,
      podium,
      ...(seasons ? { seasons } : {}),
    };
  });
}

// ---------------------------------------------------------------------------
// 4. Categories 3 & 4: Team Raw Stats & Player Raw Stats (72 Cards Total)
// ---------------------------------------------------------------------------

interface RawStatRankedRow extends Record<string, unknown> {
  stat_key: string;
  player_id: number | null;
  player_name: string | null;
  position: string | null;
  nfl_team: string | null;
  manager_id: number;
  manager_name: string | null;
  team_name: string | null;
  season_year: number | null;
  league_id: number | null;
  week: number | null;
  matchup_id: number | null;
  division: string | null;
  primary_value: string | number;
  supp_a: string | number;
  supp_b: string | number;
  games_cnt: number;
  seasons_cnt: number;
  overall_rank: number;
  season_rank: number;
}

function formatRawSupplemental(
  statKey: string,
  timeframe: HofTimeframe,
  primary: number,
  suppA: number,
  suppB: number,
  games: number,
  seasons: number
): string | null {
  const isGame = timeframe === "game";
  switch (statKey) {
    case "passing_yards":
      if (isGame) {
        const pct = safeDiv(suppA, suppB) * 100;
        return `${fmtInt(suppA)}/${fmtInt(suppB)} (${fmtPct(pct, 1)})`;
      }
      return `${fmtDec(safeDiv(primary, games), 1)} yds/gm`;

    case "passing_tds":
      if (isGame) return null;
      return `${fmtDec(safeDiv(primary, games), 2)}/gm · ${fmtDec(safeDiv(primary, seasons), 1)}/szn`;

    case "interceptions_thrown": {
      const rate = safeDiv(primary, suppA) * 100;
      return `${fmtInt(suppA)} att · ${fmtPct(rate, 1)}`;
    }

    case "rushing_yards":
      if (isGame) {
        return `${fmtInt(suppA)} att · ${fmtDec(safeDiv(primary, suppA), 1)} yds/att`;
      }
      return `${fmtDec(safeDiv(primary, games), 1)} yds/gm`;

    case "rushing_tds":
      if (isGame) return null;
      return `${fmtDec(safeDiv(primary, games), 2)}/gm · ${fmtDec(safeDiv(primary, seasons), 1)}/szn`;

    case "receptions":
      if (isGame) {
        const rate = safeDiv(primary, suppA) * 100;
        return `${fmtInt(suppA)} tgt (${fmtPct(rate, 1)} catch)`;
      }
      return `${fmtDec(safeDiv(primary, games), 1)}/gm · ${fmtDec(safeDiv(primary, seasons), 1)}/yr`;

    case "receiving_yards":
      if (isGame) {
        return `${fmtInt(suppA)} rec · ${fmtDec(safeDiv(primary, suppA), 1)} yds/rec`;
      }
      return `${fmtDec(safeDiv(primary, games), 1)} yds/gm · ${fmtDec(safeDiv(primary, seasons), 1)}/szn`;

    case "receiving_tds":
      if (isGame) return null;
      return `${fmtDec(safeDiv(primary, games), 2)}/gm · ${fmtDec(safeDiv(primary, seasons), 1)}/szn`;

    case "defensive_tds":
      if (isGame) return null;
      return `${fmtDec(safeDiv(primary, seasons), 2)}/szn`;

    case "field_goals_made": {
      const pct = safeDiv(primary, suppA) * 100;
      return `${fmtInt(primary)}/${fmtInt(suppA)} (${fmtPct(pct, 1)})`;
    }

    case "field_goal_yards_made":
      if (isGame) {
        return `${fmtInt(suppA)} FGs · ${fmtDec(safeDiv(primary, suppA), 1)} yds/FG`;
      }
      return `${fmtDec(safeDiv(primary, games), 1)} yds/gm`;

    case "fumbles":
      if (isGame) return null;
      return `${fmtDec(safeDiv(primary, seasons), 2)}/szn`;

    default:
      return null;
  }
}

const UNPIVOT_12_STATS_SQL = sql.raw(`
  CROSS JOIN LATERAL (
    VALUES
      ('passing_yards',         a.pass_yds,  a.pass_cmp,  a.pass_att),
      ('passing_tds',           a.pass_tds,  0::numeric,  0::numeric),
      ('interceptions_thrown',  a.pass_ints, a.pass_att,  0::numeric),
      ('rushing_yards',         a.rush_yds,  a.rush_att,  0::numeric),
      ('rushing_tds',           a.rush_tds,  0::numeric,  0::numeric),
      ('receptions',            a.rec,       a.targets,   0::numeric),
      ('receiving_yards',       a.rec_yds,   a.rec,       0::numeric),
      ('receiving_tds',         a.rec_tds,   0::numeric,  0::numeric),
      ('defensive_tds',         a.def_tds,   0::numeric,  0::numeric),
      ('field_goals_made',      a.fg_made,   a.fg_att,    0::numeric),
      ('field_goal_yards_made', a.fg_yds,    a.fg_made,   0::numeric),
      ('fumbles',               a.def_fumb,  0::numeric,  0::numeric)
  ) AS u (stat_key, primary_value, supp_a, supp_b)
`);

function rosterStatsCte(filters: HofPlayersLineupsFilters): SQL {
  const statIdList = sql.join(
    RAW_STAT_IDS.map((id) => sql`${id}`),
    sql`, `
  );
  return sql`
    ${LEAGUE_LOOKUP_CTE},
    ${LATEST_TEAM_CTE},
    ${completedMatchupsCte(filters)},
    filtered_rosters AS (
      SELECT
        mr.id AS roster_id,
        cm.matchup_id,
        cm.season_year,
        cm.league_id,
        cm.week,
        cm.division,
        mr.manager_id,
        mr.player_id,
        p.name AS player_name,
        p."position" AS position,
        n.abbrev AS nfl_team
      FROM vffl.matchup_rosters mr
      JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
      JOIN vffl.players p ON p.id = mr.player_id
      LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
      WHERE ${managerFilterSql(filters.manager, "mr")}
        AND ${nflFilterSql(filters.nfl, "n")}
        AND ${positionFilterSql(filters.position, "p")}
        AND ${scopeFilterSql(filters.scope, "mr")}
    ),
    roster_stats AS (
      SELECT
        fr.roster_id,
        fr.matchup_id,
        fr.season_year,
        fr.league_id,
        fr.week,
        fr.division,
        fr.manager_id,
        fr.player_id,
        fr.player_name,
        fr.position,
        fr.nfl_team,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'passingYards'), 0)::numeric AS pass_yds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'passingTouchdowns'), 0)::numeric AS pass_tds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'passingInterceptions'), 0)::numeric AS pass_ints,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'passingCompletions'), 0)::numeric AS pass_cmp,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'passingAttempts'), 0)::numeric AS pass_att,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'rushingYards'), 0)::numeric AS rush_yds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'rushingTouchdowns'), 0)::numeric AS rush_tds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'rushingAttempts'), 0)::numeric AS rush_att,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'receivingReceptions'), 0)::numeric AS rec,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'receivingTargets'), 0)::numeric AS targets,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'receivingYards'), 0)::numeric AS rec_yds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'receivingTouchdowns'), 0)::numeric AS rec_tds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'defensivePlusSpecialTeamsTouchdowns' AND fr.position = 'D/ST'), 0)::numeric AS def_tds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'madeFieldGoals' AND fr.position = 'K'), 0)::numeric AS fg_made,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'attemptedFieldGoals' AND fr.position = 'K'), 0)::numeric AS fg_att,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = '214' AND fr.position = 'K'), 0)::numeric AS fg_yds,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = 'defensiveFumbles' AND fr.position = 'D/ST'), 0)::numeric AS def_fumb
      FROM filtered_rosters fr
      LEFT JOIN vffl.matchup_player_stats mps
        ON mps.roster_id = fr.roster_id
        AND mps.stat_id IN (${statIdList})
      GROUP BY
        fr.roster_id, fr.matchup_id, fr.season_year, fr.league_id, fr.week,
        fr.division, fr.manager_id, fr.player_id, fr.player_name, fr.position, fr.nfl_team
    )
  `;
}

async function getRawStatCards(
  filters: HofPlayersLineupsFilters,
  entityType: EntityType
): Promise<HofRecordCardData[]> {
  const timeframe = filters.timeframe;
  const catCode = entityType === "manager" ? "tr" : "pr";
  const category = entityType === "manager" ? "team-raw" : "player-raw";

  let res;

  if (entityType === "manager" && timeframe === "career") {
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      agg AS (
        SELECT
          rs.manager_id,
          (ARRAY_AGG(rs.division ORDER BY rs.season_year DESC, rs.week DESC, rs.matchup_id DESC))[1] AS division,
          COUNT(DISTINCT (rs.matchup_id, rs.manager_id))::int AS games_cnt,
          COUNT(DISTINCT rs.season_year)::int AS seasons_cnt,
          SUM(rs.pass_yds) AS pass_yds,
          SUM(rs.pass_tds) AS pass_tds,
          SUM(rs.pass_ints) AS pass_ints,
          SUM(rs.pass_cmp) AS pass_cmp,
          SUM(rs.pass_att) AS pass_att,
          SUM(rs.rush_yds) AS rush_yds,
          SUM(rs.rush_tds) AS rush_tds,
          SUM(rs.rush_att) AS rush_att,
          SUM(rs.rec) AS rec,
          SUM(rs.targets) AS targets,
          SUM(rs.rec_yds) AS rec_yds,
          SUM(rs.rec_tds) AS rec_tds,
          SUM(rs.def_tds) AS def_tds,
          SUM(rs.fg_made) AS fg_made,
          SUM(rs.fg_att) AS fg_att,
          SUM(rs.fg_yds) AS fg_yds,
          SUM(rs.def_fumb) AS def_fumb
        FROM roster_stats rs
        GROUP BY rs.manager_id
      ),
      unpivoted AS (
        SELECT
          u.stat_key,
          NULL::int AS player_id,
          NULL::text AS player_name,
          NULL::text AS position,
          NULL::text AS nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          lt.team_name,
          NULL::int AS season_year,
          NULL::int AS league_id,
          NULL::int AS week,
          NULL::int AS matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          a.games_cnt,
          a.seasons_cnt
        FROM agg a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN latest_teams lt ON lt.manager_id = a.manager_id
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.manager_id ASC)::int AS overall_rank,
          0::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 20
    `);
  } else if (entityType === "manager" && timeframe === "season") {
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      agg AS (
        SELECT
          rs.season_year,
          rs.league_id,
          MAX(rs.division) AS division,
          rs.manager_id,
          COUNT(DISTINCT (rs.matchup_id, rs.manager_id))::int AS games_cnt,
          1::int AS seasons_cnt,
          SUM(rs.pass_yds) AS pass_yds,
          SUM(rs.pass_tds) AS pass_tds,
          SUM(rs.pass_ints) AS pass_ints,
          SUM(rs.pass_cmp) AS pass_cmp,
          SUM(rs.pass_att) AS pass_att,
          SUM(rs.rush_yds) AS rush_yds,
          SUM(rs.rush_tds) AS rush_tds,
          SUM(rs.rush_att) AS rush_att,
          SUM(rs.rec) AS rec,
          SUM(rs.targets) AS targets,
          SUM(rs.rec_yds) AS rec_yds,
          SUM(rs.rec_tds) AS rec_tds,
          SUM(rs.def_tds) AS def_tds,
          SUM(rs.fg_made) AS fg_made,
          SUM(rs.fg_att) AS fg_att,
          SUM(rs.fg_yds) AS fg_yds,
          SUM(rs.def_fumb) AS def_fumb
        FROM roster_stats rs
        GROUP BY rs.season_year, rs.league_id, rs.manager_id
      ),
      unpivoted AS (
        SELECT
          u.stat_key,
          NULL::int AS player_id,
          NULL::text AS player_name,
          NULL::text AS position,
          NULL::text AS nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          t.team_name,
          a.season_year,
          a.league_id,
          NULL::int AS week,
          NULL::int AS matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          a.games_cnt,
          a.seasons_cnt
        FROM agg a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN vffl.teams t
          ON t.manager_id = a.manager_id AND t.league_id = a.league_id AND t.season_year = a.season_year
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.season_year ASC, un.manager_id ASC)::int AS overall_rank,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key, un.season_year ORDER BY un.primary_value DESC, un.manager_id ASC)::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
    `);
  } else if (entityType === "manager" && timeframe === "game") {
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      agg AS (
        SELECT
          rs.matchup_id,
          rs.season_year,
          rs.league_id,
          rs.week,
          MAX(rs.division) AS division,
          rs.manager_id,
          1::int AS games_cnt,
          1::int AS seasons_cnt,
          SUM(rs.pass_yds) AS pass_yds,
          SUM(rs.pass_tds) AS pass_tds,
          SUM(rs.pass_ints) AS pass_ints,
          SUM(rs.pass_cmp) AS pass_cmp,
          SUM(rs.pass_att) AS pass_att,
          SUM(rs.rush_yds) AS rush_yds,
          SUM(rs.rush_tds) AS rush_tds,
          SUM(rs.rush_att) AS rush_att,
          SUM(rs.rec) AS rec,
          SUM(rs.targets) AS targets,
          SUM(rs.rec_yds) AS rec_yds,
          SUM(rs.rec_tds) AS rec_tds,
          SUM(rs.def_tds) AS def_tds,
          SUM(rs.fg_made) AS fg_made,
          SUM(rs.fg_att) AS fg_att,
          SUM(rs.fg_yds) AS fg_yds,
          SUM(rs.def_fumb) AS def_fumb
        FROM roster_stats rs
        GROUP BY rs.matchup_id, rs.season_year, rs.league_id, rs.week, rs.manager_id
      ),
      unpivoted AS (
        SELECT
          u.stat_key,
          NULL::int AS player_id,
          NULL::text AS player_name,
          NULL::text AS position,
          NULL::text AS nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          t.team_name,
          a.season_year,
          a.league_id,
          a.week,
          a.matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          a.games_cnt,
          a.seasons_cnt
        FROM agg a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN vffl.teams t
          ON t.manager_id = a.manager_id AND t.league_id = a.league_id AND t.season_year = a.season_year
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.season_year ASC, un.week ASC, un.matchup_id ASC, un.manager_id ASC)::int AS overall_rank,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key, un.season_year ORDER BY un.primary_value DESC, un.week ASC, un.matchup_id ASC, un.manager_id ASC)::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
    `);
  } else if (entityType === "player" && timeframe === "career") {
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      agg AS (
        SELECT
          rs.player_id,
          rs.player_name,
          rs.position,
          rs.nfl_team,
          (ARRAY_AGG(rs.manager_id ORDER BY rs.season_year DESC, rs.week DESC, rs.matchup_id DESC))[1] AS manager_id,
          (ARRAY_AGG(rs.division ORDER BY rs.season_year DESC, rs.week DESC, rs.matchup_id DESC))[1] AS division,
          COUNT(*)::int AS games_cnt,
          COUNT(DISTINCT rs.season_year)::int AS seasons_cnt,
          SUM(rs.pass_yds) AS pass_yds,
          SUM(rs.pass_tds) AS pass_tds,
          SUM(rs.pass_ints) AS pass_ints,
          SUM(rs.pass_cmp) AS pass_cmp,
          SUM(rs.pass_att) AS pass_att,
          SUM(rs.rush_yds) AS rush_yds,
          SUM(rs.rush_tds) AS rush_tds,
          SUM(rs.rush_att) AS rush_att,
          SUM(rs.rec) AS rec,
          SUM(rs.targets) AS targets,
          SUM(rs.rec_yds) AS rec_yds,
          SUM(rs.rec_tds) AS rec_tds,
          SUM(rs.def_tds) AS def_tds,
          SUM(rs.fg_made) AS fg_made,
          SUM(rs.fg_att) AS fg_att,
          SUM(rs.fg_yds) AS fg_yds,
          SUM(rs.def_fumb) AS def_fumb
        FROM roster_stats rs
        GROUP BY rs.player_id, rs.player_name, rs.position, rs.nfl_team
      ),
      unpivoted AS (
        SELECT
          u.stat_key,
          a.player_id,
          a.player_name,
          a.position,
          a.nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          lt.team_name,
          NULL::int AS season_year,
          NULL::int AS league_id,
          NULL::int AS week,
          NULL::int AS matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          a.games_cnt,
          a.seasons_cnt
        FROM agg a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN latest_teams lt ON lt.manager_id = a.manager_id
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.player_id ASC)::int AS overall_rank,
          0::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 20
    `);
  } else if (entityType === "player" && timeframe === "season") {
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      agg AS (
        SELECT
          rs.season_year,
          rs.league_id,
          MAX(rs.division) AS division,
          rs.player_id,
          rs.player_name,
          rs.position,
          rs.nfl_team,
          (ARRAY_AGG(rs.manager_id ORDER BY rs.week DESC, rs.matchup_id DESC))[1] AS manager_id,
          COUNT(*)::int AS games_cnt,
          1::int AS seasons_cnt,
          SUM(rs.pass_yds) AS pass_yds,
          SUM(rs.pass_tds) AS pass_tds,
          SUM(rs.pass_ints) AS pass_ints,
          SUM(rs.pass_cmp) AS pass_cmp,
          SUM(rs.pass_att) AS pass_att,
          SUM(rs.rush_yds) AS rush_yds,
          SUM(rs.rush_tds) AS rush_tds,
          SUM(rs.rush_att) AS rush_att,
          SUM(rs.rec) AS rec,
          SUM(rs.targets) AS targets,
          SUM(rs.rec_yds) AS rec_yds,
          SUM(rs.rec_tds) AS rec_tds,
          SUM(rs.def_tds) AS def_tds,
          SUM(rs.fg_made) AS fg_made,
          SUM(rs.fg_att) AS fg_att,
          SUM(rs.fg_yds) AS fg_yds,
          SUM(rs.def_fumb) AS def_fumb
        FROM roster_stats rs
        GROUP BY rs.season_year, rs.league_id, rs.player_id, rs.player_name, rs.position, rs.nfl_team
      ),
      unpivoted AS (
        SELECT
          u.stat_key,
          a.player_id,
          a.player_name,
          a.position,
          a.nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          t.team_name,
          a.season_year,
          a.league_id,
          NULL::int AS week,
          NULL::int AS matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          a.games_cnt,
          a.seasons_cnt
        FROM agg a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN vffl.teams t
          ON t.manager_id = a.manager_id AND t.league_id = a.league_id AND t.season_year = a.season_year
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.season_year ASC, un.player_id ASC)::int AS overall_rank,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key, un.season_year ORDER BY un.primary_value DESC, un.player_id ASC)::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
    `);
  } else {
    // entityType === "player" && timeframe === "game"
    res = await db.execute<RawStatRankedRow>(sql`
      WITH
      ${rosterStatsCte(filters)},
      unpivoted AS (
        SELECT
          u.stat_key,
          a.player_id,
          a.player_name,
          a.position,
          a.nfl_team,
          a.manager_id,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          t.team_name,
          a.season_year,
          a.league_id,
          a.week,
          a.matchup_id,
          a.division,
          u.primary_value,
          u.supp_a,
          u.supp_b,
          1::int AS games_cnt,
          1::int AS seasons_cnt
        FROM roster_stats a
        ${UNPIVOT_12_STATS_SQL}
        LEFT JOIN vffl.managers mg ON mg.id = a.manager_id
        LEFT JOIN vffl.teams t
          ON t.manager_id = a.manager_id AND t.league_id = a.league_id AND t.season_year = a.season_year
        WHERE u.primary_value > 0
      ),
      ranked AS (
        SELECT
          un.*,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key ORDER BY un.primary_value DESC, un.season_year ASC, un.week ASC, un.matchup_id ASC, un.player_id ASC)::int AS overall_rank,
          ROW_NUMBER() OVER (PARTITION BY un.stat_key, un.season_year ORDER BY un.primary_value DESC, un.week ASC, un.matchup_id ASC, un.player_id ASC)::int AS season_rank
        FROM unpivoted un
      )
      SELECT * FROM ranked WHERE overall_rank <= 3 OR season_rank <= 20
    `);
  }

  const byStat = new Map<string, RawStatRankedRow[]>();
  for (const row of res.rows ?? []) {
    const list = byStat.get(row.stat_key);
    if (list) list.push(row);
    else byStat.set(row.stat_key, [row]);
  }

  return RAW_STAT_RECORDS.map((meta) => {
    const rawRows = byStat.get(meta.statKey) ?? [];
    const mapped = rawRows.map((r) => {
      const val = Number(r.primary_value);
      const suppA = Number(r.supp_a);
      const suppB = Number(r.supp_b);
      const games = Number(r.games_cnt);
      const seasons = Number(r.seasons_cnt);

      let backingKey: string;
      if (entityType === "manager") {
        if (timeframe === "career") {
          backingKey = `${catCode}:${meta.statKey}:career:${r.manager_id}`;
        } else if (timeframe === "season") {
          backingKey = `${catCode}:${meta.statKey}:season:${r.season_year}:${r.league_id}:${r.manager_id}`;
        } else {
          backingKey = `${catCode}:${meta.statKey}:game:${r.matchup_id}:${r.manager_id}`;
        }
      } else {
        if (timeframe === "career") {
          backingKey = `${catCode}:${meta.statKey}:career:${r.player_id}`;
        } else if (timeframe === "season") {
          backingKey = `${catCode}:${meta.statKey}:season:${r.season_year}:${r.league_id}:${r.player_id}`;
        } else {
          backingKey = `${catCode}:${meta.statKey}:game:${r.matchup_id}:${r.manager_id}:${r.player_id}`;
        }
      }

      return {
        rank: Number(r.overall_rank),
        overallRank: Number(r.overall_rank),
        seasonRank: Number(r.season_rank),
        entityType,
        playerId: r.player_id != null ? Number(r.player_id) : undefined,
        playerName: r.player_name ? String(r.player_name) : undefined,
        position: r.position ? String(r.position) : undefined,
        nflTeam: r.nfl_team ? String(r.nfl_team) : undefined,
        managerId: Number(r.manager_id),
        managerName: r.manager_name ? String(r.manager_name) : "Unknown",
        teamName: r.team_name ? String(r.team_name) : "Unknown Team",
        seasonYear: r.season_year != null ? Number(r.season_year) : undefined,
        week: r.week != null ? Number(r.week) : undefined,
        division: r.division ? String(r.division) : undefined,
        primaryValue: val,
        primaryFormatted: fmtInt(val),
        supplementalText: formatRawSupplemental(
          meta.statKey,
          timeframe,
          val,
          suppA,
          suppB,
          games,
          seasons
        ),
        backingKey,
      };
    });

    const { podium, allTimeTop20, seasons } = buildPodiumAndGroups(mapped, timeframe);
    return {
      recordKey: `${category}_${timeframe}_${meta.statKey}`,
      category,
      timeframe,
      grain: timeframe,
      entityType,
      title: meta.title,
      definition: meta.definition,
      podium,
      ...(allTimeTop20 ? { allTimeTop20 } : {}),
      ...(seasons ? { seasons } : {}),
    };
  });
}

// ---------------------------------------------------------------------------
// 5. Public Dispatcher: getHofPlayersLineupsCards
// ---------------------------------------------------------------------------

export async function getHofPlayersLineupsCards(
  filters: HofPlayersLineupsFilters
): Promise<HofRecordCardData[]> {
  switch (filters.category) {
    case "player-performances":
      return getPlayerPerformancesCards(filters);
    case "lineup-management":
      return getLineupManagementCards(filters);
    case "team-raw":
      return getRawStatCards(filters, "manager");
    case "player-raw":
      return getRawStatCards(filters, "player");
    default:
      return getPlayerPerformancesCards(filters);
  }
}

// ---------------------------------------------------------------------------
// 6. Lazy-Loaded Backing Data: getRecordBackingData
// ---------------------------------------------------------------------------

const RAW_STAT_SQL_MAP: Record<
  string,
  { primaryId: string; suppAId?: string; suppALabel?: string; suppBId?: string; suppBLabel?: string; posGate?: string }
> = {
  passing_yards: { primaryId: "passingYards", suppAId: "passingCompletions", suppALabel: "Cmp", suppBId: "passingAttempts", suppBLabel: "Att" },
  passing_tds: { primaryId: "passingTouchdowns", suppAId: "passingYards", suppALabel: "Pass Yds" },
  interceptions_thrown: { primaryId: "passingInterceptions", suppAId: "passingAttempts", suppALabel: "Pass Att" },
  rushing_yards: { primaryId: "rushingYards", suppAId: "rushingAttempts", suppALabel: "Rush Att" },
  rushing_tds: { primaryId: "rushingTouchdowns", suppAId: "rushingYards", suppALabel: "Rush Yds" },
  receptions: { primaryId: "receivingReceptions", suppAId: "receivingTargets", suppALabel: "Targets" },
  receiving_yards: { primaryId: "receivingYards", suppAId: "receivingReceptions", suppALabel: "Rec" },
  receiving_tds: { primaryId: "receivingTouchdowns", suppAId: "receivingYards", suppALabel: "Rec Yds" },
  defensive_tds: { primaryId: "defensivePlusSpecialTeamsTouchdowns", posGate: "D/ST" },
  field_goals_made: { primaryId: "madeFieldGoals", suppAId: "attemptedFieldGoals", suppALabel: "FG Att", posGate: "K" },
  field_goal_yards_made: { primaryId: "214", suppAId: "madeFieldGoals", suppALabel: "FGM", posGate: "K" },
  fumbles: { primaryId: "defensiveFumbles", posGate: "D/ST" },
};

const FRIENDLY_STAT_LABELS: Record<string, string> = {
  passingCompletions: "Completions",
  passingAttempts: "Pass Attempts",
  passingYards: "Passing Yards",
  passingTouchdowns: "Passing TDs",
  passingInterceptions: "Interceptions",
  passing2PtConversions: "Passing 2PT",
  passing300To399YardGame: "300–399 Pass Yd Bonus",
  passing400PlusYardGame: "400+ Pass Yd Bonus",
  passing40PlusYardTD: "40+ Yd Pass TD Bonus",
  passing50PlusYardTD: "50+ Yd Pass TD Bonus",
  rushingAttempts: "Rush Attempts",
  rushingYards: "Rushing Yards",
  rushingTouchdowns: "Rushing TDs",
  rushing2PtConversions: "Rushing 2PT",
  rushing100To199YardGame: "100–199 Rush Yd Bonus",
  rushing200PlusYardGame: "200+ Rush Yd Bonus",
  rushing40PlusYardTD: "40+ Yd Rush TD Bonus",
  rushing50PlusYardTD: "50+ Yd Rush TD Bonus",
  receivingReceptions: "Receptions",
  receivingTargets: "Targets",
  receivingYards: "Receiving Yards",
  receivingTouchdowns: "Receiving TDs",
  receiving2PtConversions: "Receiving 2PT",
  receiving100To199YardGame: "100–199 Rec Yd Bonus",
  receiving200PlusYardGame: "200+ Rec Yd Bonus",
  receiving40PlusYardTD: "40+ Yd Rec TD Bonus",
  receiving50PlusYardTD: "50+ Yd Rec TD Bonus",
  lostFumbles: "Fumbles Lost",
  madeFieldGoals: "FGs Made",
  attemptedFieldGoals: "FG Attempts",
  missedFieldGoals: "FGs Missed",
  "214": "FG Yards Made",
  madeExtraPoints: "PATs Made",
  missedExtraPoints: "PATs Missed",
  defensivePointsAllowed: "Points Allowed",
  defensiveYardsAllowed: "Yards Allowed",
  defensiveSacks: "Sacks",
  defensiveInterceptions: "Interceptions",
  defensiveFumbles: "Fumble Recoveries",
  defensiveForcedFumbles: "Forced Fumbles",
  defensiveSafeties: "Safeties",
  defensiveBlockedKicks: "Blocked Kicks",
  defensivePlusSpecialTeamsTouchdowns: "D/ST TDs",
  interceptionReturnTouchdowns: "INT Return TDs",
  fumbleReturnTouchdowns: "Fumble Return TDs",
  kickoffReturnTouchdowns: "KR TDs",
  puntReturnTouchdowns: "PR TDs",
  defensiveBlockedKickForTouchdowns: "Blocked Kick TDs",
};

function parseIntStrict(s: string | undefined): number {
  if (!s || !/^-?\d+$/.test(s)) {
    throw new Error(`Invalid numeric segment in backingKey: ${s}`);
  }
  return Number(s);
}

export async function getRecordBackingData(
  backingKey: string,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const parts = backingKey.split(":");
  if (parts.length < 4) {
    throw new Error(`Malformed backingKey: ${backingKey}`);
  }
  const [catCode, recordKey, grain] = parts;

  // -------------------------------------------------------------------------
  // A. Player Performances Backing
  // -------------------------------------------------------------------------
  if (catCode === "pp") {
    if (grain === "game") {
      const matchupId = parseIntStrict(parts[3]);
      const managerId = parseIntStrict(parts[4]);
      const playerId = parseIntStrict(parts[5]);
      return getPlayerGameBoxScore(matchupId, managerId, playerId, "Best Player Game");
    }

    if (grain === "season") {
      const seasonYear = parseIntStrict(parts[3]);
      const leagueId = parseIntStrict(parts[4]);
      const playerId = parseIntStrict(parts[5]);
      return getPlayerSeasonLog(seasonYear, leagueId, playerId, filters);
    }

    if (grain === "career") {
      const playerId = parseIntStrict(parts[3]);
      const specificManagerId =
        recordKey === "franchise_players" ? parseIntStrict(parts[4]) : undefined;
      return getPlayerCareerBreakdown(playerId, recordKey, filters, specificManagerId);
    }
  }

  // -------------------------------------------------------------------------
  // B. Lineup Management Backing
  // -------------------------------------------------------------------------
  if (catCode === "lm") {
    if (grain === "game") {
      const matchupId = parseIntStrict(parts[3]);
      const managerId = parseIntStrict(parts[4]);
      return getOptimalLineupGameReceipt(matchupId, managerId, filters);
    }

    if (grain === "season") {
      const seasonYear = parseIntStrict(parts[3]);
      const leagueId = parseIntStrict(parts[4]);
      const managerId = parseIntStrict(parts[5]);
      return getLineupSeasonLog(recordKey, seasonYear, leagueId, managerId, filters);
    }
  }

  // -------------------------------------------------------------------------
  // C. Team Raw Stats Backing
  // -------------------------------------------------------------------------
  if (catCode === "tr") {
    if (grain === "career") {
      const managerId = parseIntStrict(parts[3]);
      return getTeamRawCareerBreakdown(recordKey, managerId, filters);
    }
    if (grain === "season") {
      const seasonYear = parseIntStrict(parts[3]);
      const leagueId = parseIntStrict(parts[4]);
      const managerId = parseIntStrict(parts[5]);
      return getTeamRawSeasonLog(recordKey, seasonYear, leagueId, managerId, filters);
    }
    if (grain === "game") {
      const matchupId = parseIntStrict(parts[3]);
      const managerId = parseIntStrict(parts[4]);
      return getTeamRawGameReceipt(recordKey, matchupId, managerId, filters);
    }
  }

  // -------------------------------------------------------------------------
  // D. Player Raw Stats Backing
  // -------------------------------------------------------------------------
  if (catCode === "pr") {
    if (grain === "career") {
      const playerId = parseIntStrict(parts[3]);
      return getPlayerRawCareerBreakdown(recordKey, playerId, filters);
    }
    if (grain === "season") {
      const seasonYear = parseIntStrict(parts[3]);
      const leagueId = parseIntStrict(parts[4]);
      const playerId = parseIntStrict(parts[5]);
      return getPlayerRawSeasonLog(recordKey, seasonYear, leagueId, playerId, filters);
    }
    if (grain === "game") {
      const matchupId = parseIntStrict(parts[3]);
      const managerId = parseIntStrict(parts[4]);
      const playerId = parseIntStrict(parts[5]);
      const statTitle = STAT_META_BY_KEY.get(recordKey)?.title ?? recordKey;
      return getPlayerGameBoxScore(matchupId, managerId, playerId, statTitle);
    }
  }

  throw new Error(`Unsupported backingKey: ${backingKey}`);
}

// ---------------------------------------------------------------------------
// Backing Sub-Queries
// ---------------------------------------------------------------------------

async function getPlayerGameBoxScore(
  matchupId: number,
  managerId: number,
  playerId: number,
  recordTitle: string
): Promise<RecordBackingPayload> {
  const headerRes = await db.execute<Record<string, unknown>>(sql`
    WITH ${LEAGUE_LOOKUP_CTE}
    SELECT
      mr.id AS roster_id,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      mr.slot_position,
      ROUND(COALESCE(mr.actual_fpts, 0)::numeric, 2) AS actual_fpts,
      ROUND(COALESCE(mr.proj_fpts, 0)::numeric, 2) AS proj_fpts,
      m.season_year,
      m.week,
      m.matchup_type,
      CASE
        WHEN ll.name ILIKE '%Red%' THEN 'Red'
        WHEN ll.name ILIKE '%Black%' THEN 'Black'
        ELSE COALESCE(ll.name, 'VFFL')
      END AS division,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name
    FROM vffl.matchup_rosters mr
    JOIN vffl.matchups m ON m.id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN league_lookup ll ON ll.league_id = m.league_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = mr.manager_id AND t.league_id = m.league_id AND t.season_year = m.season_year
    WHERE mr.matchup_id = ${matchupId}
      AND mr.manager_id = ${managerId}
      AND mr.player_id = ${playerId}
    LIMIT 1
  `);

  const h = headerRes.rows?.[0];
  if (!h) {
    throw new Error("Player game record not found");
  }

  const statIds = Object.keys(FRIENDLY_STAT_LABELS);
  const statsRes = await db.execute<Record<string, unknown>>(sql`
    SELECT
      mps.stat_id,
      ROUND(COALESCE(mps.stat_value, 0)::numeric, 2) AS stat_value,
      ROUND(COALESCE(mps.stat_points, 0)::numeric, 2) AS stat_points
    FROM vffl.matchup_player_stats mps
    WHERE mps.roster_id = ${Number(h.roster_id)}
      AND (
        mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
        OR COALESCE(mps.stat_points, 0) <> 0
      )
    ORDER BY ABS(COALESCE(mps.stat_points, 0)) DESC, mps.stat_id ASC
  `);

  const actual = Number(h.actual_fpts);
  const proj = Number(h.proj_fpts);
  const diff = actual - proj;

  return {
    title: `${h.player_name} (${h.position}${h.nfl_team ? ` · ${h.nfl_team}` : ""})`,
    subtitle: `${recordTitle} · ${h.season_year} Wk ${h.week} (${h.matchup_type}) · ${h.manager_name} (${h.team_name ?? "Team"}) · ${h.division} Div`,
    grain: "game",
    entityType: "player",
    summaryStats: [
      { label: "Actual Fpts", value: fmtDec(actual, 2) },
      { label: "Projected", value: fmtDec(proj, 2) },
      { label: "vs. Proj", value: `${diff >= 0 ? "+" : ""}${fmtDec(diff, 2)}` },
      { label: "Lineup Slot", value: String(h.slot_position) },
    ],
    columns: [
      { key: "stat", label: "Stat Category", align: "left" },
      { key: "value", label: "Value", align: "right" },
      { key: "points", label: "Fantasy Pts", align: "right" },
    ],
    rows: (statsRes.rows ?? []).map((r) => ({
      stat: FRIENDLY_STAT_LABELS[String(r.stat_id)] ?? String(r.stat_id),
      value: Number(r.stat_value),
      points: fmtDec(Number(r.stat_points), 2),
    })),
  };
}

async function getPlayerSeasonLog(
  seasonYear: number,
  leagueId: number,
  playerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)}
    SELECT
      cm.week,
      cm.matchup_type,
      cm.division,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      mr.slot_position,
      ROUND(COALESCE(mr.actual_fpts, 0)::numeric, 2) AS actual_fpts,
      ROUND(COALESCE(mr.proj_fpts, 0)::numeric, 2) AS proj_fpts
    FROM vffl.matchup_rosters mr
    JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = mr.manager_id AND t.league_id = cm.league_id AND t.season_year = cm.season_year
    WHERE cm.season_year = ${seasonYear}
      AND cm.league_id = ${leagueId}
      AND mr.player_id = ${playerId}
      AND ${managerFilterSql(filters.manager, "mr")}
      AND ${scopeFilterSql(filters.scope, "mr")}
    ORDER BY cm.week ASC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalAct = rows.reduce((s, r) => s + Number(r.actual_fpts), 0);
  const totalProj = rows.reduce((s, r) => s + Number(r.proj_fpts), 0);

  return {
    title: first
      ? `${first.player_name} (${first.position}${first.nfl_team ? ` · ${first.nfl_team}` : ""})`
      : `Player #${playerId}`,
    subtitle: `${seasonYear} Weekly Game Log · ${first?.division ?? "VFFL"} Division`,
    grain: "season",
    entityType: "player",
    summaryStats: [
      { label: "Total Actual", value: fmtDec(totalAct, 2) },
      { label: "Total Proj", value: fmtDec(totalProj, 2) },
      { label: "Games", value: fmtInt(rows.length) },
      { label: "Avg / Game", value: fmtDec(safeDiv(totalAct, rows.length), 2) },
    ],
    columns: [
      { key: "week", label: "Wk", align: "center" },
      { key: "type", label: "Game Type", align: "left" },
      { key: "team", label: "Team", align: "left" },
      { key: "manager", label: "Manager", align: "left" },
      { key: "slot", label: "Slot", align: "center" },
      { key: "actual", label: "Actual", align: "right" },
      { key: "proj", label: "Proj", align: "right" },
      { key: "diff", label: "Diff", align: "right" },
    ],
    rows: rows.map((r) => {
      const act = Number(r.actual_fpts);
      const proj = Number(r.proj_fpts);
      const d = act - proj;
      return {
        week: Number(r.week),
        type: String(r.matchup_type),
        team: String(r.team_name ?? "Unknown Team"),
        manager: String(r.manager_name ?? "Unknown"),
        slot: String(r.slot_position),
        actual: fmtDec(act, 2),
        proj: fmtDec(proj, 2),
        diff: `${d >= 0 ? "+" : ""}${fmtDec(d, 2)}`,
      };
    }),
  };
}

async function getPlayerCareerBreakdown(
  playerId: number,
  recordKey: string,
  filters: HofPlayersLineupsFilters,
  specificManagerId?: number
): Promise<RecordBackingPayload> {
  const isWorkhorse = recordKey === "league_workhorses";
  const mgrFilter =
    specificManagerId != null
      ? sql`mr.manager_id = ${specificManagerId}`
      : managerFilterSql(filters.manager, "mr");
  const scopeFilter = isWorkhorse ? sql`TRUE` : scopeFilterSql(filters.scope, "mr");

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)}
    SELECT
      cm.season_year,
      cm.division,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      COUNT(*) FILTER (WHERE mr.slot_position NOT IN ('BE', 'IR', 'Bench', '20', '21'))::int AS starts,
      ${
        isWorkhorse
          ? sql`COUNT(*) FILTER (
              WHERE NOT (
                mr.slot_position IN ('BE', 'IR', 'Bench', '20', '21')
                AND COALESCE(mr.proj_fpts, 0) = 0
                AND COALESCE(mr.actual_fpts, 0) = 0
              )
            )::int AS games,`
          : sql`COUNT(*)::int AS games,`
      }
      ROUND(SUM(COALESCE(mr.actual_fpts, 0))::numeric, 2) AS actual_fpts,
      ROUND(SUM(COALESCE(mr.proj_fpts, 0))::numeric, 2) AS proj_fpts
    FROM vffl.matchup_rosters mr
    JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = mr.manager_id AND t.league_id = cm.league_id AND t.season_year = cm.season_year
    WHERE mr.player_id = ${playerId}
      AND ${mgrFilter}
      AND ${scopeFilter}
    GROUP BY cm.season_year, cm.division, p.name, p."position", n.abbrev, mg.first_name, mg.last_name, t.team_name
    ORDER BY cm.season_year DESC, actual_fpts DESC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalAct = rows.reduce((s, r) => s + Number(r.actual_fpts), 0);
  const totalProj = rows.reduce((s, r) => s + Number(r.proj_fpts), 0);
  const totalStarts = rows.reduce((s, r) => s + Number(r.starts), 0);
  const totalGames = rows.reduce((s, r) => s + Number(r.games), 0);
  const distinctSeasons = new Set(rows.map((r) => Number(r.season_year))).size;

  const titlePrefix = first
    ? `${first.player_name} (${first.position}${first.nfl_team ? ` · ${first.nfl_team}` : ""})`
    : `Player #${playerId}`;

  return {
    title: titlePrefix,
    subtitle:
      recordKey === "franchise_players" && first
        ? `Franchise Player Breakdown · Manager: ${first.manager_name}`
        : isWorkhorse
          ? "Career Starts Breakdown by Season"
          : "Career Fantasy Points Breakdown by Season",
    grain: "career",
    entityType: "player",
    summaryStats: isWorkhorse
      ? [
          { label: "Total Starts", value: fmtInt(totalStarts) },
          { label: "Rostered Games", value: fmtInt(totalGames) },
          { label: "Start Rate", value: fmtPct(safeDiv(totalStarts, totalGames) * 100, 1) },
          { label: "Seasons", value: fmtInt(distinctSeasons) },
        ]
      : [
          { label: "Career Actual", value: fmtDec(totalAct, 2) },
          { label: "Career Proj", value: fmtDec(totalProj, 2) },
          { label: "Games", value: fmtInt(totalGames) },
          { label: "Seasons", value: fmtInt(distinctSeasons) },
        ],
    columns: [
      { key: "season", label: "Season", align: "center" },
      { key: "division", label: "Div", align: "center" },
      { key: "team", label: "Team", align: "left" },
      { key: "manager", label: "Manager", align: "left" },
      { key: "starts", label: "Starts", align: "right" },
      { key: "games", label: "Games", align: "right" },
      { key: "actual", label: "Actual", align: "right" },
      { key: "proj", label: "Proj", align: "right" },
      { key: "avg", label: "Avg/Gm", align: "right" },
    ],
    rows: rows.map((r) => ({
      season: Number(r.season_year),
      division: String(r.division),
      team: String(r.team_name ?? "Unknown Team"),
      manager: String(r.manager_name ?? "Unknown"),
      starts: Number(r.starts),
      games: Number(r.games),
      actual: fmtDec(Number(r.actual_fpts), 2),
      proj: fmtDec(Number(r.proj_fpts), 2),
      avg: fmtDec(safeDiv(Number(r.actual_fpts), Number(r.games)), 2),
    })),
  };
}

async function getOptimalLineupGameReceipt(
  matchupId: number,
  managerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${weeklyOptimalCte(filters, sql`cm.matchup_id = ${matchupId} AND mr.manager_id = ${managerId}`)}
    SELECT
      rof.season_year,
      rof.week,
      rof.matchup_type,
      rof.division,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      p.name AS player_name,
      rof.pos,
      n.abbrev AS nfl_team,
      rof.slot_position,
      ROUND(rof.raw_pts::numeric, 2) AS actual_fpts,
      ROUND(rof.proj_pts::numeric, 2) AS proj_fpts,
      rof.is_actual_starter,
      rof.is_optimal_starter
    FROM roster_opt_flagged rof
    JOIN vffl.players p ON p.id = rof.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = rof.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = rof.manager_id AND t.league_id = rof.league_id AND t.season_year = rof.season_year
    ORDER BY rof.is_optimal_starter DESC, rof.is_actual_starter DESC, rof.raw_pts DESC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const actualTotal = rows
    .filter((r) => Boolean(r.is_actual_starter))
    .reduce((s, r) => s + Number(r.actual_fpts), 0);
  const optimalTotal = rows
    .filter((r) => Boolean(r.is_optimal_starter))
    .reduce((s, r) => s + Math.max(Number(r.actual_fpts), 0), 0);
  const benchLeft = Math.max(optimalTotal - actualTotal, 0);
  const optPct = safeDiv(actualTotal, optimalTotal) * 100;

  return {
    title: first ? `${first.manager_name} — ${first.team_name ?? "Team"}` : `Manager #${managerId}`,
    subtitle: first
      ? `Optimal Lineup Breakdown · ${first.season_year} Wk ${first.week} (${first.matchup_type}) · ${first.division} Div`
      : `Matchup #${matchupId}`,
    grain: "game",
    entityType: "manager",
    summaryStats: [
      { label: "Optimal Fpts", value: fmtDec(optimalTotal, 2) },
      { label: "Actual Fpts", value: fmtDec(actualTotal, 2) },
      { label: "Opt %", value: fmtPct(optPct, 1) },
      { label: "Left on Bench", value: fmtDec(benchLeft, 2) },
    ],
    columns: [
      { key: "slot", label: "Slot", align: "center" },
      { key: "player", label: "Player", align: "left" },
      { key: "pos", label: "Pos", align: "center" },
      { key: "nfl", label: "NFL", align: "center" },
      { key: "actual", label: "Actual", align: "right" },
      { key: "proj", label: "Proj", align: "right" },
      { key: "optimal", label: "Optimal?", align: "center" },
    ],
    rows: rows.map((r) => ({
      slot: String(r.slot_position),
      player: String(r.player_name),
      pos: String(r.pos),
      nfl: r.nfl_team ? String(r.nfl_team) : "—",
      actual: fmtDec(Number(r.actual_fpts), 2),
      proj: fmtDec(Number(r.proj_fpts), 2),
      optimal: r.is_optimal_starter
        ? r.is_actual_starter
          ? "Started"
          : "Should Start"
        : r.is_actual_starter
          ? "Bench"
          : "—",
    })),
  };
}

async function getLineupSeasonLog(
  recordKey: string,
  seasonYear: number,
  leagueId: number,
  managerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${weeklyOptimalCte(
      filters,
      sql`cm.season_year = ${seasonYear} AND cm.league_id = ${leagueId} AND mr.manager_id = ${managerId}`
    )}
    SELECT
      wo.week,
      wo.matchup_type,
      wo.division,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      wo.wk_act_fpts,
      wo.wk_opt_fpts,
      GREATEST(wo.wk_opt_fpts - wo.wk_act_fpts, 0::numeric) AS bench_left,
      CASE WHEN wo.wk_opt_fpts > 0 THEN ROUND((wo.wk_act_fpts / wo.wk_opt_fpts) * 100.0, 1) ELSE 0 END AS opt_pct,
      (wo.wk_opt_fpts > 0 AND wo.wk_act_fpts >= wo.wk_opt_fpts) AS is_perfect
    FROM weekly_optimal wo
    LEFT JOIN vffl.managers mg ON mg.id = wo.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = wo.manager_id AND t.league_id = wo.league_id AND t.season_year = wo.season_year
    ORDER BY wo.week ASC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalAct = rows.reduce((s, r) => s + Number(r.wk_act_fpts), 0);
  const totalOpt = rows.reduce((s, r) => s + Number(r.wk_opt_fpts), 0);
  const totalLeft = rows.reduce((s, r) => s + Number(r.bench_left), 0);
  const perfectWks = rows.filter((r) => Boolean(r.is_perfect)).length;
  const meta = LINEUP_MANAGEMENT_RECORDS.find((m) => m.recordKey === recordKey);

  return {
    title: first ? `${first.manager_name} — ${first.team_name ?? "Team"}` : `Manager #${managerId}`,
    subtitle: `${meta?.title ?? recordKey} · ${seasonYear} Weekly Log · ${first?.division ?? "VFFL"} Div`,
    grain: "season",
    entityType: "manager",
    summaryStats: [
      { label: "Season Opt %", value: fmtPct(safeDiv(totalAct, totalOpt) * 100, 1) },
      { label: "Perfect Weeks", value: `${perfectWks} / ${rows.length}` },
      { label: "Avg Left / Wk", value: fmtDec(safeDiv(totalLeft, rows.length), 2) },
      { label: "Total Left", value: fmtDec(totalLeft, 1) },
    ],
    columns: [
      { key: "week", label: "Wk", align: "center" },
      { key: "type", label: "Game Type", align: "left" },
      { key: "actual", label: "Actual", align: "right" },
      { key: "optimal", label: "Optimal", align: "right" },
      { key: "left", label: "Left", align: "right" },
      { key: "optPct", label: "Opt %", align: "right" },
      { key: "perfect", label: "Perfect", align: "center" },
    ],
    rows: rows.map((r) => ({
      week: Number(r.week),
      type: String(r.matchup_type),
      actual: fmtDec(Number(r.wk_act_fpts), 2),
      optimal: fmtDec(Number(r.wk_opt_fpts), 2),
      left: fmtDec(Number(r.bench_left), 2),
      optPct: fmtPct(Number(r.opt_pct), 1),
      perfect: r.is_perfect ? "Yes" : "—",
    })),
  };
}

async function getTeamRawCareerBreakdown(
  statKey: string,
  managerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const spec = RAW_STAT_SQL_MAP[statKey];
  const meta = STAT_META_BY_KEY.get(statKey);
  if (!spec || !meta) throw new Error(`Unknown statKey: ${statKey}`);

  const statIds = [spec.primaryId, spec.suppAId, spec.suppBId].filter(Boolean) as string[];
  const posGate = spec.posGate ? sql`AND p."position" = ${spec.posGate}` : sql``;

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)}
    SELECT
      cm.season_year,
      cm.division,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      COUNT(DISTINCT cm.matchup_id)::int AS games,
      COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.primaryId} ${posGate}), 0)::numeric AS primary_val,
      ${
        spec.suppAId
          ? sql`COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.suppAId} ${posGate}), 0)::numeric`
          : sql`0::numeric`
      } AS supp_a
    FROM vffl.matchup_rosters mr
    JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = mr.manager_id AND t.league_id = cm.league_id AND t.season_year = cm.season_year
    LEFT JOIN vffl.matchup_player_stats mps
      ON mps.roster_id = mr.id
      AND mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
    WHERE mr.manager_id = ${managerId}
      AND ${nflFilterSql(filters.nfl, "n")}
      AND ${positionFilterSql(filters.position, "p")}
      AND ${scopeFilterSql(filters.scope, "mr")}
    GROUP BY cm.season_year, cm.division, mg.first_name, mg.last_name, t.team_name
    ORDER BY cm.season_year DESC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalPrimary = rows.reduce((s, r) => s + Number(r.primary_val), 0);
  const totalSuppA = rows.reduce((s, r) => s + Number(r.supp_a), 0);
  const totalGames = rows.reduce((s, r) => s + Number(r.games), 0);
  const isIntRate = statKey === "interceptions_thrown";

  const columns: RecordBackingColumn[] = [
    { key: "season", label: "Season", align: "center" },
    { key: "division", label: "Div", align: "center" },
    { key: "team", label: "Team", align: "left" },
    { key: "games", label: "Games", align: "right" },
    { key: "primary", label: meta.title, align: "right" },
    ...(spec.suppALabel ? [{ key: "suppA", label: spec.suppALabel, align: "right" as const }] : []),
    isIntRate
      ? { key: "intPct", label: "INT %", align: "right" }
      : { key: "perGame", label: "Per Gm", align: "right" },
  ];

  return {
    title: first ? `${first.manager_name}` : `Manager #${managerId}`,
    subtitle: `Career ${meta.title} — Season-by-Season Breakdown`,
    grain: "career",
    entityType: "manager",
    summaryStats: [
      { label: `Career ${meta.title}`, value: fmtInt(totalPrimary) },
      { label: "Seasons", value: fmtInt(rows.length) },
      { label: "Games", value: fmtInt(totalGames) },
      isIntRate
        ? { label: "INT %", value: fmtPct(safeDiv(totalPrimary, totalSuppA) * 100, 1) }
        : { label: "Per Game", value: fmtDec(safeDiv(totalPrimary, totalGames), 2) },
    ],
    columns,
    rows: rows.map((r) => ({
      season: Number(r.season_year),
      division: String(r.division),
      team: String(r.team_name ?? "Team"),
      games: Number(r.games),
      primary: fmtInt(Number(r.primary_val)),
      ...(spec.suppALabel ? { suppA: fmtInt(Number(r.supp_a)) } : {}),
      ...(isIntRate
        ? { intPct: fmtPct(safeDiv(Number(r.primary_val), Number(r.supp_a)) * 100, 1) }
        : { perGame: fmtDec(safeDiv(Number(r.primary_val), Number(r.games)), 2) }),
    })),
  };
}

async function getTeamRawSeasonLog(
  statKey: string,
  seasonYear: number,
  leagueId: number,
  managerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const spec = RAW_STAT_SQL_MAP[statKey];
  const meta = STAT_META_BY_KEY.get(statKey);
  if (!spec || !meta) throw new Error(`Unknown statKey: ${statKey}`);

  const statIds = [spec.primaryId, spec.suppAId].filter(Boolean) as string[];
  const posGate = spec.posGate ? sql`AND p."position" = ${spec.posGate}` : sql``;

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)},
    per_player AS (
      SELECT
        cm.week,
        cm.matchup_type,
        cm.division,
        ${MANAGER_NAME_EXPR("mg")} AS manager_name,
        t.team_name,
        p.name AS player_name,
        COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.primaryId} ${posGate}), 0)::numeric AS primary_val,
        ${
          spec.suppAId
            ? sql`COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.suppAId} ${posGate}), 0)::numeric`
            : sql`0::numeric`
        } AS supp_a
      FROM vffl.matchup_rosters mr
      JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
      JOIN vffl.players p ON p.id = mr.player_id
      LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
      LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
      LEFT JOIN vffl.teams t
        ON t.manager_id = mr.manager_id AND t.league_id = cm.league_id AND t.season_year = cm.season_year
      LEFT JOIN vffl.matchup_player_stats mps
        ON mps.roster_id = mr.id
        AND mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
      WHERE cm.season_year = ${seasonYear}
        AND cm.league_id = ${leagueId}
        AND mr.manager_id = ${managerId}
        AND ${nflFilterSql(filters.nfl, "n")}
        AND ${positionFilterSql(filters.position, "p")}
        AND ${scopeFilterSql(filters.scope, "mr")}
      GROUP BY cm.week, cm.matchup_type, cm.division, mg.first_name, mg.last_name, t.team_name, p.name
    )
    SELECT
      week,
      matchup_type,
      MAX(division) AS division,
      MAX(manager_name) AS manager_name,
      MAX(team_name) AS team_name,
      SUM(primary_val)::numeric AS primary_val,
      SUM(supp_a)::numeric AS supp_a,
      (ARRAY_AGG(player_name || ' (' || ROUND(primary_val)::int || ')' ORDER BY primary_val DESC) FILTER (WHERE primary_val > 0))[1] AS top_contributor
    FROM per_player
    GROUP BY week, matchup_type
    ORDER BY week ASC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalPrimary = rows.reduce((s, r) => s + Number(r.primary_val), 0);
  const totalSuppA = rows.reduce((s, r) => s + Number(r.supp_a), 0);
  const isIntRate = statKey === "interceptions_thrown";

  const columns: RecordBackingColumn[] = [
    { key: "week", label: "Wk", align: "center" },
    { key: "type", label: "Game Type", align: "left" },
    { key: "primary", label: meta.title, align: "right" },
    ...(spec.suppALabel ? [{ key: "suppA", label: spec.suppALabel, align: "right" as const }] : []),
    ...(isIntRate ? [{ key: "intPct", label: "INT %", align: "right" as const }] : []),
    { key: "top", label: "Top Contributor", align: "left" },
  ];

  return {
    title: first ? `${first.manager_name} — ${first.team_name ?? "Team"}` : `Manager #${managerId}`,
    subtitle: `${seasonYear} ${meta.title} — Weekly Log · ${first?.division ?? "VFFL"} Div`,
    grain: "season",
    entityType: "manager",
    summaryStats: [
      { label: `Season ${meta.title}`, value: fmtInt(totalPrimary) },
      { label: "Games", value: fmtInt(rows.length) },
      isIntRate
        ? { label: "INT %", value: fmtPct(safeDiv(totalPrimary, totalSuppA) * 100, 1) }
        : { label: "Per Game", value: fmtDec(safeDiv(totalPrimary, rows.length), 2) },
    ],
    columns,
    rows: rows.map((r) => ({
      week: Number(r.week),
      type: String(r.matchup_type),
      primary: fmtInt(Number(r.primary_val)),
      ...(spec.suppALabel ? { suppA: fmtInt(Number(r.supp_a)) } : {}),
      ...(isIntRate
        ? { intPct: fmtPct(safeDiv(Number(r.primary_val), Number(r.supp_a)) * 100, 1) }
        : {}),
      top: r.top_contributor ? String(r.top_contributor) : "—",
    })),
  };
}

async function getTeamRawGameReceipt(
  statKey: string,
  matchupId: number,
  managerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const spec = RAW_STAT_SQL_MAP[statKey];
  const meta = STAT_META_BY_KEY.get(statKey);
  if (!spec || !meta) throw new Error(`Unknown statKey: ${statKey}`);

  const statIds = [spec.primaryId, spec.suppAId].filter(Boolean) as string[];
  const posGate = spec.posGate ? sql`AND p."position" = ${spec.posGate}` : sql``;

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH ${LEAGUE_LOOKUP_CTE}
    SELECT
      m.season_year,
      m.week,
      m.matchup_type,
      CASE
        WHEN ll.name ILIKE '%Red%' THEN 'Red'
        WHEN ll.name ILIKE '%Black%' THEN 'Black'
        ELSE COALESCE(ll.name, 'VFFL')
      END AS division,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      t.team_name,
      mr.slot_position,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      ROUND(COALESCE(mr.actual_fpts, 0)::numeric, 2) AS actual_fpts,
      COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.primaryId} ${posGate}), 0)::numeric AS primary_val,
      ${
        spec.suppAId
          ? sql`COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.suppAId} ${posGate}), 0)::numeric`
          : sql`0::numeric`
      } AS supp_a
    FROM vffl.matchup_rosters mr
    JOIN vffl.matchups m ON m.id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN league_lookup ll ON ll.league_id = m.league_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.teams t
      ON t.manager_id = mr.manager_id AND t.league_id = m.league_id AND t.season_year = m.season_year
    LEFT JOIN vffl.matchup_player_stats mps
      ON mps.roster_id = mr.id
      AND mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
    WHERE mr.matchup_id = ${matchupId}
      AND mr.manager_id = ${managerId}
      AND ${nflFilterSql(filters.nfl, "n")}
      AND ${positionFilterSql(filters.position, "p")}
      AND ${scopeFilterSql(filters.scope, "mr")}
    GROUP BY m.season_year, m.week, m.matchup_type, ll.name, mg.first_name, mg.last_name, t.team_name,
             mr.slot_position, p.name, p."position", n.abbrev, mr.actual_fpts
    ORDER BY primary_val DESC, actual_fpts DESC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalPrimary = rows.reduce((s, r) => s + Number(r.primary_val), 0);
  const totalAct = rows.reduce((s, r) => s + Number(r.actual_fpts), 0);

  const columns: RecordBackingColumn[] = [
    { key: "slot", label: "Slot", align: "center" },
    { key: "player", label: "Player", align: "left" },
    { key: "pos", label: "Pos", align: "center" },
    { key: "nfl", label: "NFL", align: "center" },
    { key: "primary", label: meta.title, align: "right" },
    ...(spec.suppALabel ? [{ key: "suppA", label: spec.suppALabel, align: "right" as const }] : []),
    { key: "actual", label: "Fpts", align: "right" },
  ];

  return {
    title: first ? `${first.manager_name} — ${first.team_name ?? "Team"}` : `Manager #${managerId}`,
    subtitle: first
      ? `${meta.title} Box Score · ${first.season_year} Wk ${first.week} (${first.matchup_type}) · ${first.division} Div`
      : `Matchup #${matchupId}`,
    grain: "game",
    entityType: "manager",
    summaryStats: [
      { label: `Team ${meta.title}`, value: fmtInt(totalPrimary) },
      { label: "Total Fpts", value: fmtDec(totalAct, 2) },
      { label: "Contributors", value: fmtInt(rows.filter((r) => Number(r.primary_val) > 0).length) },
    ],
    columns,
    rows: rows.map((r) => ({
      slot: String(r.slot_position),
      player: String(r.player_name),
      pos: String(r.position),
      nfl: r.nfl_team ? String(r.nfl_team) : "—",
      primary: fmtInt(Number(r.primary_val)),
      ...(spec.suppALabel ? { suppA: fmtInt(Number(r.supp_a)) } : {}),
      actual: fmtDec(Number(r.actual_fpts), 2),
    })),
  };
}

async function getPlayerRawCareerBreakdown(
  statKey: string,
  playerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const spec = RAW_STAT_SQL_MAP[statKey];
  const meta = STAT_META_BY_KEY.get(statKey);
  if (!spec || !meta) throw new Error(`Unknown statKey: ${statKey}`);

  const statIds = [spec.primaryId, spec.suppAId].filter(Boolean) as string[];
  const posGate = spec.posGate ? sql`AND p."position" = ${spec.posGate}` : sql``;

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)}
    SELECT
      cm.season_year,
      cm.division,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      COUNT(*)::int AS games,
      COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.primaryId} ${posGate}), 0)::numeric AS primary_val,
      ${
        spec.suppAId
          ? sql`COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.suppAId} ${posGate}), 0)::numeric`
          : sql`0::numeric`
      } AS supp_a
    FROM vffl.matchup_rosters mr
    JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.matchup_player_stats mps
      ON mps.roster_id = mr.id
      AND mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
    WHERE mr.player_id = ${playerId}
      AND ${managerFilterSql(filters.manager, "mr")}
      AND ${scopeFilterSql(filters.scope, "mr")}
    GROUP BY cm.season_year, cm.division, p.name, p."position", n.abbrev, mg.first_name, mg.last_name
    ORDER BY cm.season_year DESC, primary_val DESC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalPrimary = rows.reduce((s, r) => s + Number(r.primary_val), 0);
  const totalGames = rows.reduce((s, r) => s + Number(r.games), 0);
  const seasonsCount = new Set(rows.map((r) => Number(r.season_year))).size;

  const columns: RecordBackingColumn[] = [
    { key: "season", label: "Season", align: "center" },
    { key: "division", label: "Div", align: "center" },
    { key: "manager", label: "Manager", align: "left" },
    { key: "games", label: "Games", align: "right" },
    { key: "primary", label: meta.title, align: "right" },
    ...(spec.suppALabel ? [{ key: "suppA", label: spec.suppALabel, align: "right" as const }] : []),
    { key: "perGame", label: "Per Gm", align: "right" },
  ];

  return {
    title: first
      ? `${first.player_name} (${first.position}${first.nfl_team ? ` · ${first.nfl_team}` : ""})`
      : `Player #${playerId}`,
    subtitle: `Career ${meta.title} — Season-by-Season Breakdown`,
    grain: "career",
    entityType: "player",
    summaryStats: [
      { label: `Career ${meta.title}`, value: fmtInt(totalPrimary) },
      { label: "Seasons", value: fmtInt(seasonsCount) },
      { label: "Games", value: fmtInt(totalGames) },
      { label: "Per Game", value: fmtDec(safeDiv(totalPrimary, totalGames), 2) },
    ],
    columns,
    rows: rows.map((r) => ({
      season: Number(r.season_year),
      division: String(r.division),
      manager: String(r.manager_name ?? "Unknown"),
      games: Number(r.games),
      primary: fmtInt(Number(r.primary_val)),
      ...(spec.suppALabel ? { suppA: fmtInt(Number(r.supp_a)) } : {}),
      perGame: fmtDec(safeDiv(Number(r.primary_val), Number(r.games)), 2),
    })),
  };
}

async function getPlayerRawSeasonLog(
  statKey: string,
  seasonYear: number,
  leagueId: number,
  playerId: number,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  const spec = RAW_STAT_SQL_MAP[statKey];
  const meta = STAT_META_BY_KEY.get(statKey);
  if (!spec || !meta) throw new Error(`Unknown statKey: ${statKey}`);

  const statIds = [spec.primaryId, spec.suppAId].filter(Boolean) as string[];
  const posGate = spec.posGate ? sql`AND p."position" = ${spec.posGate}` : sql``;

  const res = await db.execute<Record<string, unknown>>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${completedMatchupsCte(filters)}
    SELECT
      cm.week,
      cm.matchup_type,
      cm.division,
      p.name AS player_name,
      p."position" AS position,
      n.abbrev AS nfl_team,
      ${MANAGER_NAME_EXPR("mg")} AS manager_name,
      mr.slot_position,
      ROUND(COALESCE(mr.actual_fpts, 0)::numeric, 2) AS actual_fpts,
      COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.primaryId} ${posGate}), 0)::numeric AS primary_val,
      ${
        spec.suppAId
          ? sql`COALESCE(SUM(mps.stat_value) FILTER (WHERE mps.stat_id = ${spec.suppAId} ${posGate}), 0)::numeric`
          : sql`0::numeric`
      } AS supp_a
    FROM vffl.matchup_rosters mr
    JOIN completed_matchups cm ON cm.matchup_id = mr.matchup_id
    JOIN vffl.players p ON p.id = mr.player_id
    LEFT JOIN vffl.nfl n ON n.id = p.nfl_id
    LEFT JOIN vffl.managers mg ON mg.id = mr.manager_id
    LEFT JOIN vffl.matchup_player_stats mps
      ON mps.roster_id = mr.id
      AND mps.stat_id IN (${sql.join(statIds.map((id) => sql`${id}`), sql`, `)})
    WHERE cm.season_year = ${seasonYear}
      AND cm.league_id = ${leagueId}
      AND mr.player_id = ${playerId}
      AND ${managerFilterSql(filters.manager, "mr")}
      AND ${scopeFilterSql(filters.scope, "mr")}
    GROUP BY cm.week, cm.matchup_type, cm.division, p.name, p."position", n.abbrev,
             mg.first_name, mg.last_name, mr.slot_position, mr.actual_fpts
    ORDER BY cm.week ASC
  `);

  const rows = res.rows ?? [];
  const first = rows[0];
  const totalPrimary = rows.reduce((s, r) => s + Number(r.primary_val), 0);

  const columns: RecordBackingColumn[] = [
    { key: "week", label: "Wk", align: "center" },
    { key: "type", label: "Game Type", align: "left" },
    { key: "manager", label: "Manager", align: "left" },
    { key: "slot", label: "Slot", align: "center" },
    { key: "primary", label: meta.title, align: "right" },
    ...(spec.suppALabel ? [{ key: "suppA", label: spec.suppALabel, align: "right" as const }] : []),
    { key: "actual", label: "Fpts", align: "right" },
  ];

  return {
    title: first
      ? `${first.player_name} (${first.position}${first.nfl_team ? ` · ${first.nfl_team}` : ""})`
      : `Player #${playerId}`,
    subtitle: `${seasonYear} ${meta.title} — Weekly Log · ${first?.division ?? "VFFL"} Div`,
    grain: "season",
    entityType: "player",
    summaryStats: [
      { label: `Season ${meta.title}`, value: fmtInt(totalPrimary) },
      { label: "Games", value: fmtInt(rows.length) },
      { label: "Per Game", value: fmtDec(safeDiv(totalPrimary, rows.length), 2) },
    ],
    columns,
    rows: rows.map((r) => ({
      week: Number(r.week),
      type: String(r.matchup_type),
      manager: String(r.manager_name ?? "Unknown"),
      slot: String(r.slot_position),
      primary: fmtInt(Number(r.primary_val)),
      ...(spec.suppALabel ? { suppA: fmtInt(Number(r.supp_a)) } : {}),
      actual: fmtDec(Number(r.actual_fpts), 2),
    })),
  };
}
