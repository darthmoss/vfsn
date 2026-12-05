import { and, asc, eq, gt, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  vfflLeagues,
  vfflManagers,
  vfflMatchups,
  vfflTeams,
  vfflVwTeamAcquisitionBreakdown,
  vfflVwTeamPlayerSeason,
  vfflVwTeamPlayerWeekly,
  vfflVwTeamPositionAnalysis,
  vfflVwTeamSeasonAnalysis,
  vfflVwTeamWeeklyAnalysis,
} from "@/db/schema";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import KpiGrid from "@/components/vffl/team-analysis/KpiGrid";
import PlayerLeaderboardCard from "@/components/vffl/team-analysis/PlayerLeaderboardCard";
import TeamAnalysisHeader from "@/components/vffl/team-analysis/TeamAnalysisHeader";
import TeamAnalyticalSidebar from "@/components/vffl/team-analysis/TeamAnalyticalSidebar";
import WeeklyPerformanceChartCard from "@/components/vffl/team-analysis/WeeklyPerformanceChartCard";
import { CARD_CLASS, CARD_STYLE } from "@/components/vffl/team-analysis/theme";
import type {
  TeamAcquisitionBreakdownRow,
  TeamPlayerSeasonRow,
  TeamPositionAnalysisRow,
  TeamSeasonAnalysisRow,
  TeamSelectorOption,
  TeamWeeklyAnalysisRow,
} from "./mockData";
import { prunePlayerWeeklyRows, type PrunedPlayerWeeklyRow } from "./statConfig";

export const dynamic = "force-dynamic";

interface TeamAnalysisPageProps {
  searchParams: Promise<{
    year?: string;
    managerId?: string;
    leagueId?: string;
  }>;
}

interface LoadedTeamAnalysisPayload {
  seasonYear: number;
  yearOptions: number[];
  teams: TeamSelectorOption[];
  selectedTeam: TeamSelectorOption | null;
  seasonRow: TeamSeasonAnalysisRow | null;
  weeklyRows: TeamWeeklyAnalysisRow[];
  positionRows: TeamPositionAnalysisRow[];
  acquisitionRows: TeamAcquisitionBreakdownRow[];
  playerSeasonRows: TeamPlayerSeasonRow[];
  playerWeeklyRows: PrunedPlayerWeeklyRow[];
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) || n <= 0 ? null : n;
}

function formatManagerShortName(
  firstName: string | null,
  lastName: string | null,
  displayName: string | null
): string {
  const first = (firstName ?? "").trim();
  const lastInitial = (lastName ?? "").trim().slice(0, 1);
  const formatted = `${first} ${lastInitial}`.trim();
  return formatted || (displayName ?? "").trim() || "Manager";
}

function buildEmptySeasonRow(
  team: TeamSelectorOption,
  totalTeamsInSeason: number,
  divTeamsInLeague: number
): TeamSeasonAnalysisRow {
  return {
    seasonYear: team.seasonYear,
    leagueId: team.leagueId,
    leagueName: team.leagueName,
    managerId: team.managerId,
    managerName: team.managerName,
    teamName: team.teamName,
    teamAbbrev: null,
    logoUrl: null,
    teamCount: totalTeamsInSeason,
    divTeamCount: divTeamsInLeague,
    completedWeeks: 0,
    hasTransactions: false,
    h2hStanding: null,
    h2hWins: 0,
    h2hLosses: 0,
    h2hTies: 0,
    h2hRecord: "0-0",
    h2hWinPct: 0,
    divApStanding: null,
    divApWins: 0,
    divApLosses: 0,
    divApTies: 0,
    divApRecord: "0-0",
    divApWinPct: 0,
    ovrApStanding: null,
    ovrApWins: 0,
    ovrApLosses: 0,
    ovrApTies: 0,
    ovrApRecord: "0-0",
    ovrApWinPct: 0,
    totalActualFpts: 0,
    totalOptimalFpts: 0,
    optPct: 0,
    totalProjFpts: 0,
    perfPct: 0,
    stdPowerScore: 0,
    stdPowerRank: null,
    stdPerfVar: 0,
    dnaActualFpts: 0,
    dnaOptPct: 0,
    dnaConsistency: 0,
    dnaBoom: 0,
    dnaLuck: 0,
    rawWkStddev: null,
    rawTop3ApPct: null,
    rawBoomTop3Cnt: 0,
    rawMaxWkFpts: null,
    rawLuckWinPctDiff: null,
  };
}

/**
 * Live 2-Phase Parallel Drizzle Loader:
 * - Phase 1: Fast selector metadata (teams + managers, leagueId->name lookup, completed seasons).
 * - Phase 2: Concurrent 6-view Promise.all scoped strictly to (seasonYear, leagueId, managerId).
 */
async function loadTeamAnalysisData(
  requestedYear: number | null,
  requestedManagerId: number | null,
  requestedLeagueId: number | null
): Promise<LoadedTeamAnalysisPayload> {
  const [rawTeams, distinctLeagues, completedSeasonRows] = await Promise.all([
    db
      .select({
        seasonYear: vfflTeams.seasonYear,
        leagueId: vfflTeams.leagueId,
        managerId: vfflTeams.managerId,
        teamName: vfflTeams.teamName,
        firstName: vfflManagers.firstName,
        lastName: vfflManagers.lastName,
        displayName: vfflManagers.displayName,
      })
      .from(vfflTeams)
      .innerJoin(vfflManagers, eq(vfflTeams.managerId, vfflManagers.id)),
    db
      .selectDistinct({
        leagueId: vfflLeagues.leagueId,
        name: vfflLeagues.name,
      })
      .from(vfflLeagues),
    db
      .selectDistinct({ seasonYear: vfflMatchups.seasonYear })
      .from(vfflMatchups)
      .where(
        and(gt(vfflMatchups.week, 0), isNotNull(vfflMatchups.homeScore))
      ),
  ]);

  // Resolve leagueName in JS via Map<leagueId, name> (never joining vfflLeagues on seasonYear)
  const leagueNameById = new Map<number, string>();
  for (const l of distinctLeagues) {
    if (!leagueNameById.has(l.leagueId)) {
      leagueNameById.set(l.leagueId, l.name);
    }
  }

  const completedSeasons = new Set<number>(
    completedSeasonRows
      .map((r) => r.seasonYear)
      .filter((yr): yr is number => yr !== null && yr > 0)
  );

  const teamSeasons = new Set<number>(rawTeams.map((t) => t.seasonYear));
  const yearOptions = Array.from(
    new Set<number>([...teamSeasons, ...completedSeasons])
  ).sort((a, b) => b - a);

  const defaultSeason =
    yearOptions.find((yr) => completedSeasons.has(yr) && teamSeasons.has(yr)) ??
    yearOptions.find((yr) => teamSeasons.has(yr)) ??
    yearOptions[0] ??
    new Date().getFullYear();

  const seasonYear =
    requestedYear !== null && yearOptions.includes(requestedYear)
      ? requestedYear
      : defaultSeason;

  const seenTeamKeys = new Set<string>();
  const teams: TeamSelectorOption[] = [];
  for (const r of rawTeams) {
    if (r.seasonYear !== seasonYear || r.managerId === null) continue;
    const key = `${r.leagueId}-${r.managerId}`;
    if (seenTeamKeys.has(key)) continue;
    seenTeamKeys.add(key);

    teams.push({
      seasonYear: r.seasonYear,
      leagueId: r.leagueId,
      leagueName: leagueNameById.get(r.leagueId) ?? `League ${r.leagueId}`,
      managerId: r.managerId,
      managerName: formatManagerShortName(
        r.firstName,
        r.lastName,
        r.displayName
      ),
      teamName: r.teamName,
    });
  }

  teams.sort(
    (a, b) =>
      a.managerName.localeCompare(b.managerName) ||
      a.teamName.localeCompare(b.teamName)
  );

  const selectedTeam =
    (requestedManagerId !== null && requestedLeagueId !== null
      ? teams.find(
          (t) =>
            t.managerId === requestedManagerId &&
            t.leagueId === requestedLeagueId
        )
      : undefined) ??
    (requestedManagerId !== null
      ? teams.find((t) => t.managerId === requestedManagerId)
      : undefined) ??
    teams[0] ??
    null;

  if (!selectedTeam) {
    return {
      seasonYear,
      yearOptions,
      teams: [],
      selectedTeam: null,
      seasonRow: null,
      weeklyRows: [],
      positionRows: [],
      acquisitionRows: [],
      playerSeasonRows: [],
      playerWeeklyRows: [],
    };
  }

  const { leagueId, managerId } = selectedTeam;

  // Phase 2: Concurrently fetch all 6 Team Analysis views in one Promise.all
  const [
    seasonRows,
    weeklyRows,
    positionRows,
    acquisitionRows,
    playerSeasonRows,
    rawPlayerWeeklyRows,
  ] = await Promise.all([
    db
      .select()
      .from(vfflVwTeamSeasonAnalysis)
      .where(
        and(
          eq(vfflVwTeamSeasonAnalysis.seasonYear, seasonYear),
          eq(vfflVwTeamSeasonAnalysis.leagueId, leagueId),
          eq(vfflVwTeamSeasonAnalysis.managerId, managerId)
        )
      )
      .limit(1),
    db
      .select()
      .from(vfflVwTeamWeeklyAnalysis)
      .where(
        and(
          eq(vfflVwTeamWeeklyAnalysis.seasonYear, seasonYear),
          eq(vfflVwTeamWeeklyAnalysis.leagueId, leagueId),
          eq(vfflVwTeamWeeklyAnalysis.managerId, managerId)
        )
      )
      .orderBy(asc(vfflVwTeamWeeklyAnalysis.week)),
    db
      .select()
      .from(vfflVwTeamPositionAnalysis)
      .where(
        and(
          eq(vfflVwTeamPositionAnalysis.seasonYear, seasonYear),
          eq(vfflVwTeamPositionAnalysis.leagueId, leagueId),
          eq(vfflVwTeamPositionAnalysis.managerId, managerId)
        )
      )
      .orderBy(asc(vfflVwTeamPositionAnalysis.posOrder)),
    db
      .select()
      .from(vfflVwTeamAcquisitionBreakdown)
      .where(
        and(
          eq(vfflVwTeamAcquisitionBreakdown.seasonYear, seasonYear),
          eq(vfflVwTeamAcquisitionBreakdown.leagueId, leagueId),
          eq(vfflVwTeamAcquisitionBreakdown.managerId, managerId)
        )
      )
      .orderBy(asc(vfflVwTeamAcquisitionBreakdown.bucketOrder)),
    db
      .select()
      .from(vfflVwTeamPlayerSeason)
      .where(
        and(
          eq(vfflVwTeamPlayerSeason.seasonYear, seasonYear),
          eq(vfflVwTeamPlayerSeason.leagueId, leagueId),
          eq(vfflVwTeamPlayerSeason.managerId, managerId)
        )
      )
      .orderBy(
        asc(vfflVwTeamPlayerSeason.posOrder),
        asc(vfflVwTeamPlayerSeason.posTeamRank)
      ),
    db
      .select()
      .from(vfflVwTeamPlayerWeekly)
      .where(
        and(
          eq(vfflVwTeamPlayerWeekly.seasonYear, seasonYear),
          eq(vfflVwTeamPlayerWeekly.leagueId, leagueId),
          eq(vfflVwTeamPlayerWeekly.managerId, managerId)
        )
      )
      .orderBy(
        asc(vfflVwTeamPlayerWeekly.playerId),
        asc(vfflVwTeamPlayerWeekly.week)
      ),
  ]);

  const divTeamsInLeague = teams.filter((t) => t.leagueId === leagueId).length || 10;
  const seasonRow =
    seasonRows[0] ??
    buildEmptySeasonRow(selectedTeam, teams.length || 20, divTeamsInLeague);

  return {
    seasonYear,
    yearOptions,
    teams,
    selectedTeam,
    seasonRow,
    weeklyRows,
    positionRows,
    acquisitionRows,
    playerSeasonRows,
    playerWeeklyRows: prunePlayerWeeklyRows(rawPlayerWeeklyRows),
  };
}

export default async function TeamAnalysisPage({
  searchParams,
}: TeamAnalysisPageProps) {
  const resolved = await searchParams;
  const requestedYear = parsePositiveInt(resolved.year);
  const requestedManagerId = parsePositiveInt(resolved.managerId);
  const requestedLeagueId = parsePositiveInt(resolved.leagueId);

  const data = await loadTeamAnalysisData(
    requestedYear,
    requestedManagerId,
    requestedLeagueId
  );

  const shellClass =
    "w-full max-w-[1800px] mx-auto px-6 lg:px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]";

  if (!data.selectedTeam || !data.seasonRow) {
    return (
      <div className={shellClass}>
        <TeamAnalysisHeader
          seasonYear={data.seasonYear}
          yearOptions={data.yearOptions}
          teams={data.teams}
          selectedManagerId={requestedManagerId ?? 0}
          selectedLeagueId={requestedLeagueId ?? 0}
        />
        <div className={CARD_CLASS} style={CARD_STYLE}>
          <p className="text-sm font-semibold opacity-75 m-0">
            No team analysis data available for the {data.seasonYear} season.
          </p>
        </div>
      </div>
    );
  }

  const entityKey = `${data.seasonYear}-${data.selectedTeam.leagueId}-${data.selectedTeam.managerId}`;
  const completedWeeks = data.weeklyRows
    .map((w) => w.week)
    .filter((w): w is number => w !== null && w > 0)
    .sort((a, b) => a - b);

  return (
    <div className={shellClass}>
      {/* A. Header Bar: Left Year Dropdown (?year=) | Right Two-Column Team Dropdown (?managerId=) */}
      <TeamAnalysisHeader
        seasonYear={data.seasonYear}
        yearOptions={data.yearOptions}
        teams={data.teams}
        selectedManagerId={data.selectedTeam.managerId}
        selectedLeagueId={data.selectedTeam.leagueId}
      />

      <BroadcastLoader>
        {/* B. Top 3x2 Grid of 6 KPI Cards */}
        <KpiGrid
          season={data.seasonRow}
          weekly={data.weeklyRows}
          entityKey={entityKey}
        />

        {/* C. Full-Width Weekly Column Charts */}
        <WeeklyPerformanceChartCard
          key={`wk-cols-${entityKey}`}
          teamName={data.selectedTeam.teamName}
          weekly={data.weeklyRows}
        />

        {/* D. Bottom Split: Left 67% Player Leaderboard & Highlights | Right 33% 4 Stacked Analytical Charts */}
        <div className="w-full flex flex-col lg:flex-row gap-8 items-start">
          <div className="w-full lg:flex-[2] min-w-0">
            <PlayerLeaderboardCard
              key={`leaderboard-${entityKey}`}
              playerSeasonRows={data.playerSeasonRows}
              playerWeeklyRows={data.playerWeeklyRows}
              completedWeeks={completedWeeks}
            />
          </div>

          <div className="w-full lg:flex-[1] min-w-0">
            <TeamAnalyticalSidebar
              key={`sidebar-${entityKey}`}
              season={data.seasonRow}
              positions={data.positionRows}
              acquisitions={data.acquisitionRows}
            />
          </div>
        </div>
      </BroadcastLoader>
    </div>
  );
}
