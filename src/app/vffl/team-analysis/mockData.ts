import type { InferSelectModel } from "@/app/vffl/current-week/mockData";
import type {
  vfflVwTeamAcquisitionBreakdown,
  vfflVwTeamPlayerSeason,
  vfflVwTeamPlayerWeekly,
  vfflVwTeamPositionAnalysis,
  vfflVwTeamSeasonAnalysis,
  vfflVwTeamWeeklyAnalysis,
} from "@/db/schema";

// -----------------------------------------------------------------------------
// Locked Drizzle View Row Contracts
// -----------------------------------------------------------------------------

export interface TeamSelectorOption {
  seasonYear: number;
  leagueId: number;
  leagueName: string;
  managerId: number;
  managerName: string;
  teamName: string;
}

export type TeamSeasonAnalysisRow = InferSelectModel<
  typeof vfflVwTeamSeasonAnalysis
>;
export type TeamWeeklyAnalysisRow = InferSelectModel<
  typeof vfflVwTeamWeeklyAnalysis
>;
export type TeamPositionAnalysisRow = InferSelectModel<
  typeof vfflVwTeamPositionAnalysis
>;
export type TeamAcquisitionBreakdownRow = InferSelectModel<
  typeof vfflVwTeamAcquisitionBreakdown
>;
export type TeamPlayerSeasonRow = InferSelectModel<
  typeof vfflVwTeamPlayerSeason
>;
export type TeamPlayerWeeklyRow = InferSelectModel<
  typeof vfflVwTeamPlayerWeekly
>;

// -----------------------------------------------------------------------------
// Fallback Mock Fixtures (Used for Steps 1–2 before Step 4 Drizzle Swap)
// -----------------------------------------------------------------------------

export const MOCK_YEAR_OPTIONS: number[] = [2025, 2024];

export const MOCK_TEAM_OPTIONS: TeamSelectorOption[] = [
  {
    seasonYear: 2025,
    leagueId: 101,
    leagueName: "VFFL - Red Division",
    managerId: 1,
    managerName: "Alex R",
    teamName: "Gridiron Syndicate",
  },
  {
    seasonYear: 2025,
    leagueId: 102,
    leagueName: "VFFL - Black Division",
    managerId: 2,
    managerName: "Chris B",
    teamName: "Midnight Blitz",
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    leagueName: "VFFL - Red Division",
    managerId: 3,
    managerName: "Matt M",
    teamName: "Red Zone Cartel",
  },
  {
    seasonYear: 2024,
    leagueId: 101,
    leagueName: "VFFL - Red Division",
    managerId: 3,
    managerName: "Matt M",
    teamName: "Red Zone Cartel",
  },
];

export const MOCK_SEASON_ANALYSIS: TeamSeasonAnalysisRow = {
  seasonYear: 2025,
  leagueId: 101,
  leagueName: "VFFL - Red Division",
  managerId: 3,
  managerName: "Matt M",
  teamName: "Red Zone Cartel",
  teamAbbrev: "RZC",
  logoUrl: null,
  teamCount: 20,
  divTeamCount: 10,
  completedWeeks: 14,
  hasTransactions: true,

  h2hStanding: 2,
  h2hWins: 10,
  h2hLosses: 4,
  h2hTies: 0,
  h2hRecord: "10-4",
  h2hWinPct: 0.7143,

  divApStanding: 1,
  divApWins: 96,
  divApLosses: 30,
  divApTies: 0,
  divApRecord: "96-30",
  divApWinPct: 0.7619,

  ovrApStanding: 2,
  ovrApWins: 198,
  ovrApLosses: 68,
  ovrApTies: 0,
  ovrApRecord: "198-68",
  ovrApWinPct: 0.7444,

  totalActualFpts: 1842.65,
  totalOptimalFpts: 2018.4,
  optPct: 0.9129,

  totalProjFpts: 1736.2,
  perfPct: 1.0613,

  stdPowerScore: 95.42,
  stdPowerRank: 2,
  stdPerfVar: 18.64,

  dnaActualFpts: 92.4,
  dnaOptPct: 86.5,
  dnaConsistency: 78.2,
  dnaBoom: 88.9,
  dnaLuck: 56.0,
  rawWkStddev: 18.64,
  rawTop3ApPct: 0.5,
  rawBoomTop3Cnt: 7,
  rawMaxWkFpts: 164.8,
  rawLuckWinPctDiff: -0.0301,
};

const OPPONENTS = [
  "Gridiron Syndicate",
  "Bayou Bruisers",
  "Sunday Scaries",
  "Fourth & Forever",
  "turf Monsters",
  "Cap Space Cowboys",
  "Endzone Architects",
  " Hail Mary Heroes",
  "Snap Count Mafia",
  " Gridiron Syndicate",
  "Bayou Bruisers",
  "Sunday Scaries",
  "Fourth & Forever",
  "Cap Space Cowboys",
];

export const MOCK_WEEKLY_ANALYSIS: TeamWeeklyAnalysisRow[] = Array.from(
  { length: 14 },
  (_, idx) => {
    const wk = idx + 1;
    const actuals = [132.4, 118.6, 145.2, 109.8, 151.3, 126.9, 164.8, 114.2, 138.5, 122.1, 149.4, 108.7, 134.95, 125.8];
    const projs = [124.0, 122.5, 126.8, 119.2, 128.4, 123.1, 130.5, 121.0, 125.6, 122.8, 127.9, 120.4, 123.5, 120.5];
    const opps = [118.2, 124.9, 112.4, 116.5, 133.1, 109.4, 141.0, 121.6, 119.8, 115.2, 128.7, 119.3, 121.4, 112.9];
    const h2hRanks = [3, 4, 3, 4, 3, 2, 1, 2, 2, 2, 1, 2, 2, 2];
    const divRanks = [2, 3, 2, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1];
    const ovrRanks = [4, 6, 3, 5, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2];

    const wkAct = actuals[idx];
    const wkProj = projs[idx];
    const oppAct = opps[idx];
    const diff = Number((wkAct - oppAct).toFixed(2));
    const wkOpt = Number((wkAct + 8.5 + (idx % 4) * 3.2).toFixed(2));
    const wkOptPct = Number((wkAct / wkOpt).toFixed(4));
    const wkPerfPct = Number((wkAct / wkProj).toFixed(4));

    return {
      seasonYear: 2025,
      leagueId: 101,
      leagueName: "VFFL - Red Division",
      managerId: 3,
      managerName: "Matt M",
      teamName: "Red Zone Cartel",
      week: wk,

      matchupId: 5000 + wk,
      matchupType: "Regular",
      opponentManagerId: ((idx % 9) + 1),
      opponentManagerName: `Mgr ${(idx % 9) + 1}`,
      opponentTeamName: OPPONENTS[idx].trim(),
      wkActualFpts: wkAct,
      opponentActualFpts: oppAct,
      h2hDiff: diff,
      h2hResult: diff >= 0 ? "W" : "L",

      wkProjFpts: wkProj,
      wkPerfDiff: Number((wkAct - wkProj).toFixed(2)),
      wkPerfPct,
      wkVfflMedianPerfPct: Number((0.99 + ((idx % 3) - 1) * 0.025).toFixed(4)),
      stdPerfPct: 1.0613,
      stdVfflMedianPerfPct: 1.002,

      h2hStanding: h2hRanks[idx],
      stdH2hWinPct: Number(((idx + 1 - (diff < 0 ? 1 : 0)) / wk).toFixed(4)),

      divApStanding: divRanks[idx],
      wkDivApWinPct: Number(Math.min(1, Math.max(0.22, (wkAct - 95) / 65)).toFixed(4)),
      wkDivApMedianWinPct: 0.5,
      stdDivApWinPct: 0.7619,
      stdDivApMedianWinPct: 0.5,

      ovrApStanding: ovrRanks[idx],
      wkOvrApWinPct: Number(Math.min(1, Math.max(0.21, (wkAct - 96) / 66)).toFixed(4)),
      wkOvrApMedianWinPct: 0.5,
      stdOvrApWinPct: 0.7444,
      stdOvrApMedianWinPct: 0.5,

      wkOptimalFpts: wkOpt,
      wkOptPct,
      wkVfflMedianOptPct: Number((0.875 + ((idx % 3) - 1) * 0.012).toFixed(4)),
      stdOptPct: 0.9129,
      stdVfflMedianOptPct: 0.881,

      stdPowerScore: Number((89.5 + idx * 0.45).toFixed(2)),
      stdVfflMedianPowerScore: 85.1,
      stdPowerRank: ovrRanks[idx],
      wkPowerScore: Number((86.0 + (wkAct - 125) * 0.28).toFixed(2)),
      wkVfflMedianWkPowerScore: 85.0,
    };
  }
);

export const MOCK_POSITION_ANALYSIS: TeamPositionAnalysisRow[] = [
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "QB",
    posOrder: 1,
    totalFpts: 342.8,
    avgFpts: 24.49,
    startsCnt: 14,
    avgPerStartFpts: 24.49,
    posRank: 2,
    teamCount: 20,
    invRankScore: 19,
    vfflAvgTotalFpts: 294.5,
    vfflAvgWkFpts: 21.04,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "RB",
    posOrder: 2,
    totalFpts: 518.4,
    avgFpts: 37.03,
    startsCnt: 32,
    avgPerStartFpts: 16.2,
    posRank: 3,
    teamCount: 20,
    invRankScore: 18,
    vfflAvgTotalFpts: 446.2,
    vfflAvgWkFpts: 31.87,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "WR",
    posOrder: 3,
    totalFpts: 594.15,
    avgFpts: 42.44,
    startsCnt: 38,
    avgPerStartFpts: 15.64,
    posRank: 1,
    teamCount: 20,
    invRankScore: 20,
    vfflAvgTotalFpts: 512.0,
    vfflAvgWkFpts: 36.57,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "TE",
    posOrder: 4,
    totalFpts: 158.3,
    avgFpts: 11.31,
    startsCnt: 14,
    avgPerStartFpts: 11.31,
    posRank: 7,
    teamCount: 20,
    invRankScore: 14,
    vfflAvgTotalFpts: 149.8,
    vfflAvgWkFpts: 10.7,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "K",
    posOrder: 5,
    totalFpts: 118.0,
    avgFpts: 8.43,
    startsCnt: 14,
    avgPerStartFpts: 8.43,
    posRank: 6,
    teamCount: 20,
    invRankScore: 15,
    vfflAvgTotalFpts: 111.4,
    vfflAvgWkFpts: 7.96,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    position: "D/ST",
    posOrder: 6,
    totalFpts: 111.0,
    avgFpts: 7.93,
    startsCnt: 14,
    avgPerStartFpts: 7.93,
    posRank: 5,
    teamCount: 20,
    invRankScore: 16,
    vfflAvgTotalFpts: 102.6,
    vfflAvgWkFpts: 7.33,
  },
];

export const MOCK_ACQUISITION_BREAKDOWN: TeamAcquisitionBreakdownRow[] = [
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    acquisitionType: "Drafted",
    bucketOrder: 1,
    actualFpts: 1198.45,
    pctShare: 0.6504,
    starterWeeks: 86,
    playerCount: 9,
    hasTransactions: true,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    acquisitionType: "Traded",
    bucketOrder: 2,
    actualFpts: 258.1,
    pctShare: 0.1401,
    starterWeeks: 18,
    playerCount: 2,
    hasTransactions: true,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    acquisitionType: "Waivers",
    bucketOrder: 3,
    actualFpts: 241.6,
    pctShare: 0.1311,
    starterWeeks: 21,
    playerCount: 4,
    hasTransactions: true,
  },
  {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    acquisitionType: "Free Agents",
    bucketOrder: 4,
    actualFpts: 144.5,
    pctShare: 0.0784,
    starterWeeks: 15,
    playerCount: 5,
    hasTransactions: true,
  },
];

export const MOCK_PLAYER_SEASON: TeamPlayerSeasonRow[] = [
  // STARTERS
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 101, playerName: "Josh Allen", position: "QB", posOrder: 1,
    nflId: 4, nflAbbrev: "BUF", acquisitionType: "Drafted",
    games: 13, activeGames: 13, actualFpts: 324.6, projFpts: 296.4,
    fptsDiff: 28.2, perfPct: 1.0951, avgActualFpts: 24.97, avgProjFpts: 22.8, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 102, playerName: "Baker Mayfield", position: "QB", posOrder: 1,
    nflId: 27, nflAbbrev: "TB", acquisitionType: "Waivers",
    games: 1, activeGames: 1, actualFpts: 18.2, projFpts: 17.5,
    fptsDiff: 0.7, perfPct: 1.04, avgActualFpts: 18.2, avgProjFpts: 17.5, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 201, playerName: "Bijan Robinson", position: "RB", posOrder: 2,
    nflId: 1, nflAbbrev: "ATL", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 268.9, projFpts: 251.2,
    fptsDiff: 17.7, perfPct: 1.0705, avgActualFpts: 19.21, avgProjFpts: 17.94, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 202, playerName: "De'Von Achane", position: "RB", posOrder: 2,
    nflId: 15, nflAbbrev: "MIA", acquisitionType: "Traded",
    games: 13, activeGames: 13, actualFpts: 249.5, projFpts: 218.4,
    fptsDiff: 31.1, perfPct: 1.1424, avgActualFpts: 19.19, avgProjFpts: 16.8, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 301, playerName: "Amon-Ra St. Brown", position: "WR", posOrder: 3,
    nflId: 8, nflAbbrev: "DET", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 274.2, projFpts: 252.0,
    fptsDiff: 22.2, perfPct: 1.0881, avgActualFpts: 19.59, avgProjFpts: 18.0, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 302, playerName: "Nico Collins", position: "WR", posOrder: 3,
    nflId: 34, nflAbbrev: "HOU", acquisitionType: "Drafted",
    games: 12, activeGames: 12, actualFpts: 212.45, projFpts: 198.0,
    fptsDiff: 14.45, perfPct: 1.073, avgActualFpts: 17.7, avgProjFpts: 16.5, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 303, playerName: "Ladd McConkey", position: "WR", posOrder: 3,
    nflId: 24, nflAbbrev: "LAC", acquisitionType: "Waivers",
    games: 12, activeGames: 12, actualFpts: 107.5, projFpts: 98.4,
    fptsDiff: 9.1, perfPct: 1.0925, avgActualFpts: 8.96, avgProjFpts: 8.2, posTeamRank: 3,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 401, playerName: "Trey McBride", position: "TE", posOrder: 4,
    nflId: 22, nflAbbrev: "ARI", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 158.3, projFpts: 149.8,
    fptsDiff: 8.5, perfPct: 1.0567, avgActualFpts: 11.31, avgProjFpts: 10.7, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 501, playerName: "Brandon Aubrey", position: "K", posOrder: 5,
    nflId: 6, nflAbbrev: "DAL", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 118.0, projFpts: 112.0,
    fptsDiff: 6.0, perfPct: 1.0536, avgActualFpts: 8.43, avgProjFpts: 8.0, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "STARTERS",
    playerId: 601, playerName: "Broncos D/ST", position: "D/ST", posOrder: 6,
    nflId: 7, nflAbbrev: "DEN", acquisitionType: "Free Agents",
    games: 14, activeGames: 14, actualFpts: 111.0, projFpts: 98.5,
    fptsDiff: 12.5, perfPct: 1.1269, avgActualFpts: 7.93, avgProjFpts: 7.04, posTeamRank: 1,
  },

  // ALL ROSTER (includes bench weeks + bench-only stashes)
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 101, playerName: "Josh Allen", position: "QB", posOrder: 1,
    nflId: 4, nflAbbrev: "BUF", acquisitionType: "Drafted",
    games: 14, activeGames: 13, actualFpts: 324.6, projFpts: 296.4,
    fptsDiff: 28.2, perfPct: 1.0951, avgActualFpts: 23.19, avgProjFpts: 21.17, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 102, playerName: "Baker Mayfield", position: "QB", posOrder: 1,
    nflId: 27, nflAbbrev: "TB", acquisitionType: "Waivers",
    games: 6, activeGames: 6, actualFpts: 114.8, projFpts: 106.2,
    fptsDiff: 8.6, perfPct: 1.081, avgActualFpts: 19.13, avgProjFpts: 17.7, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 201, playerName: "Bijan Robinson", position: "RB", posOrder: 2,
    nflId: 1, nflAbbrev: "ATL", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 268.9, projFpts: 251.2,
    fptsDiff: 17.7, perfPct: 1.0705, avgActualFpts: 19.21, avgProjFpts: 17.94, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 202, playerName: "De'Von Achane", position: "RB", posOrder: 2,
    nflId: 15, nflAbbrev: "MIA", acquisitionType: "Traded",
    games: 14, activeGames: 13, actualFpts: 249.5, projFpts: 218.4,
    fptsDiff: 31.1, perfPct: 1.1424, avgActualFpts: 17.82, avgProjFpts: 15.6, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 203, playerName: "Tyler Allgeier", position: "RB", posOrder: 2,
    nflId: 1, nflAbbrev: "ATL", acquisitionType: "Free Agents",
    games: 10, activeGames: 10, actualFpts: 68.4, projFpts: 64.0,
    fptsDiff: 4.4, perfPct: 1.0688, avgActualFpts: 6.84, avgProjFpts: 6.4, posTeamRank: 3,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 301, playerName: "Amon-Ra St. Brown", position: "WR", posOrder: 3,
    nflId: 8, nflAbbrev: "DET", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 274.2, projFpts: 252.0,
    fptsDiff: 22.2, perfPct: 1.0881, avgActualFpts: 19.59, avgProjFpts: 18.0, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 302, playerName: "Nico Collins", position: "WR", posOrder: 3,
    nflId: 34, nflAbbrev: "HOU", acquisitionType: "Drafted",
    games: 14, activeGames: 12, actualFpts: 212.45, projFpts: 198.0,
    fptsDiff: 14.45, perfPct: 1.073, avgActualFpts: 15.18, avgProjFpts: 14.14, posTeamRank: 2,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 303, playerName: "Ladd McConkey", position: "WR", posOrder: 3,
    nflId: 24, nflAbbrev: "LAC", acquisitionType: "Waivers",
    games: 14, activeGames: 14, actualFpts: 132.1, projFpts: 118.2,
    fptsDiff: 13.9, perfPct: 1.1176, avgActualFpts: 9.44, avgProjFpts: 8.44, posTeamRank: 3,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 401, playerName: "Trey McBride", position: "TE", posOrder: 4,
    nflId: 22, nflAbbrev: "ARI", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 158.3, projFpts: 149.8,
    fptsDiff: 8.5, perfPct: 1.0567, avgActualFpts: 11.31, avgProjFpts: 10.7, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 501, playerName: "Brandon Aubrey", position: "K", posOrder: 5,
    nflId: 6, nflAbbrev: "DAL", acquisitionType: "Drafted",
    games: 14, activeGames: 14, actualFpts: 118.0, projFpts: 112.0,
    fptsDiff: 6.0, perfPct: 1.0536, avgActualFpts: 8.43, avgProjFpts: 8.0, posTeamRank: 1,
  },
  {
    seasonYear: 2025, leagueId: 101, managerId: 3, scope: "ALL",
    playerId: 601, playerName: "Broncos D/ST", position: "D/ST", posOrder: 6,
    nflId: 7, nflAbbrev: "DEN", acquisitionType: "Free Agents",
    games: 14, activeGames: 14, actualFpts: 111.0, projFpts: 98.5,
    fptsDiff: 12.5, perfPct: 1.1269, avgActualFpts: 7.93, avgProjFpts: 7.04, posTeamRank: 1,
  },
];

function emptyWeeklyRow(
  partial: Partial<TeamPlayerWeeklyRow> &
    Pick<
      TeamPlayerWeeklyRow,
      | "week"
      | "playerId"
      | "playerName"
      | "position"
      | "nflAbbrev"
      | "opponentAbbrev"
      | "slotPosition"
      | "isStarter"
      | "actualFpts"
      | "projFpts"
    >
): TeamPlayerWeeklyRow {
  const diff = Number(((partial.actualFpts ?? 0) - (partial.projFpts ?? 0)).toFixed(2));
  return {
    seasonYear: 2025,
    leagueId: 101,
    managerId: 3,
    nflId: 1,
    opponentId: 2,
    acquisitionType: "Drafted",
    isActiveGame: true,
    fptsDiff: diff,
    passCmp: null,
    passAtt: null,
    cmpPct: null,
    passYds: null,
    avgPassYds: null,
    passTd: null,
    rushAtt: null,
    rushYds: null,
    avgRushYds: null,
    rushTd: null,
    rushShare: null,
    rec: null,
    targets: null,
    catchPct: null,
    dropRate: null,
    targetShare: null,
    recYds: null,
    avgRecYds: null,
    recTd: null,
    fgAtt: null,
    fgMade: null,
    fgYdsMade: null,
    patMade: null,
    ptsAgainst: null,
    ydsAllowed: null,
    fumblesForced: null,
    defInt: null,
    defSacks: null,
    defTd: null,
    passCmpPts: null,
    passYdsPts: null,
    passTdPts: null,
    rushAttPts: null,
    rushYdsPts: null,
    rushTdPts: null,
    recPts: null,
    recYdsPts: null,
    recTdPts: null,
    fgAttPts: null,
    fgMadePts: null,
    fgYdsMadePts: null,
    patMadePts: null,
    ptsAgainstPts: null,
    ydsAllowedPts: null,
    fumblesForcedPts: null,
    defIntPts: null,
    defSacksPts: null,
    defTdPts: null,
    ...partial,
  };
}

const NFL_OPPS = ["ARI", "MIA", "JAX", "BAL", "HOU", "NYJ", "TEN", "SEA", "MIA", "IND", "KC", "SF", "LAR", "DET"];

export const MOCK_PLAYER_WEEKLY: TeamPlayerWeeklyRow[] = [
  // Josh Allen (QB)
  ...Array.from({ length: 13 }, (_, idx) => {
    const wk = idx >= 11 ? idx + 2 : idx + 1;
    const cmp = 20 + (idx % 6);
    const att = 31 + (idx % 7);
    const py = 235 + (idx % 5) * 28;
    const ptd = 2 + (idx % 2);
    const ratt = 6 + (idx % 4);
    const ryd = 32 + (idx % 5) * 9;
    const rtd = idx % 3 === 0 ? 1 : 0;
    const act = Number((py * 0.04 + ptd * 4 + ryd * 0.1 + rtd * 6 + cmp * 0.2).toFixed(2));
    return emptyWeeklyRow({
      week: wk,
      playerId: 101,
      playerName: "Josh Allen",
      position: "QB",
      nflAbbrev: "BUF",
      opponentAbbrev: NFL_OPPS[wk - 1],
      slotPosition: "QB",
      isStarter: true,
      actualFpts: act,
      projFpts: 22.8,
      passCmp: cmp,
      passAtt: att,
      cmpPct: Number((cmp / att).toFixed(3)),
      passYds: py,
      avgPassYds: Number((py / cmp).toFixed(2)),
      passTd: ptd,
      rushAtt: ratt,
      rushYds: ryd,
      avgRushYds: Number((ryd / ratt).toFixed(2)),
      rushTd: rtd,
      rushShare: 0.24,
      passCmpPts: Number((cmp * 0.2).toFixed(2)),
      passYdsPts: Number((py * 0.04).toFixed(2)),
      passTdPts: ptd * 4,
      rushAttPts: 0,
      rushYdsPts: Number((ryd * 0.1).toFixed(2)),
      rushTdPts: rtd * 6,
    });
  }),
  // Amon-Ra St. Brown (WR)
  ...Array.from({ length: 14 }, (_, idx) => {
    const wk = idx + 1;
    const rec = 6 + (idx % 5);
    const tgt = rec + 2 + (idx % 2);
    const ryd = 68 + (idx % 6) * 16;
    const rtd = idx % 2 === 0 ? 1 : 0;
    const act = Number((rec * 1 + ryd * 0.1 + rtd * 6).toFixed(2));
    return emptyWeeklyRow({
      week: wk,
      playerId: 301,
      playerName: "Amon-Ra St. Brown",
      position: "WR",
      nflAbbrev: "DET",
      opponentAbbrev: NFL_OPPS[(idx + 3) % 14],
      slotPosition: "WR",
      isStarter: true,
      actualFpts: act,
      projFpts: 18.0,
      rushAtt: idx % 4 === 0 ? 1 : 0,
      rushYds: idx % 4 === 0 ? 7 : 0,
      avgRushYds: idx % 4 === 0 ? 7 : 0,
      rushTd: 0,
      rushShare: idx % 4 === 0 ? 0.04 : 0,
      rec,
      targets: tgt,
      catchPct: Number((rec / tgt).toFixed(3)),
      dropRate: Number(((tgt - rec) / tgt).toFixed(3)),
      targetShare: 0.295,
      recYds: ryd,
      avgRecYds: Number((ryd / rec).toFixed(2)),
      recTd: rtd,
      recPts: rec,
      recYdsPts: Number((ryd * 0.1).toFixed(2)),
      recTdPts: rtd * 6,
    });
  }),
  // Bijan Robinson (RB)
  ...Array.from({ length: 14 }, (_, idx) => {
    const wk = idx + 1;
    const ratt = 16 + (idx % 5);
    const ryd = 76 + (idx % 4) * 18;
    const rtd = idx % 2 === 1 ? 1 : 0;
    const rec = 4 + (idx % 3);
    const tgt = rec + 1;
    const recYds = 28 + (idx % 4) * 8;
    const act = Number((ryd * 0.1 + rtd * 6 + rec * 1 + recYds * 0.1).toFixed(2));
    return emptyWeeklyRow({
      week: wk,
      playerId: 201,
      playerName: "Bijan Robinson",
      position: "RB",
      nflAbbrev: "ATL",
      opponentAbbrev: NFL_OPPS[(idx + 5) % 14],
      slotPosition: "RB",
      isStarter: true,
      actualFpts: act,
      projFpts: 17.94,
      rushAtt: ratt,
      rushYds: ryd,
      avgRushYds: Number((ryd / ratt).toFixed(2)),
      rushTd: rtd,
      rushShare: 0.62,
      rec,
      targets: tgt,
      catchPct: Number((rec / tgt).toFixed(3)),
      dropRate: Number(((tgt - rec) / tgt).toFixed(3)),
      targetShare: 0.165,
      recYds,
      avgRecYds: Number((recYds / rec).toFixed(2)),
      recTd: 0,
      rushYdsPts: Number((ryd * 0.1).toFixed(2)),
      rushTdPts: rtd * 6,
      recPts: rec,
      recYdsPts: Number((recYds * 0.1).toFixed(2)),
    });
  }),
];
