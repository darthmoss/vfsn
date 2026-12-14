"use server";

import { and, asc, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { vfflVwSeasonRecordBacking } from "@/db/schema";
import { scopeToDb } from "@/lib/vffl/career-records-queries";
import type {
  CareerRecordCategory,
  CareerRecordScope,
  CareerRecordWindow,
} from "@/lib/vffl/career-records-types";

export interface CareerSeasonGameRow {
  week: number;
  matchupType: string | null;
  opponentManagerName: string | null;
  opponentTeamName: string | null;
  pointsFor: number | null;
  pointsAgainst: number | null;
  margin: number | null;
  result: string | null;
  weeklyMedian: number | null;
  vsMedianResult: string | null;
  weeklyRank: number | null;
  isHighScoreWeek: boolean | null;
  isTopHalf: boolean | null;
  weeklyAllPlayWins: number | null;
  weeklyAllPlayLosses: number | null;
  weeklyAllPlayTies: number | null;
  isBlowoutWin30: boolean | null;
  isBlowoutLoss30: boolean | null;
  gameLuck: number | null;
  deservedWinProb: number | null;
  luckCategory: string | null;
}

export interface FetchCareerSeasonGamesParams {
  seasonYear: number;
  managerId: number;
  leagueId: number;
  scope: CareerRecordScope;
  window: CareerRecordWindow;
  category: CareerRecordCategory;
}

const isPositiveInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

function getMaxWeek(
  seasonYear: number,
  window: CareerRecordWindow,
  category: CareerRecordCategory
): number {
  const effectiveWindow = category === "hardware" ? "full" : window;
  if (effectiveWindow === "regular") {
    return seasonYear <= 2025 ? 14 : 13;
  }
  return seasonYear <= 2025 ? 17 : 16;
}

export async function fetchCareerSeasonGames({
  seasonYear,
  managerId,
  leagueId,
  scope,
  window,
  category,
}: FetchCareerSeasonGamesParams): Promise<CareerSeasonGameRow[]> {
  if (
    !isPositiveInt(seasonYear) ||
    !isPositiveInt(managerId) ||
    !isPositiveInt(leagueId)
  ) {
    return [];
  }

  if (category === "playoffs") {
    const result = await db.execute(sql`
      SELECT
        m.week::int AS "week",
        m.matchup_type AS "matchupType",
        COALESCE(
          NULLIF(
            TRIM(
              CONCAT(
                INITCAP(TRIM(opp_m.first_name)),
                CASE
                  WHEN NULLIF(TRIM(opp_m.last_name), '') IS NOT NULL
                  THEN ' ' || UPPER(LEFT(TRIM(opp_m.last_name), 1))
                  ELSE ''
                END
              )
            ),
            ''
          ),
          opp_m.display_name
        ) AS "opponentManagerName",
        opp_t.team_name AS "opponentTeamName",
        CASE
          WHEN m.home_manager_id = ${managerId} THEN m.home_score
          ELSE m.away_score
        END::real AS "pointsFor",
        CASE
          WHEN m.home_manager_id = ${managerId} THEN m.away_score
          ELSE m.home_score
        END::real AS "pointsAgainst",
        CASE
          WHEN m.home_manager_id = ${managerId} THEN (m.home_score - m.away_score)
          ELSE (m.away_score - m.home_score)
        END::real AS "margin",
        CASE
          WHEN m.home_manager_id = ${managerId} THEN
            CASE
              WHEN m.home_score > m.away_score THEN 'W'
              WHEN m.home_score < m.away_score THEN 'L'
              ELSE 'T'
            END
          ELSE
            CASE
              WHEN m.away_score > m.home_score THEN 'W'
              WHEN m.away_score < m.home_score THEN 'L'
              ELSE 'T'
            END
        END AS "result"
      FROM vffl.matchups m
      LEFT JOIN vffl.managers opp_m
        ON opp_m.id = CASE
          WHEN m.home_manager_id = ${managerId} THEN m.away_manager_id
          ELSE m.home_manager_id
        END
      LEFT JOIN vffl.teams opp_t
        ON opp_t.season_year = m.season_year
        AND opp_t.league_id = m.league_id
        AND opp_t.manager_id = opp_m.id
      WHERE m.season_year = ${seasonYear}
        AND m.league_id = ${leagueId}
        AND (m.home_manager_id = ${managerId} OR m.away_manager_id = ${managerId})
        AND m.matchup_type IN ('Wild Card', 'Semifinals', 'Championship', 'Money Game')
        AND m.home_score IS NOT NULL
        AND m.away_score IS NOT NULL
      ORDER BY m.week ASC
    `);

    const rows = (result.rows ?? []) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      week: Number(r.week ?? 0),
      matchupType: (r.matchupType as string | null) ?? null,
      opponentManagerName: (r.opponentManagerName as string | null) ?? null,
      opponentTeamName: (r.opponentTeamName as string | null) ?? null,
      pointsFor: r.pointsFor !== null && r.pointsFor !== undefined ? Number(r.pointsFor) : null,
      pointsAgainst:
        r.pointsAgainst !== null && r.pointsAgainst !== undefined ? Number(r.pointsAgainst) : null,
      margin: r.margin !== null && r.margin !== undefined ? Number(r.margin) : null,
      result: (r.result as string | null) ?? null,
      weeklyMedian: null,
      vsMedianResult: null,
      weeklyRank: null,
      isHighScoreWeek: null,
      isTopHalf: null,
      weeklyAllPlayWins: null,
      weeklyAllPlayLosses: null,
      weeklyAllPlayTies: null,
      isBlowoutWin30: null,
      isBlowoutLoss30: null,
      gameLuck: null,
      deservedWinProb: null,
      luckCategory: null,
    }));
  }

  const dbScope = scopeToDb(scope);
  const maxWeek = getMaxWeek(seasonYear, window, category);

  const rows = await db
    .select()
    .from(vfflVwSeasonRecordBacking)
    .where(
      and(
        eq(vfflVwSeasonRecordBacking.seasonYear, seasonYear),
        eq(vfflVwSeasonRecordBacking.managerId, managerId),
        eq(vfflVwSeasonRecordBacking.scope, dbScope),
        eq(vfflVwSeasonRecordBacking.leagueId, leagueId),
        lte(vfflVwSeasonRecordBacking.week, maxWeek)
      )
    )
    .orderBy(asc(vfflVwSeasonRecordBacking.week));

  return rows.map((r) => ({
    week: r.week ?? 0,
    matchupType: null,
    opponentManagerName: r.opponentManagerName ?? null,
    opponentTeamName: r.opponentTeamName ?? null,
    pointsFor: r.pointsFor ?? null,
    pointsAgainst: r.pointsAgainst ?? null,
    margin: r.margin ?? null,
    result: r.result ?? null,
    weeklyMedian: r.weeklyMedian ?? null,
    vsMedianResult: r.vsMedianResult ?? null,
    weeklyRank: r.weeklyRank ?? null,
    isHighScoreWeek: r.isHighScoreWeek ?? null,
    isTopHalf: r.isTopHalf ?? null,
    weeklyAllPlayWins: r.weeklyAllPlayWins ?? null,
    weeklyAllPlayLosses: r.weeklyAllPlayLosses ?? null,
    weeklyAllPlayTies: r.weeklyAllPlayTies ?? null,
    isBlowoutWin30: r.isBlowoutWin30 ?? null,
    isBlowoutLoss30: r.isBlowoutLoss30 ?? null,
    gameLuck: r.gameLuck ?? null,
    deservedWinProb: r.deservedWinProb ?? null,
    luckCategory: r.luckCategory ?? null,
  }));
}
