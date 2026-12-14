/**
 * Server-side queries for the VFFL Hall of Fame — "Matchup Records" page
 * (/vffl/records/matchups).
 *
 * Contract: src/types/matchup-records.ts
 *
 * Sources (all in the `vffl` namespace):
 *  - vffl.matchups  — game-level home/away scores, matchup_type, league_id
 *  - vffl.leagues   — division name (active-season rows only → joined on league_id ONLY)
 *  - vffl.managers  — names + `active` flag
 *  - vffl.teams     — season-specific team names (manager_id + league_id + season_year)
 *
 * Business rules:
 *  - Granularity: each played game yields two team perspectives (home + away).
 *  - Played games only: both manager ids present, both scores NOT NULL, and not 0–0.
 *  - Window (matchup_type):
 *      regular  → 'Regular Season'
 *      playoffs → Winner's Bracket: 'Wild Card', 'Semifinals', 'Championship', 'Money Game'
 *      full     → regular + Winner's Bracket
 *    Excluded always: 'Consolation', '1st/2nd/3rd Round Robin' (losers bracket) and
 *    'Bye Week' (artificial pairing of the two bye seeds — not a real head-to-head).
 *  - Scope: every matchup is intra-division (both teams share matchup.league_id), so
 *    red/black simply filters games whose league name contains "Red"/"Black".
 *  - Managers=active: single-team records require the record-holder to be active;
 *    combined-score records require at least one of the two managers to be active.
 *  - Combined-score records are deduped to one row per game; the record-holder
 *    perspective is the winner (home team on a tie).
 *  - Deterministic tie-breaks: value, then earlier season, earlier week, lower matchup id,
 *    lower manager id.
 *
 * Performance: ONE round-trip computes all 9 records with ROW_NUMBER() partitioned by
 * record / record+season / record+season+week and returns only podium, season-#1 and
 * week-#1 rows (~hundreds of rows). JS only buckets those flat rows into cards.
 */

import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  MATCHUP_RECORD_META,
  type MatchupRecordCardData,
  type MatchupRecordEntry,
  type MatchupRecordFilters,
  type MatchupRecordKey,
  type MatchupRecordScope,
  type MatchupRecordWindow,
  type SeasonRecordSummary,
  type WeekMatchupGame,
} from "@/types/matchup-records";

// -----------------------------------------------------------------------------
// Constants & SQL fragment builders
// -----------------------------------------------------------------------------
const REGULAR_SEASON_TYPES = ["Regular Season"] as const;
const WINNERS_BRACKET_TYPES = ["Wild Card", "Semifinals", "Championship", "Money Game"] as const;

function matchupTypesForWindow(window: MatchupRecordWindow): readonly string[] {
  switch (window) {
    case "playoffs":
      return WINNERS_BRACKET_TYPES;
    case "full":
      return [...REGULAR_SEASON_TYPES, ...WINNERS_BRACKET_TYPES];
    case "regular":
    default:
      return REGULAR_SEASON_TYPES;
  }
}

function windowFilter(window: MatchupRecordWindow): SQL {
  const types = matchupTypesForWindow(window);
  return sql`m.matchup_type IN (${sql.join(
    types.map((t) => sql`${t}`),
    sql`, `
  )})`;
}

function scopeFilter(scope: MatchupRecordScope): SQL {
  if (scope === "red") return sql`ll.name ILIKE '%Red%'`;
  if (scope === "black") return sql`ll.name ILIKE '%Black%'`;
  return sql`TRUE`;
}

/**
 * Shared CTEs: `league_lookup` + `games` (played games, window/scope filtered,
 * scores rounded to 2 decimals as numeric to avoid REAL float noise).
 */
function gamesCte(scope: MatchupRecordScope, window: MatchupRecordWindow, extra: SQL = sql`TRUE`): SQL {
  return sql`
    league_lookup AS (
      SELECT DISTINCT ON (league_id) league_id, name
      FROM vffl.leagues
      ORDER BY league_id, season_year DESC
    ),
    games AS (
      SELECT
        m.id AS matchup_id,
        m.season_year,
        m.week,
        m.league_id,
        m.matchup_type,
        CASE
          WHEN ll.name ILIKE '%Red%' THEN 'Red'
          WHEN ll.name ILIKE '%Black%' THEN 'Black'
          ELSE COALESCE(ll.name, 'VFFL')
        END AS division,
        m.home_manager_id,
        m.away_manager_id,
        ROUND(m.home_score::numeric, 2) AS home_score,
        ROUND(m.away_score::numeric, 2) AS away_score
      FROM vffl.matchups m
      LEFT JOIN league_lookup ll ON m.league_id = ll.league_id
      WHERE m.week > 0
        AND m.home_manager_id IS NOT NULL
        AND m.away_manager_id IS NOT NULL
        AND m.home_score IS NOT NULL
        AND m.away_score IS NOT NULL
        AND NOT (m.home_score = 0 AND m.away_score = 0)
        AND ${windowFilter(window)}
        AND ${scopeFilter(scope)}
        AND ${extra}
    )`;
}

const MANAGER_NAME = (alias: string) =>
  sql.raw(`(${alias}.first_name || ' ' || LEFT(${alias}.last_name, 1))`);

// -----------------------------------------------------------------------------
// Row types returned by raw SQL
// -----------------------------------------------------------------------------
interface RankedRecordRow extends Record<string, unknown> {
  record_key: MatchupRecordKey;
  season_year: number;
  week: number;
  division: string;
  manager_name: string | null;
  team_name: string | null;
  opponent_name: string | null;
  opponent_team_name: string | null;
  team_score: string | number;
  opp_score: string | number;
  record_value: string | number;
  overall_rank: string | number;
  season_rank: string | number;
  week_rank: string | number;
}

interface WeekGameRow extends Record<string, unknown> {
  season_year: number;
  week: number;
  division: string;
  matchup_type: string;
  home_manager: string | null;
  home_team: string | null;
  home_score: string | number;
  away_manager: string | null;
  away_team: string | null;
  away_score: string | number;
}

// -----------------------------------------------------------------------------
// Formatting
// -----------------------------------------------------------------------------
const MARGIN_KEYS: ReadonlySet<MatchupRecordKey> = new Set(["biggest_blowout", "narrowest_win"]);

function formatRecordValue(key: MatchupRecordKey, value: number): string {
  if (key === "largest_share_of_game") return `${(value * 100).toFixed(1)}%`;
  if (MARGIN_KEYS.has(key)) return `+${value.toFixed(2)}`;
  return value.toFixed(2);
}

function toEntry(row: RankedRecordRow, rank: number): MatchupRecordEntry {
  const teamScore = Number(row.team_score);
  const opponentScore = Number(row.opp_score);
  const recordValue = Number(row.record_value);
  const opponentManagerName = row.opponent_name ?? "Unknown";
  const opponentTeamName = row.opponent_team_name ?? "Unknown Team";
  return {
    rank,
    season: Number(row.season_year),
    week: Number(row.week),
    division: row.division,
    managerName: row.manager_name ?? "Unknown",
    teamName: row.team_name ?? "Unknown Team",
    opponentManagerName,
    opponentTeamName,
    teamScore,
    opponentScore,
    recordValue,
    recordValueFormatted: formatRecordValue(row.record_key, recordValue),
    supplementalText: `vs. ${opponentManagerName} (${opponentTeamName}) · ${teamScore.toFixed(
      2
    )} – ${opponentScore.toFixed(2)}`,
  };
}

// -----------------------------------------------------------------------------
// getMatchupRecords
// -----------------------------------------------------------------------------
/**
 * Returns all 9 matchup record cards (MATCHUP_RECORD_META order).
 *  - podium: top 3 all-time (rank 1–3)
 *  - seasons: #1 per season (season desc), each with weeklyLeaders (#1 per week, week asc)
 *    `rank` on season/weekly entries is the rank within that season/week (always 1).
 */
export async function getMatchupRecords(
  filters: MatchupRecordFilters
): Promise<MatchupRecordCardData[]> {
  const activeOnly = filters.managers === "active";
  const holderActive = activeOnly ? sql`e.mgr_active` : sql`TRUE`;
  const eitherActive = activeOnly ? sql`(e.mgr_active OR e.opp_active)` : sql`TRUE`;

  // Ranking order: dir = 1 → higher is better, dir = -1 → lower is better.
  const ord = sql.raw(
    `(c.record_value * c.dir) DESC, c.season_year ASC, c.week ASC, c.matchup_id ASC, c.manager_id ASC`
  );

  const result = await db.execute<RankedRecordRow>(sql`
    WITH
    ${gamesCte(filters.scope, filters.window)},
    perspectives AS (
      SELECT g.matchup_id, g.season_year, g.week, g.division,
             g.home_manager_id AS manager_id, g.away_manager_id AS opponent_id,
             g.home_score AS team_score, g.away_score AS opp_score, g.league_id, TRUE AS is_home
      FROM games g
      UNION ALL
      SELECT g.matchup_id, g.season_year, g.week, g.division,
             g.away_manager_id, g.home_manager_id,
             g.away_score, g.home_score, g.league_id, FALSE
      FROM games g
    ),
    enriched AS (
      SELECT
        p.*,
        p.team_score + p.opp_score AS combined,
        p.team_score - p.opp_score AS margin,
        (p.team_score > p.opp_score OR (p.team_score = p.opp_score AND p.is_home)) AS game_holder,
        COALESCE(mg.active, TRUE) AS mgr_active,
        COALESCE(og.active, TRUE) AS opp_active,
        ${MANAGER_NAME("mg")} AS manager_name,
        ${MANAGER_NAME("og")} AS opponent_name,
        t.team_name,
        ot.team_name AS opponent_team_name
      FROM perspectives p
      LEFT JOIN vffl.managers mg ON mg.id = p.manager_id
      LEFT JOIN vffl.managers og ON og.id = p.opponent_id
      LEFT JOIN vffl.teams t
        ON t.manager_id = p.manager_id AND t.league_id = p.league_id AND t.season_year = p.season_year
      LEFT JOIN vffl.teams ot
        ON ot.manager_id = p.opponent_id AND ot.league_id = p.league_id AND ot.season_year = p.season_year
    ),
    candidates AS (
      SELECT 'highest_team_score'::text AS record_key, e.*, e.team_score AS record_value, 1 AS dir
        FROM enriched e WHERE ${holderActive}
      UNION ALL
      SELECT 'lowest_team_score', e.*, e.team_score, -1
        FROM enriched e WHERE ${holderActive}
      UNION ALL
      SELECT 'highest_combined_score', e.*, e.combined, 1
        FROM enriched e WHERE e.game_holder AND ${eitherActive}
      UNION ALL
      SELECT 'lowest_combined_score', e.*, e.combined, -1
        FROM enriched e WHERE e.game_holder AND ${eitherActive}
      UNION ALL
      SELECT 'biggest_blowout', e.*, e.margin, 1
        FROM enriched e WHERE e.margin > 0 AND ${holderActive}
      UNION ALL
      SELECT 'narrowest_win', e.*, e.margin, -1
        FROM enriched e WHERE e.margin > 0 AND ${holderActive}
      UNION ALL
      SELECT 'highest_score_in_loss', e.*, e.team_score, 1
        FROM enriched e WHERE e.margin < 0 AND ${holderActive}
      UNION ALL
      SELECT 'lowest_score_in_win', e.*, e.team_score, -1
        FROM enriched e WHERE e.margin > 0 AND ${holderActive}
      UNION ALL
      SELECT 'largest_share_of_game', e.*, e.team_score / e.combined, 1
        FROM enriched e WHERE e.combined > 0 AND ${holderActive}
    ),
    ranked AS (
      SELECT
        c.*,
        ROW_NUMBER() OVER (PARTITION BY c.record_key ORDER BY ${ord}) AS overall_rank,
        ROW_NUMBER() OVER (PARTITION BY c.record_key, c.season_year ORDER BY ${ord}) AS season_rank,
        ROW_NUMBER() OVER (PARTITION BY c.record_key, c.season_year, c.week ORDER BY ${ord}) AS week_rank
      FROM candidates c
    )
    SELECT
      r.record_key,
      r.season_year::int AS season_year,
      r.week::int AS week,
      r.division,
      r.manager_name,
      r.team_name,
      r.opponent_name,
      r.opponent_team_name,
      r.team_score,
      r.opp_score,
      r.record_value,
      r.overall_rank::int AS overall_rank,
      r.season_rank::int AS season_rank,
      r.week_rank::int AS week_rank
    FROM ranked r
    WHERE r.overall_rank <= 3 OR r.season_rank = 1 OR r.week_rank = 1
    ORDER BY r.record_key, r.season_year DESC, r.week ASC, r.overall_rank ASC
  `);

  const rows = result.rows ?? [];

  // Bucket flat rows by record key (light grouping only; all ranking done in SQL).
  const byKey = new Map<MatchupRecordKey, RankedRecordRow[]>();
  for (const row of rows) {
    const list = byKey.get(row.record_key);
    if (list) list.push(row);
    else byKey.set(row.record_key, [row]);
  }

  return MATCHUP_RECORD_META.map((meta) => {
    const keyRows = byKey.get(meta.key) ?? [];

    const podiumRows = keyRows
      .filter((r) => Number(r.overall_rank) <= 3)
      .sort((a, b) => Number(a.overall_rank) - Number(b.overall_rank));
    const podium: MatchupRecordCardData["podium"] = [
      podiumRows[0] ? toEntry(podiumRows[0], 1) : undefined,
      podiumRows[1] ? toEntry(podiumRows[1], 2) : undefined,
      podiumRows[2] ? toEntry(podiumRows[2], 3) : undefined,
    ];

    const seasonMap = new Map<number, { top?: RankedRecordRow; weeks: RankedRecordRow[] }>();
    for (const r of keyRows) {
      const season = Number(r.season_year);
      let bucket = seasonMap.get(season);
      if (!bucket) {
        bucket = { weeks: [] };
        seasonMap.set(season, bucket);
      }
      if (Number(r.season_rank) === 1) bucket.top = r;
      if (Number(r.week_rank) === 1) bucket.weeks.push(r);
    }

    const seasons: SeasonRecordSummary[] = [...seasonMap.entries()]
      .filter((entry): entry is [number, { top: RankedRecordRow; weeks: RankedRecordRow[] }] =>
        Boolean(entry[1].top)
      )
      .sort((a, b) => b[0] - a[0])
      .map(([season, bucket]) => ({
        season,
        topRecord: toEntry(bucket.top, 1),
        weeklyLeaders: bucket.weeks
          .sort((a, b) => Number(a.week) - Number(b.week))
          .map((w) => toEntry(w, 1)),
      }));

    return {
      key: meta.key,
      category: meta.category,
      title: meta.title,
      definition: meta.definition,
      podium,
      seasons,
    };
  });
}

// -----------------------------------------------------------------------------
// getWeekMatchups
// -----------------------------------------------------------------------------
/**
 * All played games for a season/week, respecting scope (division) and window
 * (matchup_type). Ordered by division, then matchup type, then matchup id.
 */
export async function getWeekMatchups(
  season: number,
  week: number,
  scope: MatchupRecordScope,
  window: MatchupRecordWindow
): Promise<WeekMatchupGame[]> {
  const result = await db.execute<WeekGameRow>(sql`
    WITH
    ${gamesCte(scope, window, sql`m.season_year = ${season} AND m.week = ${week}`)}
    SELECT
      g.season_year::int AS season_year,
      g.week::int AS week,
      g.division,
      g.matchup_type,
      ${MANAGER_NAME("hm")} AS home_manager,
      ht.team_name AS home_team,
      g.home_score,
      ${MANAGER_NAME("am")} AS away_manager,
      at.team_name AS away_team,
      g.away_score
    FROM games g
    LEFT JOIN vffl.managers hm ON hm.id = g.home_manager_id
    LEFT JOIN vffl.managers am ON am.id = g.away_manager_id
    LEFT JOIN vffl.teams ht
      ON ht.manager_id = g.home_manager_id AND ht.league_id = g.league_id AND ht.season_year = g.season_year
    LEFT JOIN vffl.teams at
      ON at.manager_id = g.away_manager_id AND at.league_id = g.league_id AND at.season_year = g.season_year
    ORDER BY g.division DESC, g.matchup_type, g.matchup_id
  `);

  return (result.rows ?? []).map((r) => ({
    season: Number(r.season_year),
    week: Number(r.week),
    division: r.division,
    homeManager: r.home_manager ?? "Unknown",
    homeTeam: r.home_team ?? "Unknown Team",
    homeScore: Number(r.home_score),
    awayManager: r.away_manager ?? "Unknown",
    awayTeam: r.away_team ?? "Unknown Team",
    awayScore: Number(r.away_score),
    matchupType: r.matchup_type,
  }));
}
