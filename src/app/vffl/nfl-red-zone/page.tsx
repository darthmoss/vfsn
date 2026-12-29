import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import NflRedZoneHeader from "@/components/vffl/nfl-red-zone/NflRedZoneHeader";
import BoxScoresSection from "@/components/vffl/nfl-red-zone/BoxScoresSection";
import StandingsSection from "@/components/vffl/nfl-red-zone/StandingsSection";
import { getNflRedZonePageData } from "@/db/queries/nfl-red-zone";
import {
  NFL_FANTASY_POSITIONS,
  parseNflRedZoneFilters,
  type NflRedZoneMatchup,
  type NflRedZonePlayersByPosition,
  type NflRedZoneStandingRow,
  type NflRedZoneConferenceStandings,
  type NflRedZoneTeamMeta,
} from "@/types/nfl-red-zone";
import type {
  NflFantasyPlayerContribution,
  NflMatchupCardData,
  NflStandingsRowData,
  NflTeamMeta,
} from "./mockData";

export const dynamic = "force-dynamic";

interface NflRedZonePageProps {
  searchParams: Promise<{
    season?: string | string[];
    week?: string | string[];
  }>;
}

function formatKickoffDisplay(iso: string | null): string {
  if (!iso) return "TBD";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }).format(d);
}

function formatTeamRecord(row: NflStandingsRowData): string {
  return row.ties > 0
    ? `${row.wins}-${row.losses}-${row.ties}`
    : `${row.wins}-${row.losses}`;
}

function mapTeamMeta(
  team: NflRedZoneTeamMeta,
  realRecordMap: Map<number, string>,
  fantasyRecordMap: Map<number, string>
): NflTeamMeta {
  return {
    teamId: team.teamId,
    abbrev: team.abbreviation,
    location: team.location ?? "",
    shortDisplayName: team.shortDisplayName,
    displayName: team.displayName,
    logoUrl: team.logo ?? null,
    conference: team.conference,
    division: team.division,
    realRecord: realRecordMap.get(team.teamId) ?? null,
    fantasyRecord: fantasyRecordMap.get(team.teamId) ?? null,
  };
}

function flattenPlayersByPosition(
  byPosition: NflRedZonePlayersByPosition
): NflFantasyPlayerContribution[] {
  const result: NflFantasyPlayerContribution[] = [];
  for (const pos of NFL_FANTASY_POSITIONS) {
    for (const p of byPosition[pos] ?? []) {
      result.push({
        playerId: String(p.playerId),
        playerName: p.playerName,
        position: pos,
        fantasyPoints: p.actualFpts,
      });
    }
  }
  return result;
}

function mapMatchupToCard(
  m: NflRedZoneMatchup,
  realRecordMap: Map<number, string>,
  fantasyRecordMap: Map<number, string>
): NflMatchupCardData {
  return {
    gameId: String(m.gameId),
    seasonYear: m.seasonYear,
    week: m.week,
    kickoffIso: m.kickoffTime ?? "",
    kickoffDisplay: formatKickoffDisplay(m.kickoffTime),
    venue: m.venueName ?? "TBD",
    network: m.broadcastNetwork ?? "NFL",
    statusLabel: m.statusDetail ?? "Final",
    awayTeam: mapTeamMeta(m.awayTeam, realRecordMap, fantasyRecordMap),
    homeTeam: mapTeamMeta(m.homeTeam, realRecordMap, fantasyRecordMap),
    awayReal: {
      q1: m.awayScore.q1 ?? 0,
      q2: m.awayScore.q2 ?? 0,
      q3: m.awayScore.q3 ?? 0,
      q4: m.awayScore.q4 ?? 0,
      ot: m.awayScore.ot ?? null,
      final: m.awayScore.final ?? 0,
    },
    homeReal: {
      q1: m.homeScore.q1 ?? 0,
      q2: m.homeScore.q2 ?? 0,
      q3: m.homeScore.q3 ?? 0,
      q4: m.homeScore.q4 ?? 0,
      ot: m.homeScore.ot ?? null,
      final: m.homeScore.final ?? 0,
    },
    awayFantasy: {
      QB: m.fantasy.awayByPosition.QB,
      RB: m.fantasy.awayByPosition.RB,
      WR: m.fantasy.awayByPosition.WR,
      TE: m.fantasy.awayByPosition.TE,
      "D/ST": m.fantasy.awayByPosition["D/ST"],
      K: m.fantasy.awayByPosition.K,
      total: m.fantasy.awayTotal,
    },
    homeFantasy: {
      QB: m.fantasy.homeByPosition.QB,
      RB: m.fantasy.homeByPosition.RB,
      WR: m.fantasy.homeByPosition.WR,
      TE: m.fantasy.homeByPosition.TE,
      "D/ST": m.fantasy.homeByPosition["D/ST"],
      K: m.fantasy.homeByPosition.K,
      total: m.fantasy.homeTotal,
    },
    awayPlayers: flattenPlayersByPosition(m.modalPayload.awayPlayersByPosition),
    homePlayers: flattenPlayersByPosition(m.modalPayload.homePlayersByPosition),
  };
}

function mapStandingRow(row: NflRedZoneStandingRow): NflStandingsRowData {
  return {
    teamId: row.teamId,
    abbrev: row.abbreviation,
    displayName: row.displayName,
    logoUrl: row.logo ?? null,
    conference: row.conference,
    division: row.division,
    divRank: row.divisionRank,
    rankDiff: row.standingDiff ?? 0,
    wins: row.wins,
    losses: row.losses,
    ties: row.ties,
    winPct: row.winPct,
    pointsFor: row.pointsFor,
    pointsAgainst: row.pointsAgainst,
    pointsDiff: row.pointsDiff,
    avgPoints: row.avgPointsDiff,
    confRank: row.conferenceRank,
  };
}

function flattenConferenceStandings(
  conferences: NflRedZoneConferenceStandings[]
): NflStandingsRowData[] {
  const rows: NflStandingsRowData[] = [];
  for (const conf of conferences) {
    for (const div of conf.divisions) {
      for (const team of div.teams) {
        rows.push(mapStandingRow(team));
      }
    }
  }
  return rows;
}

export default async function NflRedZonePage({
  searchParams,
}: NflRedZonePageProps) {
  const resolvedParams = await searchParams;
  const filters = parseNflRedZoneFilters(resolvedParams);

  const pageData = await getNflRedZonePageData({
    season: filters.season,
    week: filters.week,
  });

  const realStandings = flattenConferenceStandings(pageData.standings.real);
  const fantasyStandings = flattenConferenceStandings(
    pageData.standings.fantasy
  );

  const realRecordMap = new Map(
    realStandings.map((r) => [r.teamId, formatTeamRecord(r)])
  );
  const fantasyRecordMap = new Map(
    fantasyStandings.map((r) => [r.teamId, formatTeamRecord(r)])
  );

  const matchups = pageData.matchups.map((m) =>
    mapMatchupToCard(m, realRecordMap, fantasyRecordMap)
  );

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-10 text-[var(--vfsn-text)]">
      {/* 1. Single .config-card Header: Season Dropdown + Week Toggle Buttons */}
      <NflRedZoneHeader
        seasonYear={pageData.selectedSeason}
        week={pageData.selectedWeek}
        seasonOptions={pageData.seasonsAndWeeks.seasons}
        weekOptions={pageData.seasonsAndWeeks.weeks}
      />

      {/* 2 & 3. BroadcastLoader wraps URL-driven sections */}
      <BroadcastLoader>
        <BoxScoresSection
          matchups={matchups}
          seasonYear={pageData.selectedSeason}
          week={pageData.selectedWeek}
        />

        <StandingsSection
          realStandings={realStandings}
          fantasyStandings={fantasyStandings}
          seasonYear={pageData.selectedSeason}
          week={pageData.selectedWeek}
        />
      </BroadcastLoader>
    </div>
  );
}
