/**
 * Server-side database queries for the VFFL "Hall of Fame: Streaks" page.
 *
 * Contract: src/types/hof-streaks.ts
 *
 * Schema notes (verified against live Neon PostgreSQL `vffl` namespace):
 *  - `vffl.leagues` only stores active-season rows; join strictly on `league_id` ONLY.
 *  - Completed matchups: `week > 0`, both manager IDs present, both scores NOT NULL,
 *    and NOT `(home_score = 0 AND away_score = 0)`.
 *  - Window matchup_type mapping (matching `src/db/queries/hof-players-lineups.ts`):
 *      * regular: 'Regular Season'
 *      * full:    'Regular Season', 'Wild Card', 'Semifinals', 'Championship', 'Money Game'
 *                 (excludes Consolation, Round Robin, Bye Week)
 *  - Scoring-rank definitions match `vffl.vw_season_record_backing` 100%:
 *      * weekly_rank = RANK() OVER (PARTITION BY season_year, week ORDER BY pf_num DESC)
 *      * weekly_median = ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY pf_num)::numeric, 4)
 *      * is_high_score = (weekly_rank = 1)
 *      * is_top_3      = (weekly_rank <= 3)
 *      * is_top_half   = (pf_num > weekly_median) OR (pf_num = weekly_median AND weekly_rank <= CEIL(pool_size / 2.0))
 *  - Season-grain records source from `vffl.vw_manager_season_history` filtered to
 *    completed seasons (seasons with a completed Championship matchup).
 *  - Gaps & Islands are partitioned by `(manager_id, league_id)` so a manager playing
 *    in both Red and Black divisions in the same season never interleaves two games
 *    from the same week; each manager's single best streak is then selected across divisions.
 */

import { sql, type InferSelectModel, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  vfflManagers,
  vfflMatchups,
  vfflTeams,
  vfflVwManagerSeasonHistory,
} from "@/db/schema";
import {
  STREAK_RECORDS,
  STREAK_RECORD_MAP,
  type StreakBackingColumn,
  type StreakBackingPayload,
  type StreakFilters,
  type StreakLeagueFilter,
  type StreakManagerOption,
  type StreakRecordCardData,
  type StreakRecordKey,
  type StreakRowEntry,
  type StreakWindowFilter,
} from "@/types/hof-streaks";

// ---------------------------------------------------------------------------
// Drizzle-Derived Base Entity Types
// ---------------------------------------------------------------------------

type ManagerEntity = InferSelectModel<typeof vfflManagers>;
type TeamEntity = InferSelectModel<typeof vfflTeams>;
type MatchupEntity = InferSelectModel<typeof vfflMatchups>;
type SeasonHistoryEntity = typeof vfflVwManagerSeasonHistory.$inferSelect;

// ---------------------------------------------------------------------------
// Constants & SQL Fragment Helpers
// ---------------------------------------------------------------------------

const REGULAR_SEASON_TYPES = ["Regular Season"] as const;
const FULL_SEASON_TYPES = [
  "Regular Season",
  "Wild Card",
  "Semifinals",
  "Championship",
  "Money Game",
] as const;

const WEEKLY_STREAK_KEYS: readonly StreakRecordKey[] = [
  "longest_win_streak",
  "longest_losing_skid",
  "high_score_streak",
  "top_3_streak",
  "top_half_streak",
];

const WEEKLY_DROUGHT_KEYS: readonly StreakRecordKey[] = [
  "high_score_drought",
  "top_3_drought",
  "top_half_drought",
];

const SEASON_DROUGHT_KEYS: readonly StreakRecordKey[] = [
  "playoff_drought",
  "championship_drought",
];

const SEASON_STREAK_KEYS: readonly StreakRecordKey[] = [
  "winning_season_streak",
  "playoff_appearances_streak",
  "championship_appearances_streak",
  "championship_streak",
];

function matchupTypesForWindow(window: StreakWindowFilter): readonly string[] {
  return window === "full" ? FULL_SEASON_TYPES : REGULAR_SEASON_TYPES;
}

function windowFilterSql(window: StreakWindowFilter, alias = "m"): SQL {
  const types = matchupTypesForWindow(window);
  return sql`${sql.raw(alias)}.matchup_type IN (${sql.join(
    types.map((t) => sql`${t}`),
    sql`, `
  )})`;
}

function leagueFilterSql(league: StreakLeagueFilter, alias = "ll"): SQL {
  if (league === "red") return sql`${sql.raw(alias)}.name ILIKE '%Red%'`;
  if (league === "black") return sql`${sql.raw(alias)}.name ILIKE '%Black%'`;
  return sql`TRUE`;
}

/**
 * Formats manager names as "First L." matching the `src/types/hof-streaks.ts` contract,
 * with safe fallback to display_name if first_name is blank.
 */
const MANAGER_NAME_EXPR = (alias: string) =>
  sql.raw(
    `COALESCE(NULLIF(TRIM(CONCAT(INITCAP(TRIM(${alias}.first_name)), CASE WHEN NULLIF(TRIM(${alias}.last_name), '') IS NOT NULL THEN ' ' || UPPER(LEFT(TRIM(${alias}.last_name), 1)) || '.' ELSE '' END)), ''), ${alias}.display_name)`
  );

const LEAGUE_LOOKUP_CTE = sql`
  league_lookup AS (
    SELECT DISTINCT ON (league_id) league_id, name
    FROM vffl.leagues
    ORDER BY league_id, season_year DESC
  )
`;

const TEAMS_LOOKUP_CTE = sql`
  teams_lookup AS (
    SELECT DISTINCT ON (season_year, league_id, manager_id)
      season_year,
      league_id,
      manager_id,
      TRIM(team_name) AS team_name
    FROM vffl.teams
    ORDER BY season_year, league_id, manager_id, id DESC
  )
`;

const COMPLETED_SEASONS_CTE = sql`
  completed_seasons AS (
    SELECT DISTINCT season_year, league_id
    FROM vffl.matchups
    WHERE matchup_type = 'Championship'
      AND home_score IS NOT NULL
      AND away_score IS NOT NULL
      AND NOT (home_score = 0 AND away_score = 0)
  )
`;

function weeklyRankedGamesCte(
  league: StreakLeagueFilter,
  window: StreakWindowFilter
): SQL {
  return sql`
    ${LEAGUE_LOOKUP_CTE},
    ${TEAMS_LOOKUP_CTE},
    completed_matchups AS (
      SELECT
        m.id AS matchup_id,
        m.season_year,
        m.league_id,
        m.week,
        m.matchup_type,
        m.home_manager_id,
        m.away_manager_id,
        ROUND(m.home_score::numeric, 2) AS home_score_num,
        ROUND(m.away_score::numeric, 2) AS away_score_num,
        CASE
          WHEN ll.name ILIKE '%Red%' THEN 'Red'
          WHEN ll.name ILIKE '%Black%' THEN 'Black'
          ELSE COALESCE(ll.name, 'VFFL')
        END AS division
      FROM vffl.matchups m
      JOIN league_lookup ll ON m.league_id = ll.league_id
      WHERE m.week > 0
        AND m.home_manager_id IS NOT NULL
        AND m.away_manager_id IS NOT NULL
        AND m.home_score IS NOT NULL
        AND m.away_score IS NOT NULL
        AND NOT (m.home_score = 0 AND m.away_score = 0)
        AND ${windowFilterSql(window, "m")}
        AND ${leagueFilterSql(league, "ll")}
    ),
    team_games AS (
      SELECT
        cm.matchup_id,
        cm.season_year,
        cm.league_id,
        cm.division,
        cm.week,
        cm.matchup_type,
        cm.home_manager_id AS manager_id,
        cm.away_manager_id AS opponent_manager_id,
        cm.home_score_num AS pf_num,
        cm.away_score_num AS pa_num,
        CASE
          WHEN cm.home_score_num > cm.away_score_num THEN 'W'
          WHEN cm.home_score_num < cm.away_score_num THEN 'L'
          ELSE 'T'
        END AS result
      FROM completed_matchups cm
      UNION ALL
      SELECT
        cm.matchup_id,
        cm.season_year,
        cm.league_id,
        cm.division,
        cm.week,
        cm.matchup_type,
        cm.away_manager_id AS manager_id,
        cm.home_manager_id AS opponent_manager_id,
        cm.away_score_num AS pf_num,
        cm.home_score_num AS pa_num,
        CASE
          WHEN cm.away_score_num > cm.home_score_num THEN 'W'
          WHEN cm.away_score_num < cm.home_score_num THEN 'L'
          ELSE 'T'
        END AS result
      FROM completed_matchups cm
    ),
    pool_medians AS (
      SELECT
        season_year,
        week,
        COUNT(*)::int AS pool_size,
        ROUND(
          (percentile_cont(0.5) WITHIN GROUP (ORDER BY pf_num::double precision))::numeric,
          4
        ) AS weekly_median_num
      FROM team_games
      GROUP BY season_year, week
    ),
    ranked_games AS (
      SELECT
        tg.matchup_id,
        tg.season_year,
        tg.league_id,
        tg.division,
        tg.week,
        tg.matchup_type,
        tg.manager_id,
        tg.opponent_manager_id,
        tg.pf_num,
        tg.pa_num,
        tg.result,
        pm.pool_size,
        pm.weekly_median_num,
        RANK() OVER (PARTITION BY tg.season_year, tg.week ORDER BY tg.pf_num DESC)::int AS weekly_rank,
        ROW_NUMBER() OVER (
          PARTITION BY tg.manager_id, tg.league_id
          ORDER BY tg.season_year ASC, tg.week ASC, tg.matchup_id ASC
        )::int AS seq,
        COUNT(*) OVER (PARTITION BY tg.manager_id, tg.league_id)::int AS mgr_max_seq,
        MAX(tg.season_year) OVER ()::int AS scope_max_year
      FROM team_games tg
      JOIN pool_medians pm ON pm.season_year = tg.season_year AND pm.week = tg.week
    ),
    flagged_games AS (
      SELECT
        rg.*,
        (rg.weekly_rank = 1) AS is_high_score,
        (rg.weekly_rank <= 3) AS is_top_3,
        (
          rg.pf_num > rg.weekly_median_num
          OR (
            rg.pf_num = rg.weekly_median_num
            AND rg.weekly_rank <= CEIL(rg.pool_size::numeric / 2.0)::int
          )
        ) AS is_top_half,
        (rg.season_year = rg.scope_max_year AND rg.seq = rg.mgr_max_seq) AS is_latest_active_game,
        COALESCE(tl.team_name, 'Unknown Team') AS team_name
      FROM ranked_games rg
      LEFT JOIN teams_lookup tl
        ON tl.season_year = rg.season_year
        AND tl.league_id = rg.league_id
        AND tl.manager_id = rg.manager_id
    )
  `;
}

// ---------------------------------------------------------------------------
// Formatting & Ranking Helpers
// ---------------------------------------------------------------------------

function formatPrimaryValue(recordKey: StreakRecordKey, count: number): string {
  switch (recordKey) {
    case "longest_win_streak":
      return `${count} ${count === 1 ? "Win" : "Wins"}`;
    case "longest_losing_skid":
      return `${count} ${count === 1 ? "Loss" : "Losses"}`;
    case "high_score_streak":
    case "top_3_streak":
    case "top_half_streak":
    case "high_score_drought":
    case "top_3_drought":
    case "top_half_drought":
      return `${count} ${count === 1 ? "Week" : "Weeks"}`;
    case "playoff_drought":
    case "championship_drought":
    case "winning_season_streak":
    case "playoff_appearances_streak":
    case "championship_appearances_streak":
    case "championship_streak":
      return `${count} ${count === 1 ? "Season" : "Seasons"}`;
  }
}

function formatWeekSpan(
  startYear: number,
  startWeek: number,
  endYear: number,
  endWeek: number
): string {
  if (startYear === endYear && startWeek === endWeek) {
    return `${startYear} W${startWeek}`;
  }
  return `${startYear} W${startWeek} – ${endYear} W${endWeek}`;
}

function formatSeasonSpan(startYear: number, endYear: number): string {
  if (startYear === endYear) {
    return `${startYear}`;
  }
  return `${startYear} – ${endYear}`;
}

function fmtDec(n: number, digits = 2): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function leagueLabel(league: StreakLeagueFilter): string {
  if (league === "red") return "Red Division";
  if (league === "black") return "Black Division";
  return "VFFL";
}

function windowLabel(window: StreakWindowFilter): string {
  return window === "full" ? "Full Season" : "Regular Season";
}

interface RawStreakLeaderRow extends Record<string, unknown> {
  record_key: StreakRecordKey;
  manager_id: ManagerEntity["id"];
  manager_name: string;
  team_name: TeamEntity["teamName"] | null;
  streak_len: number;
  start_year: number;
  start_week: number | null;
  end_year: number;
  end_week: number | null;
  is_active: boolean;
}

/**
 * Sorts manager-best streak rows, applies standard competition ranking (1, 2, 2, 4...)
 * across the full league scope, then optionally filters by `filters.manager`.
 */
function buildCardFromRows(
  recordKey: StreakRecordKey,
  rows: RawStreakLeaderRow[],
  managerFilter: string
): StreakRecordCardData {
  const meta = STREAK_RECORD_MAP[recordKey];

  const sorted = [...rows].sort((a, b) => {
    const lenDiff = Number(b.streak_len) - Number(a.streak_len);
    if (lenDiff !== 0) return lenDiff;
    const endYrDiff = Number(b.end_year) - Number(a.end_year);
    if (endYrDiff !== 0) return endYrDiff;
    const endWkDiff = Number(b.end_week ?? 0) - Number(a.end_week ?? 0);
    if (endWkDiff !== 0) return endWkDiff;
    return String(a.manager_name).localeCompare(String(b.manager_name));
  });

  let prevVal: number | null = null;
  let currentRank = 0;

  const rankedAll: StreakRowEntry[] = sorted.map((r, idx) => {
    const val = Number(r.streak_len);
    if (prevVal === null || val !== prevVal) {
      currentRank = idx + 1;
      prevVal = val;
    }

    const managerId = Number(r.manager_id);
    const startYear = Number(r.start_year);
    const endYear = Number(r.end_year);
    const startWeek = r.start_week != null ? Number(r.start_week) : null;
    const endWeek = r.end_week != null ? Number(r.end_week) : null;

    const isWeek = meta.grain === "week";
    const supplementalText = isWeek
      ? formatWeekSpan(startYear, startWeek ?? 1, endYear, endWeek ?? 1)
      : formatSeasonSpan(startYear, endYear);

    const backingKey = isWeek
      ? `${recordKey}:${managerId}:${startYear}:${startWeek ?? 1}:${endYear}:${endWeek ?? 1}`
      : `${recordKey}:${managerId}:${startYear}:${endYear}`;

    return {
      rank: currentRank,
      managerId,
      managerName: String(r.manager_name),
      teamName: r.team_name ? String(r.team_name) : "Unknown Team",
      primaryValue: val,
      primaryFormatted: formatPrimaryValue(recordKey, val),
      supplementalText,
      isActive: Boolean(r.is_active),
      backingKey,
    };
  });

  const filtered =
    managerFilter !== "all" && /^\d+$/.test(managerFilter)
      ? rankedAll.filter((entry) => entry.managerId === Number(managerFilter))
      : rankedAll;

  const podium: [StreakRowEntry?, StreakRowEntry?, StreakRowEntry?] = [
    filtered[0],
    filtered[1],
    filtered[2],
  ];

  return {
    recordKey: meta.recordKey,
    category: meta.category,
    grain: meta.grain,
    title: meta.title,
    definition: meta.definition,
    podium,
    allManagers: filtered,
  };
}

// ---------------------------------------------------------------------------
// 1. getStreakManagerOptions
// ---------------------------------------------------------------------------

interface ManagerOptionRow extends Record<string, unknown> {
  id: ManagerEntity["id"];
  name: string;
}

export async function getStreakManagerOptions(): Promise<StreakManagerOption[]> {
  const res = await db.execute<ManagerOptionRow>(sql`
    SELECT
      mg.id::int AS id,
      ${MANAGER_NAME_EXPR("mg")} AS name
    FROM vffl.managers mg
    WHERE EXISTS (
      SELECT 1
      FROM vffl.matchups m
      WHERE (m.home_manager_id = mg.id OR m.away_manager_id = mg.id)
        AND m.week > 0
        AND m.home_score IS NOT NULL
        AND m.away_score IS NOT NULL
        AND NOT (m.home_score = 0 AND m.away_score = 0)
    )
    ORDER BY LOWER(COALESCE(mg.first_name, mg.display_name)), LOWER(COALESCE(mg.last_name, ''))
  `);

  return (res.rows ?? []).map((r) => ({
    id: Number(r.id),
    name: String(r.name),
  }));
}

// ---------------------------------------------------------------------------
// 2. Weekly & Season Gaps-and-Islands Runners
// ---------------------------------------------------------------------------

function weeklyIslandBranch(recordKey: StreakRecordKey, conditionSql: SQL): SQL {
  return sql`
    SELECT
      ${recordKey}::text AS record_key,
      manager_id,
      league_id,
      COUNT(*)::int AS streak_len,
      (ARRAY_AGG(season_year ORDER BY seq ASC))[1]::int AS start_year,
      (ARRAY_AGG(week ORDER BY seq ASC))[1]::int AS start_week,
      (ARRAY_AGG(season_year ORDER BY seq DESC))[1]::int AS end_year,
      (ARRAY_AGG(week ORDER BY seq DESC))[1]::int AS end_week,
      (ARRAY_AGG(team_name ORDER BY seq DESC))[1] AS team_name,
      BOOL_OR(is_latest_active_game) AS is_active
    FROM (
      SELECT
        fg.*,
        (fg.seq - ROW_NUMBER() OVER (PARTITION BY fg.manager_id, fg.league_id ORDER BY fg.seq))::int AS island_id
      FROM flagged_games fg
      WHERE ${conditionSql}
    ) sub
    GROUP BY manager_id, league_id, island_id
  `;
}

async function queryWeeklyRecords(
  keys: readonly StreakRecordKey[],
  filters: StreakFilters
): Promise<Map<StreakRecordKey, RawStreakLeaderRow[]>> {
  const branches: SQL[] = [];

  for (const key of keys) {
    switch (key) {
      case "longest_win_streak":
        branches.push(weeklyIslandBranch(key, sql`fg.result = 'W'`));
        break;
      case "longest_losing_skid":
        branches.push(weeklyIslandBranch(key, sql`fg.result = 'L'`));
        break;
      case "high_score_streak":
        branches.push(weeklyIslandBranch(key, sql`fg.is_high_score = TRUE`));
        break;
      case "top_3_streak":
        branches.push(weeklyIslandBranch(key, sql`fg.is_top_3 = TRUE`));
        break;
      case "top_half_streak":
        branches.push(weeklyIslandBranch(key, sql`fg.is_top_half = TRUE`));
        break;
      case "high_score_drought":
        branches.push(weeklyIslandBranch(key, sql`fg.is_high_score = FALSE`));
        break;
      case "top_3_drought":
        branches.push(weeklyIslandBranch(key, sql`fg.is_top_3 = FALSE`));
        break;
      case "top_half_drought":
        branches.push(weeklyIslandBranch(key, sql`fg.is_top_half = FALSE`));
        break;
      default:
        break;
    }
  }

  const res = await db.execute<RawStreakLeaderRow>(sql`
    WITH
    ${weeklyRankedGamesCte(filters.league, filters.window)},
    all_islands AS (
      ${sql.join(branches, sql` UNION ALL `)}
    ),
    best_per_manager AS (
      SELECT DISTINCT ON (ai.record_key, ai.manager_id)
        ai.record_key,
        ai.manager_id,
        ${MANAGER_NAME_EXPR("mg")} AS manager_name,
        ai.team_name,
        ai.streak_len,
        ai.start_year,
        ai.start_week,
        ai.end_year,
        ai.end_week,
        ai.is_active
      FROM all_islands ai
      JOIN vffl.managers mg ON mg.id = ai.manager_id
      ORDER BY
        ai.record_key,
        ai.manager_id,
        ai.streak_len DESC,
        ai.end_year DESC,
        ai.end_week DESC,
        ai.league_id ASC
    )
    SELECT * FROM best_per_manager
  `);

  const grouped = new Map<StreakRecordKey, RawStreakLeaderRow[]>();
  for (const key of keys) grouped.set(key, []);
  for (const row of res.rows ?? []) {
    const list = grouped.get(row.record_key);
    if (list) list.push(row);
  }
  return grouped;
}

function seasonIslandBranch(recordKey: StreakRecordKey, conditionSql: SQL): SQL {
  return sql`
    SELECT
      ${recordKey}::text AS record_key,
      manager_id,
      league_id,
      COUNT(*)::int AS streak_len,
      MIN(season_year)::int AS start_year,
      NULL::int AS start_week,
      MAX(season_year)::int AS end_year,
      NULL::int AS end_week,
      (ARRAY_AGG(team_name ORDER BY season_year DESC))[1] AS team_name,
      BOOL_OR(is_latest_active_season) AS is_active
    FROM (
      SELECT
        sb.*,
        (sb.season_year - ROW_NUMBER() OVER (PARTITION BY sb.manager_id, sb.league_id ORDER BY sb.season_year ASC))::int AS island_id
      FROM season_base sb
      WHERE ${conditionSql}
    ) sub
    GROUP BY manager_id, league_id, island_id
  `;
}

async function querySeasonRecords(
  keys: readonly StreakRecordKey[],
  filters: StreakFilters
): Promise<Map<StreakRecordKey, RawStreakLeaderRow[]>> {
  const branches: SQL[] = [];

  for (const key of keys) {
    switch (key) {
      case "playoff_drought":
        branches.push(seasonIslandBranch(key, sql`sb.made_playoffs = FALSE`));
        break;
      case "championship_drought":
        branches.push(seasonIslandBranch(key, sql`sb.is_champion = FALSE`));
        break;
      case "winning_season_streak":
        branches.push(seasonIslandBranch(key, sql`sb.h2h_wins > sb.h2h_losses`));
        break;
      case "playoff_appearances_streak":
        branches.push(seasonIslandBranch(key, sql`sb.made_playoffs = TRUE`));
        break;
      case "championship_appearances_streak":
        branches.push(
          seasonIslandBranch(key, sql`(sb.is_champion = TRUE OR sb.is_runner_up = TRUE)`)
        );
        break;
      case "championship_streak":
        branches.push(seasonIslandBranch(key, sql`sb.is_champion = TRUE`));
        break;
      default:
        break;
    }
  }

  const res = await db.execute<RawStreakLeaderRow>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${COMPLETED_SEASONS_CTE},
    season_base AS (
      SELECT
        msh.manager_id,
        msh.season_year,
        msh.league_id,
        COALESCE(NULLIF(TRIM(msh.team_name), ''), 'Unknown Team') AS team_name,
        COALESCE(msh.h2h_wins, 0)::int AS h2h_wins,
        COALESCE(msh.h2h_losses, 0)::int AS h2h_losses,
        COALESCE(msh.made_playoffs, FALSE) AS made_playoffs,
        COALESCE(msh.is_champion, FALSE) AS is_champion,
        COALESCE(msh.is_runner_up, FALSE) AS is_runner_up,
        (msh.season_year = MAX(msh.season_year) OVER ()) AS is_latest_active_season
      FROM vffl.vw_manager_season_history msh
      JOIN league_lookup ll ON ll.league_id = msh.league_id
      JOIN completed_seasons cs
        ON cs.season_year = msh.season_year AND cs.league_id = msh.league_id
      WHERE ${leagueFilterSql(filters.league, "ll")}
    ),
    all_islands AS (
      ${sql.join(branches, sql` UNION ALL `)}
    ),
    best_per_manager AS (
      SELECT DISTINCT ON (ai.record_key, ai.manager_id)
        ai.record_key,
        ai.manager_id,
        ${MANAGER_NAME_EXPR("mg")} AS manager_name,
        ai.team_name,
        ai.streak_len,
        ai.start_year,
        ai.start_week,
        ai.end_year,
        ai.end_week,
        ai.is_active
      FROM all_islands ai
      JOIN vffl.managers mg ON mg.id = ai.manager_id
      ORDER BY
        ai.record_key,
        ai.manager_id,
        ai.streak_len DESC,
        ai.end_year DESC,
        ai.league_id ASC
    )
    SELECT * FROM best_per_manager
  `);

  const grouped = new Map<StreakRecordKey, RawStreakLeaderRow[]>();
  for (const key of keys) grouped.set(key, []);
  for (const row of res.rows ?? []) {
    const list = grouped.get(row.record_key);
    if (list) list.push(row);
  }
  return grouped;
}

// ---------------------------------------------------------------------------
// 3. getHofStreaksCards
// ---------------------------------------------------------------------------

export async function getHofStreaksCards(
  filters: StreakFilters
): Promise<StreakRecordCardData[]> {
  const categoryMetas = STREAK_RECORDS.filter(
    (r) => r.category === filters.category
  );

  if (filters.category === "weekly-streaks") {
    const map = await queryWeeklyRecords(WEEKLY_STREAK_KEYS, filters);
    return categoryMetas.map((meta) =>
      buildCardFromRows(meta.recordKey, map.get(meta.recordKey) ?? [], filters.manager)
    );
  }

  if (filters.category === "season-streaks") {
    const map = await querySeasonRecords(SEASON_STREAK_KEYS, filters);
    return categoryMetas.map((meta) =>
      buildCardFromRows(meta.recordKey, map.get(meta.recordKey) ?? [], filters.manager)
    );
  }

  // Category 2: droughts (3 weekly + 2 season)
  const [weeklyMap, seasonMap] = await Promise.all([
    queryWeeklyRecords(WEEKLY_DROUGHT_KEYS, filters),
    querySeasonRecords(SEASON_DROUGHT_KEYS, filters),
  ]);

  return categoryMetas.map((meta) => {
    const rows =
      meta.grain === "week"
        ? weeklyMap.get(meta.recordKey) ?? []
        : seasonMap.get(meta.recordKey) ?? [];
    return buildCardFromRows(meta.recordKey, rows, filters.manager);
  });
}

// ---------------------------------------------------------------------------
// 4. getStreakBackingData
// ---------------------------------------------------------------------------

interface WeeklyBackingRow extends Record<string, unknown> {
  season_year: MatchupEntity["seasonYear"];
  week: MatchupEntity["week"];
  league_id: MatchupEntity["leagueId"];
  division: string;
  matchup_type: MatchupEntity["matchupType"];
  manager_name: string;
  team_name: string;
  opponent_name: string;
  opponent_team_name: string | null;
  pf_num: string | number;
  pa_num: string | number;
  result: string;
  weekly_rank: number;
  pool_size: number;
  weekly_median_num: string | number;
  is_latest_active_game: boolean;
  cond_met: boolean;
}

interface SeasonBackingRow extends Record<string, unknown> {
  season_year: NonNullable<SeasonHistoryEntity["seasonYear"]>;
  league_id: NonNullable<SeasonHistoryEntity["leagueId"]>;
  division: string;
  manager_name: string;
  team_name: string;
  h2h_wins: number;
  h2h_losses: number;
  h2h_ties: number;
  h2h_record: string;
  points_for: string | number;
  made_playoffs: boolean;
  is_champion: boolean;
  is_runner_up: boolean;
  is_latest_active_season: boolean;
  cond_met: boolean;
}

function weeklyConditionSql(recordKey: StreakRecordKey): SQL {
  switch (recordKey) {
    case "longest_win_streak":
      return sql`fg.result = 'W'`;
    case "longest_losing_skid":
      return sql`fg.result = 'L'`;
    case "high_score_streak":
      return sql`fg.is_high_score = TRUE`;
    case "top_3_streak":
      return sql`fg.is_top_3 = TRUE`;
    case "top_half_streak":
      return sql`fg.is_top_half = TRUE`;
    case "high_score_drought":
      return sql`fg.is_high_score = FALSE`;
    case "top_3_drought":
      return sql`fg.is_top_3 = FALSE`;
    case "top_half_drought":
      return sql`fg.is_top_half = FALSE`;
    default:
      return sql`FALSE`;
  }
}

function seasonConditionSql(recordKey: StreakRecordKey): SQL {
  switch (recordKey) {
    case "playoff_drought":
      return sql`sb.made_playoffs = FALSE`;
    case "championship_drought":
      return sql`sb.is_champion = FALSE`;
    case "winning_season_streak":
      return sql`sb.h2h_wins > sb.h2h_losses`;
    case "playoff_appearances_streak":
      return sql`sb.made_playoffs = TRUE`;
    case "championship_appearances_streak":
      return sql`(sb.is_champion = TRUE OR sb.is_runner_up = TRUE)`;
    case "championship_streak":
      return sql`sb.is_champion = TRUE`;
    default:
      return sql`FALSE`;
  }
}

export async function getStreakBackingData(
  backingKey: string,
  filters: StreakFilters
): Promise<StreakBackingPayload> {
  const parts = backingKey.split(":");
  const recordKey = parts[0] as StreakRecordKey;
  const meta = STREAK_RECORD_MAP[recordKey];
  if (!meta) {
    throw new Error(`Unknown streak recordKey: ${parts[0]}`);
  }

  if (meta.grain === "week") {
    if (parts.length !== 6) {
      throw new Error("Invalid week-grain backingKey");
    }
    const managerId = Number(parts[1]);
    const startYear = Number(parts[2]);
    const startWeek = Number(parts[3]);
    const endYear = Number(parts[4]);
    const endWeek = Number(parts[5]);

    const res = await db.execute<WeeklyBackingRow>(sql`
      WITH
      ${weeklyRankedGamesCte(filters.league, filters.window)},
      mgr_span AS (
        SELECT
          fg.season_year,
          fg.week,
          fg.league_id,
          fg.division,
          fg.matchup_type,
          ${MANAGER_NAME_EXPR("mg")} AS manager_name,
          fg.team_name,
          ${MANAGER_NAME_EXPR("opp")} AS opponent_name,
          otl.team_name AS opponent_team_name,
          fg.pf_num,
          fg.pa_num,
          fg.result,
          fg.weekly_rank,
          fg.pool_size,
          fg.weekly_median_num,
          fg.is_latest_active_game,
          (${weeklyConditionSql(recordKey)}) AS cond_met
        FROM flagged_games fg
        JOIN vffl.managers mg ON mg.id = fg.manager_id
        JOIN vffl.managers opp ON opp.id = fg.opponent_manager_id
        LEFT JOIN teams_lookup otl
          ON otl.season_year = fg.season_year
          AND otl.league_id = fg.league_id
          AND otl.manager_id = fg.opponent_manager_id
        WHERE fg.manager_id = ${managerId}
          AND (fg.season_year, fg.week) >= (${startYear}, ${startWeek})
          AND (fg.season_year, fg.week) <= (${endYear}, ${endWeek})
      )
      SELECT *
      FROM mgr_span
      ORDER BY season_year ASC, week ASC, league_id ASC
    `);

    const allSpanRows = res.rows ?? [];

    // If the manager played in both Red and Black divisions during this span,
    // pick the division where every game in the span satisfies the streak condition.
    const byLeague = new Map<number, WeeklyBackingRow[]>();
    for (const r of allSpanRows) {
      const lid = Number(r.league_id);
      const list = byLeague.get(lid);
      if (list) list.push(r);
      else byLeague.set(lid, [r]);
    }

    let chosenRows: WeeklyBackingRow[] = [];
    if (byLeague.size <= 1) {
      chosenRows = allSpanRows;
    } else {
      const candidates = [...byLeague.values()];
      candidates.sort((a, b) => {
        const aAll = a.every((r) => Boolean(r.cond_met)) ? 1 : 0;
        const bAll = b.every((r) => Boolean(r.cond_met)) ? 1 : 0;
        if (bAll !== aAll) return bAll - aAll;
        return b.length - a.length;
      });
      chosenRows = candidates[0] ?? [];
    }

    const managerName = chosenRows[0]?.manager_name ?? "Manager";
    const teamName = chosenRows[chosenRows.length - 1]?.team_name ?? "Unknown Team";
    const spanText = formatWeekSpan(startYear, startWeek, endYear, endWeek);
    const count = chosenRows.length;
    const isActive = chosenRows.some((r) => Boolean(r.is_latest_active_game));

    const totalPf = chosenRows.reduce((s, r) => s + Number(r.pf_num), 0);
    const avgPf = count > 0 ? totalPf / count : 0;
    const wins = chosenRows.filter((r) => r.result === "W").length;
    const losses = chosenRows.filter((r) => r.result === "L").length;
    const ties = chosenRows.filter((r) => r.result === "T").length;
    const wlText = ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
    const avgRank =
      count > 0
        ? chosenRows.reduce((s, r) => s + Number(r.weekly_rank), 0) / count
        : 0;

    const columns: StreakBackingColumn[] = [
      { key: "weekLabel", label: "Week", align: "left" },
      { key: "matchupType", label: "Stage", align: "left" },
      { key: "opponent", label: "Opponent", align: "left" },
      { key: "pointsFor", label: "PF", align: "right" },
      { key: "pointsAgainst", label: "PA", align: "right" },
      { key: "result", label: "Result", align: "center" },
      { key: "weeklyRank", label: "Rank", align: "right" },
      { key: "weeklyMedian", label: "Median", align: "right" },
    ];

    return {
      recordKey,
      title: `${meta.title} — ${managerName}`,
      subtitle: `${teamName} · ${spanText} (${formatPrimaryValue(recordKey, count)})`,
      grain: "week",
      isActive,
      summaryStats: [
        { label: "Length", value: formatPrimaryValue(recordKey, count) },
        { label: "Span", value: spanText },
        { label: "H2H Record", value: wlText },
        { label: "Avg PF", value: fmtDec(avgPf, 2) },
        { label: "Avg Rank", value: `#${fmtDec(avgRank, 1)}` },
      ],
      columns,
      rows: chosenRows.map((r) => ({
        weekLabel: `${r.season_year} W${r.week}`,
        matchupType: r.matchup_type ?? "Regular Season",
        opponent: String(r.opponent_name),
        pointsFor: fmtDec(Number(r.pf_num), 2),
        pointsAgainst: fmtDec(Number(r.pa_num), 2),
        result: String(r.result),
        weeklyRank: `#${r.weekly_rank} / ${r.pool_size}`,
        weeklyMedian: fmtDec(Number(r.weekly_median_num), 2),
      })),
      footnote: `${leagueLabel(filters.league)} · ${windowLabel(filters.window)} · Weekly ranks and medians computed across all managers playing each week in scope.`,
    };
  }

  // Season-grain backing modal
  if (parts.length !== 4) {
    throw new Error("Invalid season-grain backingKey");
  }
  const managerId = Number(parts[1]);
  const startYear = Number(parts[2]);
  const endYear = Number(parts[3]);

  const res = await db.execute<SeasonBackingRow>(sql`
    WITH
    ${LEAGUE_LOOKUP_CTE},
    ${COMPLETED_SEASONS_CTE},
    season_base AS (
      SELECT
        msh.manager_id,
        msh.season_year,
        msh.league_id,
        CASE
          WHEN ll.name ILIKE '%Red%' THEN 'Red'
          WHEN ll.name ILIKE '%Black%' THEN 'Black'
          ELSE COALESCE(ll.name, 'VFFL')
        END AS division,
        ${MANAGER_NAME_EXPR("mg")} AS manager_name,
        COALESCE(NULLIF(TRIM(msh.team_name), ''), 'Unknown Team') AS team_name,
        COALESCE(msh.h2h_wins, 0)::int AS h2h_wins,
        COALESCE(msh.h2h_losses, 0)::int AS h2h_losses,
        COALESCE(msh.h2h_ties, 0)::int AS h2h_ties,
        COALESCE(msh.h2h_record, '0-0') AS h2h_record,
        COALESCE(msh.points_for, 0)::numeric AS points_for,
        COALESCE(msh.made_playoffs, FALSE) AS made_playoffs,
        COALESCE(msh.is_champion, FALSE) AS is_champion,
        COALESCE(msh.is_runner_up, FALSE) AS is_runner_up,
        (msh.season_year = MAX(msh.season_year) OVER ()) AS is_latest_active_season
      FROM vffl.vw_manager_season_history msh
      JOIN vffl.managers mg ON mg.id = msh.manager_id
      JOIN league_lookup ll ON ll.league_id = msh.league_id
      JOIN completed_seasons cs
        ON cs.season_year = msh.season_year AND cs.league_id = msh.league_id
      WHERE ${leagueFilterSql(filters.league, "ll")}
    )
    SELECT
      sb.*,
      (${seasonConditionSql(recordKey)}) AS cond_met
    FROM season_base sb
    WHERE sb.manager_id = ${managerId}
      AND sb.season_year >= ${startYear}
      AND sb.season_year <= ${endYear}
    ORDER BY sb.season_year ASC, sb.league_id ASC
  `);

  const allSpanRows = res.rows ?? [];

  const byLeague = new Map<number, SeasonBackingRow[]>();
  for (const r of allSpanRows) {
    const lid = Number(r.league_id);
    const list = byLeague.get(lid);
    if (list) list.push(r);
    else byLeague.set(lid, [r]);
  }

  let chosenRows: SeasonBackingRow[] = [];
  if (byLeague.size <= 1) {
    chosenRows = allSpanRows;
  } else {
    const candidates = [...byLeague.values()];
    candidates.sort((a, b) => {
      const aAll = a.every((r) => Boolean(r.cond_met)) ? 1 : 0;
      const bAll = b.every((r) => Boolean(r.cond_met)) ? 1 : 0;
      if (bAll !== aAll) return bAll - aAll;
      return b.length - a.length;
    });
    chosenRows = candidates[0] ?? [];
  }

  const managerName = chosenRows[0]?.manager_name ?? "Manager";
  const teamName = chosenRows[chosenRows.length - 1]?.team_name ?? "Unknown Team";
  const spanText = formatSeasonSpan(startYear, endYear);
  const count = chosenRows.length;
  const isActive = chosenRows.some((r) => Boolean(r.is_latest_active_season));

  const totalWins = chosenRows.reduce((s, r) => s + Number(r.h2h_wins), 0);
  const totalLosses = chosenRows.reduce((s, r) => s + Number(r.h2h_losses), 0);
  const totalTies = chosenRows.reduce((s, r) => s + Number(r.h2h_ties), 0);
  const combinedH2h =
    totalTies > 0
      ? `${totalWins}-${totalLosses}-${totalTies}`
      : `${totalWins}-${totalLosses}`;
  const avgPf =
    count > 0
      ? chosenRows.reduce((s, r) => s + Number(r.points_for), 0) / count
      : 0;
  const titles = chosenRows.filter((r) => Boolean(r.is_champion)).length;

  const columns: StreakBackingColumn[] = [
    { key: "seasonYear", label: "Season", align: "left" },
    { key: "division", label: "Division", align: "left" },
    { key: "teamName", label: "Team", align: "left" },
    { key: "h2hRecord", label: "H2H", align: "center" },
    { key: "pointsFor", label: "PF", align: "right" },
    { key: "playoffs", label: "Playoffs", align: "center" },
    { key: "finish", label: "Finish", align: "center" },
  ];

  return {
    recordKey,
    title: `${meta.title} — ${managerName}`,
    subtitle: `${teamName} · ${spanText} (${formatPrimaryValue(recordKey, count)})`,
    grain: "season",
    isActive,
    summaryStats: [
      { label: "Length", value: formatPrimaryValue(recordKey, count) },
      { label: "Span", value: spanText },
      { label: "Combined H2H", value: combinedH2h },
      { label: "Avg PF / Season", value: fmtDec(avgPf, 2) },
      { label: "Titles", value: String(titles) },
    ],
    columns,
    rows: chosenRows.map((r) => {
      let finish = "Missed";
      if (r.is_champion) finish = "Champion";
      else if (r.is_runner_up) finish = "Runner-Up";
      else if (r.made_playoffs) finish = "Playoffs";

      return {
        seasonYear: Number(r.season_year),
        division: String(r.division),
        teamName: String(r.team_name),
        h2hRecord: String(r.h2h_record),
        pointsFor: fmtDec(Number(r.points_for), 2),
        playoffs: r.made_playoffs ? "Yes" : "No",
        finish,
      };
    }),
    footnote: `${leagueLabel(filters.league)} · Completed seasons only (sourced from vffl.vw_manager_season_history).`,
  };
}
