/**
 * Server-side database queries for the VFFL NFL Red Zone page
 * (`/vffl/nfl-red-zone`).
 *
 * Contract: src/types/nfl-red-zone.ts
 * Backing tables & SQL views:
 *   - nfl.games (`nflGames`)
 *   - nfl.teams (`nflTeams`)
 *   - nfl.vw_fantasy_games (`nflVwFantasyGames`)
 *   - nfl.vw_standings (`nflVwStandings`)
 *   - nfl.vw_fantasy_standings (`nflVwFantasyStandings`)
 *   - vffl.vw_player_stats (`vfflVwPlayerStats`)
 */

import { and, asc, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  nflGames,
  nflTeams,
  nflVwFantasyGames,
  nflVwFantasyStandings,
  nflVwStandings,
  vfflVwPlayerStats,
} from "@/db/schema";
import {
  NFL_CONFERENCES,
  NFL_DIVISIONS,
  NFL_FANTASY_POSITIONS,
  type NflConference,
  type NflDivision,
  type NflFantasyPosition,
  type NflRedZoneConferenceStandings,
  type NflRedZoneMatchup,
  type NflRedZonePageData,
  type NflRedZonePlayerEntry,
  type NflRedZonePlayersByPosition,
  type NflRedZonePositionalBattle,
  type NflRedZonePositionalTotals,
  type NflRedZoneSeasonsAndWeeks,
  type NflRedZoneStandingRow,
  type NflRedZoneStandingsData,
  type NflRedZoneTeamMeta,
  type NflTeamSchemaRow,
  type PositionalBattleWinner,
} from "@/types/nfl-red-zone";

const REGULAR_SEASON_TYPE = 2;
const FINAL_STATUS = "STATUS_FINAL";

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isConference(value: string | null | undefined): value is NflConference {
  return value === "AFC" || value === "NFC";
}

function isDivision(value: string | null | undefined): value is NflDivision {
  return (
    value === "North" ||
    value === "South" ||
    value === "East" ||
    value === "West"
  );
}

function isFantasyPosition(
  value: string | null | undefined
): value is NflFantasyPosition {
  return (NFL_FANTASY_POSITIONS as readonly string[]).includes(value ?? "");
}

function createEmptyPlayersByPosition(): NflRedZonePlayersByPosition {
  return {
    QB: [],
    RB: [],
    WR: [],
    TE: [],
    "D/ST": [],
    K: [],
  };
}

function createEmptyPositionalTotals(): NflRedZonePositionalTotals {
  return {
    QB: 0,
    RB: 0,
    WR: 0,
    TE: 0,
    "D/ST": 0,
    K: 0,
  };
}

function mapTeamMeta(team: NflTeamSchemaRow): NflRedZoneTeamMeta {
  return {
    teamId: team.id,
    abbreviation: team.abbreviation,
    displayName: team.displayName,
    shortDisplayName: team.shortDisplayName ?? team.name,
    name: team.name,
    location: team.location,
    conference: isConference(team.conference) ? team.conference : "AFC",
    division: isDivision(team.division) ? team.division : "North",
    logo: team.logoUrl,
    logoDark: team.logoDarkUrl,
    color: team.color,
    alternateColor: team.alternateColor,
  };
}

function buildPlayersByPosition(
  entries: NflRedZonePlayerEntry[]
): NflRedZonePlayersByPosition {
  const grouped = createEmptyPlayersByPosition();
  for (const entry of entries) {
    grouped[entry.position].push(entry);
  }
  return grouped;
}

function sumPositionalTotals(
  grouped: NflRedZonePlayersByPosition
): NflRedZonePositionalTotals {
  const totals = createEmptyPositionalTotals();
  for (const pos of NFL_FANTASY_POSITIONS) {
    totals[pos] = round2(
      grouped[pos].reduce((acc, p) => acc + p.actualFpts, 0)
    );
  }
  return totals;
}

function buildPositionalBattles(
  awayByPosition: NflRedZonePositionalTotals,
  homeByPosition: NflRedZonePositionalTotals
): NflRedZonePositionalBattle[] {
  return NFL_FANTASY_POSITIONS.map((position) => {
    const awayFpts = round2(awayByPosition[position]);
    const homeFpts = round2(homeByPosition[position]);
    const diff = round2(awayFpts - homeFpts);
    let winner: PositionalBattleWinner = "tie";
    if (awayFpts > homeFpts) winner = "away";
    else if (homeFpts > awayFpts) winner = "home";

    return {
      position,
      awayFpts,
      homeFpts,
      diff,
      winner,
    };
  });
}

function groupStandingsByConferenceAndDivision(
  rows: NflRedZoneStandingRow[]
): NflRedZoneConferenceStandings[] {
  const byConfDiv = new Map<string, NflRedZoneStandingRow[]>();
  for (const row of rows) {
    const key = `${row.conference}::${row.division}`;
    const list = byConfDiv.get(key) ?? [];
    list.push(row);
    byConfDiv.set(key, list);
  }

  return NFL_CONFERENCES.map((conference) => ({
    conference,
    divisions: NFL_DIVISIONS.map((division) => {
      const teams = [...(byConfDiv.get(`${conference}::${division}`) ?? [])].sort(
        (a, b) => {
          if (a.divisionRank !== b.divisionRank) {
            return a.divisionRank - b.divisionRank;
          }
          if (a.conferenceRank !== b.conferenceRank) {
            return a.conferenceRank - b.conferenceRank;
          }
          if (b.winPct !== a.winPct) return b.winPct - a.winPct;
          if (b.pointsDiff !== a.pointsDiff) return b.pointsDiff - a.pointsDiff;
          return b.pointsFor - a.pointsFor;
        }
      );

      return {
        conference,
        division,
        teams,
      };
    }),
  }));
}

// ---------------------------------------------------------------------------
// 1. Seasons & Weeks Query
// ---------------------------------------------------------------------------

export async function getNflRedZoneSeasonsAndWeeks(
  requestedSeason?: number | null
): Promise<NflRedZoneSeasonsAndWeeks> {
  const rows = await db
    .selectDistinct({
      seasonYear: nflGames.seasonYear,
      week: nflGames.week,
      status: nflGames.status,
    })
    .from(nflGames)
    .where(eq(nflGames.seasonType, REGULAR_SEASON_TYPE))
    .orderBy(desc(nflGames.seasonYear), asc(nflGames.week));

  const weeksSetBySeason = new Map<number, Set<number>>();
  let latestFinalSeason: number | null = null;
  let latestFinalWeek: number | null = null;
  let latestAnySeason: number | null = null;
  let latestAnyWeek: number | null = null;

  for (const row of rows) {
    const set = weeksSetBySeason.get(row.seasonYear) ?? new Set<number>();
    set.add(row.week);
    weeksSetBySeason.set(row.seasonYear, set);

    if (
      latestAnySeason === null ||
      row.seasonYear > latestAnySeason ||
      (row.seasonYear === latestAnySeason &&
        (latestAnyWeek === null || row.week > latestAnyWeek))
    ) {
      latestAnySeason = row.seasonYear;
      latestAnyWeek = row.week;
    }

    if (
      row.status === FINAL_STATUS &&
      (latestFinalSeason === null ||
        row.seasonYear > latestFinalSeason ||
        (row.seasonYear === latestFinalSeason &&
          (latestFinalWeek === null || row.week > latestFinalWeek)))
    ) {
      latestFinalSeason = row.seasonYear;
      latestFinalWeek = row.week;
    }
  }

  const seasons = Array.from(weeksSetBySeason.keys()).sort((a, b) => b - a);
  const weeksBySeason: Record<number, number[]> = {};
  for (const season of seasons) {
    weeksBySeason[season] = Array.from(
      weeksSetBySeason.get(season) ?? []
    ).sort((a, b) => a - b);
  }

  const latestSeason = latestFinalSeason ?? latestAnySeason ?? seasons[0] ?? 0;
  const latestWeek =
    latestFinalWeek ??
    latestAnyWeek ??
    weeksBySeason[latestSeason]?.[weeksBySeason[latestSeason].length - 1] ??
    1;

  const selectedSeason =
    requestedSeason && seasons.includes(requestedSeason)
      ? requestedSeason
      : latestSeason;

  return {
    seasons,
    weeksBySeason,
    weeks: weeksBySeason[selectedSeason] ?? [],
    latestSeason,
    latestWeek,
    selectedSeason,
  };
}

// ---------------------------------------------------------------------------
// 2. Weekly Matchups Query (with Fantasy Scoring & Modal Player Breakdown)
// ---------------------------------------------------------------------------

export async function getNflRedZoneMatchups(
  season: number,
  week: number
): Promise<NflRedZoneMatchup[]> {
  const homeTeam = alias(nflTeams, "home_team");
  const awayTeam = alias(nflTeams, "away_team");

  const [gameRows, fantasyGameRows, playerStatRows] = await Promise.all([
    db
      .select({
        game: nflGames,
        homeTeam,
        awayTeam,
      })
      .from(nflGames)
      .innerJoin(homeTeam, eq(nflGames.homeTeamId, homeTeam.id))
      .innerJoin(awayTeam, eq(nflGames.awayTeamId, awayTeam.id))
      .where(
        and(
          eq(nflGames.seasonYear, season),
          eq(nflGames.seasonType, REGULAR_SEASON_TYPE),
          eq(nflGames.week, week)
        )
      )
      .orderBy(asc(nflGames.kickoffAt), asc(nflGames.id)),

    db
      .select()
      .from(nflVwFantasyGames)
      .where(
        and(
          eq(nflVwFantasyGames.seasonYear, season),
          eq(nflVwFantasyGames.week, week)
        )
      ),

    db
      .select({
        playerId: vfflVwPlayerStats.playerId,
        playerName: vfflVwPlayerStats.playerName,
        position: vfflVwPlayerStats.position,
        opponentId: vfflVwPlayerStats.opponentId,
        actualFpts: vfflVwPlayerStats.actualFpts,
      })
      .from(vfflVwPlayerStats)
      .where(
        and(
          eq(vfflVwPlayerStats.seasonYear, season),
          eq(vfflVwPlayerStats.week, week),
          isNotNull(vfflVwPlayerStats.opponentId)
        )
      )
      .orderBy(
        desc(vfflVwPlayerStats.actualFpts),
        asc(vfflVwPlayerStats.playerName)
      ),
  ]);

  const fantasyGameById = new Map(
    fantasyGameRows
      .filter((fg) => fg.gameId !== null)
      .map((fg) => [fg.gameId!, fg])
  );

  // In vffl.player_stats, opponentId is the opposing NFL team in that week's game:
  // players with opponentId === homeTeamId played for the away team, and vice versa.
  const playersByOpponentId = new Map<number, NflRedZonePlayerEntry[]>();
  for (const row of playerStatRows) {
    if (
      row.opponentId === null ||
      row.playerId === null ||
      !isFantasyPosition(row.position)
    ) {
      continue;
    }

    const list = playersByOpponentId.get(row.opponentId) ?? [];
    list.push({
      playerId: row.playerId,
      playerName: row.playerName ?? `Player #${row.playerId}`,
      position: row.position,
      actualFpts: round2(Number(row.actualFpts ?? 0)),
    });
    playersByOpponentId.set(row.opponentId, list);
  }

  return gameRows.map(({ game, homeTeam: ht, awayTeam: at }) => {
    const fg = fantasyGameById.get(game.id);
    const awayEntries = playersByOpponentId.get(game.homeTeamId) ?? [];
    const homeEntries = playersByOpponentId.get(game.awayTeamId) ?? [];

    const awayPlayersByPosition = buildPlayersByPosition(awayEntries);
    const homePlayersByPosition = buildPlayersByPosition(homeEntries);

    const awayByPosition: NflRedZonePositionalTotals = fg
      ? {
          QB: round2(Number(fg.awayQbFpts ?? 0)),
          RB: round2(Number(fg.awayRbFpts ?? 0)),
          WR: round2(Number(fg.awayWrFpts ?? 0)),
          TE: round2(Number(fg.awayTeFpts ?? 0)),
          "D/ST": round2(Number(fg.awayDstFpts ?? 0)),
          K: round2(Number(fg.awayKFpts ?? 0)),
        }
      : sumPositionalTotals(awayPlayersByPosition);

    const homeByPosition: NflRedZonePositionalTotals = fg
      ? {
          QB: round2(Number(fg.homeQbFpts ?? 0)),
          RB: round2(Number(fg.homeRbFpts ?? 0)),
          WR: round2(Number(fg.homeWrFpts ?? 0)),
          TE: round2(Number(fg.homeTeFpts ?? 0)),
          "D/ST": round2(Number(fg.homeDstFpts ?? 0)),
          K: round2(Number(fg.homeKFpts ?? 0)),
        }
      : sumPositionalTotals(homePlayersByPosition);

    const awayTotal = fg
      ? round2(Number(fg.awayFpts ?? 0))
      : round2(
          Object.values(awayByPosition).reduce((acc, val) => acc + val, 0)
        );

    const homeTotal = fg
      ? round2(Number(fg.homeFpts ?? 0))
      : round2(
          Object.values(homeByPosition).reduce((acc, val) => acc + val, 0)
        );

    const realMargin =
      game.homeScore !== null && game.awayScore !== null
        ? game.homeScore - game.awayScore
        : null;

    const realWinnerId =
      game.homeScore !== null && game.awayScore !== null
        ? game.homeScore > game.awayScore
          ? game.homeTeamId
          : game.awayScore > game.homeScore
            ? game.awayTeamId
            : null
        : null;

    const fptsMargin = fg
      ? round2(Number(fg.fptsMargin ?? 0))
      : round2(homeTotal - awayTotal);

    const fptsWinnerId = fg
      ? fg.fptsWinnerId ?? null
      : homeTotal > awayTotal
        ? game.homeTeamId
        : awayTotal > homeTotal
          ? game.awayTeamId
          : null;

    const isOutcomeFlipped = fg
      ? Boolean(fg.isOutcomeFlipped)
      : realWinnerId !== fptsWinnerId;

    return {
      gameId: game.id,
      seasonYear: game.seasonYear,
      seasonType: game.seasonType,
      week: game.week,
      roundName: game.roundName,
      kickoffTime: game.kickoffAt ? game.kickoffAt.toISOString() : null,
      status: game.status,
      statusDetail: game.statusDetail,
      venueName: game.venueName,
      venueCity: game.venueCity,
      venueState: game.venueState,
      isIndoor: game.isIndoor,
      isNeutralSite: game.isNeutralSite,
      broadcastNetwork: game.broadcast,
      awayTeam: mapTeamMeta(at),
      homeTeam: mapTeamMeta(ht),
      awayScore: {
        q1: game.awayQ1,
        q2: game.awayQ2,
        q3: game.awayQ3,
        q4: game.awayQ4,
        ot: game.awayOt,
        final: game.awayScore,
      },
      homeScore: {
        q1: game.homeQ1,
        q2: game.homeQ2,
        q3: game.homeQ3,
        q4: game.homeQ4,
        ot: game.homeOt,
        final: game.homeScore,
      },
      realWinnerId,
      realMargin,
      fantasy: {
        awayTotal,
        homeTotal,
        awayByPosition,
        homeByPosition,
        fptsMargin,
        fptsWinnerId,
        isOutcomeFlipped,
        awayPlayerCount: fg?.awayPlayerCount ?? awayEntries.length,
        homePlayerCount: fg?.homePlayerCount ?? homeEntries.length,
      },
      modalPayload: {
        awayPlayersByPosition,
        homePlayersByPosition,
        positionalBattles: buildPositionalBattles(
          awayByPosition,
          homeByPosition
        ),
      },
    };
  });
}

// ---------------------------------------------------------------------------
// 3. Standings Query (Real-World & Fantasy)
// ---------------------------------------------------------------------------

async function resolveEffectiveStandingsWeek(
  season: number,
  requestedWeek: number
): Promise<number> {
  const [row] = await db
    .select({
      maxWeek: sql<number | null>`MAX(${nflVwStandings.week})`,
    })
    .from(nflVwStandings)
    .where(
      and(
        eq(nflVwStandings.seasonYear, season),
        lte(nflVwStandings.week, requestedWeek)
      )
    );

  return row?.maxWeek ?? requestedWeek;
}

export async function getNflRedZoneStandings(
  season: number,
  week: number
): Promise<NflRedZoneStandingsData> {
  const effectiveWeek = await resolveEffectiveStandingsWeek(season, week);

  const [realRows, fantasyRows, teamRows] = await Promise.all([
    db
      .select()
      .from(nflVwStandings)
      .where(
        and(
          eq(nflVwStandings.seasonYear, season),
          eq(nflVwStandings.week, effectiveWeek)
        )
      ),

    db
      .select()
      .from(nflVwFantasyStandings)
      .where(
        and(
          eq(nflVwFantasyStandings.seasonYear, season),
          eq(nflVwFantasyStandings.week, effectiveWeek)
        )
      ),

    db
      .select({
        id: nflTeams.id,
        shortDisplayName: nflTeams.shortDisplayName,
        name: nflTeams.name,
        location: nflTeams.location,
        logoUrl: nflTeams.logoUrl,
      })
      .from(nflTeams),
  ]);

  const teamById = new Map(teamRows.map((t) => [t.id, t]));

  const normalizedReal: NflRedZoneStandingRow[] = realRows
    .filter((s) => s.teamId !== null)
    .map((s) => {
      const team = teamById.get(s.teamId!);
      return {
        teamId: s.teamId!,
        abbreviation: s.abbreviation ?? "",
        displayName: s.displayName ?? "",
        shortDisplayName:
          team?.shortDisplayName ?? team?.name ?? s.displayName ?? "",
        location: team?.location ?? "",
        logo: team?.logoUrl ?? null,
        conference: isConference(s.conference) ? s.conference : "AFC",
        division: isDivision(s.division) ? s.division : "North",
        gamesPlayed: s.gamesPlayed ?? 0,
        divisionRank: s.divisionRank ?? 0,
        conferenceRank: s.conferenceRank ?? 0,
        leagueRank: s.leagueRank ?? 0,
        standingDiff: s.standingDiff ?? null,
        wins: s.wins ?? 0,
        losses: s.losses ?? 0,
        ties: s.ties ?? 0,
        winPct: Number(s.winPct ?? 0),
        pointsFor: Number(s.pointsFor ?? 0),
        pointsAgainst: Number(s.pointsAgainst ?? 0),
        pointsDiff: Number(s.pointDiff ?? 0),
        avgPointsDiff: Number(s.avgPointDiff ?? 0),
      };
    });

  const normalizedFantasy: NflRedZoneStandingRow[] = fantasyRows
    .filter((s) => s.teamId !== null)
    .map((s) => {
      const team = teamById.get(s.teamId!);
      return {
        teamId: s.teamId!,
        abbreviation: s.abbreviation ?? "",
        displayName: s.displayName ?? "",
        shortDisplayName:
          team?.shortDisplayName ?? team?.name ?? s.displayName ?? "",
        location: team?.location ?? "",
        logo: team?.logoUrl ?? null,
        conference: isConference(s.conference) ? s.conference : "AFC",
        division: isDivision(s.division) ? s.division : "North",
        gamesPlayed: s.gamesPlayed ?? 0,
        divisionRank: s.divisionRank ?? 0,
        conferenceRank: s.conferenceRank ?? 0,
        leagueRank: s.leagueRank ?? 0,
        standingDiff: s.standingDiff ?? null,
        wins: s.wins ?? 0,
        losses: s.losses ?? 0,
        ties: s.ties ?? 0,
        winPct: Number(s.winPct ?? 0),
        pointsFor: round2(Number(s.pointsFor ?? 0)),
        pointsAgainst: round2(Number(s.pointsAgainst ?? 0)),
        pointsDiff: round2(Number(s.pointDiff ?? 0)),
        avgPointsDiff: round2(Number(s.avgPointDiff ?? 0)),
        realWins: s.realWins ?? null,
        realLosses: s.realLosses ?? null,
        realTies: s.realTies ?? null,
        realLeagueRank: s.realLeagueRank ?? null,
        rankDiffVsReal: s.rankDiffVsReal ?? null,
      };
    });

  return {
    seasonYear: season,
    requestedWeek: week,
    effectiveWeek,
    real: groupStandingsByConferenceAndDivision(normalizedReal),
    fantasy: groupStandingsByConferenceAndDivision(normalizedFantasy),
  };
}

// ---------------------------------------------------------------------------
// 4. Combined Page Data Loader
// ---------------------------------------------------------------------------

export async function getNflRedZonePageData(params?: {
  season?: number | null;
  week?: number | null;
}): Promise<NflRedZonePageData> {
  const seasonsAndWeeks = await getNflRedZoneSeasonsAndWeeks(params?.season);
  const selectedSeason = seasonsAndWeeks.selectedSeason;
  const availableWeeks = seasonsAndWeeks.weeks;

  const selectedWeek =
    params?.week && availableWeeks.includes(params.week)
      ? params.week
      : selectedSeason === seasonsAndWeeks.latestSeason
        ? seasonsAndWeeks.latestWeek
        : availableWeeks[availableWeeks.length - 1] ?? seasonsAndWeeks.latestWeek;

  const [matchups, standings] = await Promise.all([
    getNflRedZoneMatchups(selectedSeason, selectedWeek),
    getNflRedZoneStandings(selectedSeason, selectedWeek),
  ]);

  return {
    seasonsAndWeeks,
    selectedSeason,
    selectedWeek,
    matchups,
    standings,
  };
}
