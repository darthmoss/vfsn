import type { InferSelectModel } from "@/app/vffl/current-week/mockData";
import type {
  vfflVwSeasonRecordBacking,
  vfflVwSeasonRecordsBase,
} from "@/db/schema";

export type { InferSelectModel };

// -----------------------------------------------------------------------------
// Drizzle-Derived View Row Contracts (pgView-safe InferSelectModel helper)
// -----------------------------------------------------------------------------
export type SeasonRecordsBaseRow = InferSelectModel<
  typeof vfflVwSeasonRecordsBase
>;

export type SeasonRecordBackingRow = InferSelectModel<
  typeof vfflVwSeasonRecordBacking
>;

// -----------------------------------------------------------------------------
// URL Filter Types & Parsers
// -----------------------------------------------------------------------------
export type RecordScope = "vffl" | "red" | "black";
export type SeasonTypeParam = "regular" | "full";
export type RecordCategoryTab = "best" | "lowlights" | "luck";

export type DbRecordScope = "VFFL" | "RED" | "BLACK";
export type DbSeasonType = "REGULAR" | "FULL";

export const RECORD_SCOPES: {
  id: RecordScope;
  label: string;
  dbValue: DbRecordScope;
}[] = [
  { id: "vffl", label: "VFFL", dbValue: "VFFL" },
  { id: "red", label: "Red Division", dbValue: "RED" },
  { id: "black", label: "Black Division", dbValue: "BLACK" },
];

export const SEASON_TYPES: {
  id: SeasonTypeParam;
  label: string;
  weeksLabel: string;
  dbValue: DbSeasonType;
}[] = [
  {
    id: "regular",
    label: "Regular Season",
    weeksLabel: "2023–25: Wks 1–14 · 2026+: Wks 1–13",
    dbValue: "REGULAR",
  },
  {
    id: "full",
    label: "Full Season",
    weeksLabel: "2023–25: Wks 1–17 · 2026+: Wks 1–16",
    dbValue: "FULL",
  },
];

export function getSeasonMaxWeek(
  seasonYear: number,
  seasonType: SeasonTypeParam
): number {
  if (seasonYear >= 2026) {
    return seasonType === "regular" ? 13 : 16;
  }
  return seasonType === "regular" ? 14 : 17;
}

export function getSeasonWeeksLabel(
  seasonYear: number,
  seasonType: SeasonTypeParam
): string {
  return `Wks 1–${getSeasonMaxWeek(seasonYear, seasonType)}`;
}

export const RECORD_CATEGORY_TABS: {
  id: RecordCategoryTab;
  label: string;
  count: number;
}[] = [
  { id: "best", label: "Best Seasons", count: 9 },
  { id: "lowlights", label: "Lowlights", count: 4 },
  { id: "luck", label: "Luck & Schedule", count: 4 },
];

export function parseRecordScope(raw: string | undefined): RecordScope {
  const normalized = raw?.toLowerCase();
  const match = RECORD_SCOPES.find((s) => s.id === normalized);
  return match ? match.id : "vffl";
}

export function parseSeasonType(raw: string | undefined): SeasonTypeParam {
  const normalized = raw?.toLowerCase();
  const match = SEASON_TYPES.find((s) => s.id === normalized);
  return match ? match.id : "regular";
}

export function parseRecordCategoryTab(
  raw: string | undefined
): RecordCategoryTab {
  const normalized = raw?.toLowerCase();
  const match = RECORD_CATEGORY_TABS.find((t) => t.id === normalized);
  return match ? match.id : "best";
}

export function scopeToDb(scope: RecordScope): DbRecordScope {
  return RECORD_SCOPES.find((s) => s.id === scope)?.dbValue ?? "VFFL";
}

export function seasonTypeToDb(seasonType: SeasonTypeParam): DbSeasonType {
  return SEASON_TYPES.find((s) => s.id === seasonType)?.dbValue ?? "REGULAR";
}

// -----------------------------------------------------------------------------
// Deterministic Mock Fixture Builder (Reconciled Base + Weekly Backing Rows)
// -----------------------------------------------------------------------------
interface MockTeamSeed {
  managerId: number;
  managerName: string;
  teamName: string;
  division: "RED" | "BLACK";
  leagueId: number;
  leagueName: string;
  baseMean: number;
  swing: number;
}

const MOCK_TEAMS: MockTeamSeed[] = [
  {
    managerId: 1,
    managerName: "Matt M",
    teamName: "Gridiron Syndicate",
    division: "RED",
    leagueId: 101,
    leagueName: "Red Division",
    baseMean: 132.4,
    swing: 22.5,
  },
  {
    managerId: 2,
    managerName: "Chris K",
    teamName: "Red Zone Cartel",
    division: "RED",
    leagueId: 101,
    leagueName: "Red Division",
    baseMean: 121.8,
    swing: 19.0,
  },
  {
    managerId: 3,
    managerName: "Tyler B",
    teamName: "Sunday Blitzkrieg",
    division: "RED",
    leagueId: 101,
    leagueName: "Red Division",
    baseMean: 114.6,
    swing: 24.0,
  },
  {
    managerId: 4,
    managerName: "Dan R",
    teamName: "Pylon Punishers",
    division: "RED",
    leagueId: 101,
    leagueName: "Red Division",
    baseMean: 97.2,
    swing: 18.5,
  },
  {
    managerId: 5,
    managerName: "Alex V",
    teamName: "Blackout Brigade",
    division: "BLACK",
    leagueId: 102,
    leagueName: "Black Division",
    baseMean: 128.9,
    swing: 21.0,
  },
  {
    managerId: 6,
    managerName: "Ryan S",
    teamName: "Fourth & Forever",
    division: "BLACK",
    leagueId: 102,
    leagueName: "Black Division",
    baseMean: 119.4,
    swing: 17.5,
  },
  {
    managerId: 7,
    managerName: "Josh P",
    teamName: "Phantom Audibles",
    division: "BLACK",
    leagueId: 102,
    leagueName: "Black Division",
    baseMean: 110.2,
    swing: 25.0,
  },
  {
    managerId: 8,
    managerName: "Nick L",
    teamName: "Turf Monsters",
    division: "BLACK",
    leagueId: 102,
    leagueName: "Black Division",
    baseMean: 101.5,
    swing: 20.0,
  },
];

const MOCK_SEASONS = [2024, 2023, 2022];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function computeMedian(sortedAsc: number[]): number {
  const len = sortedAsc.length;
  if (len === 0) return 0;
  const mid = Math.floor(len / 2);
  return len % 2 === 1
    ? sortedAsc[mid]
    : round2((sortedAsc[mid - 1] + sortedAsc[mid]) / 2);
}

function classifyLuck(
  result: "W" | "L" | "T",
  deservedProb: number
): string {
  if (result === "T") return "Toss-Up";
  if (result === "W") {
    if (deservedProb >= 0.65) return "Deserved Win";
    if (deservedProb <= 0.35) return "Lucky Win";
    return "Toss-Up";
  }
  if (deservedProb >= 0.65) return "Unlucky Loss";
  if (deservedProb <= 0.35) return "Deserved Loss";
  return "Toss-Up";
}

function buildMockDatasets(): {
  baseRows: SeasonRecordsBaseRow[];
  backingRows: SeasonRecordBackingRow[];
} {
  const backingRows: SeasonRecordBackingRow[] = [];
  const baseRows: SeasonRecordsBaseRow[] = [];

  const divisionPairings: [number, number][][] = [
    [
      [0, 1],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 3],
    ],
    [
      [0, 3],
      [1, 2],
    ],
  ];

  for (const seasonYear of MOCK_SEASONS) {
    // Generate 17 weeks of deterministic scores & H2H pairings inside each division
    const weeklyScores = new Map<number, Map<number, number>>();
    const weeklyOpponents = new Map<number, Map<number, MockTeamSeed>>();

    for (let week = 1; week <= 17; week++) {
      const scoreMap = new Map<number, number>();
      const oppMap = new Map<number, MockTeamSeed>();

      MOCK_TEAMS.forEach((team, idx) => {
        const yearShift =
          ((seasonYear + idx * 3) % 5 - 2) * 6.8 +
          (seasonYear === 2023 && idx === 0 ? 11.5 : 0) -
          (seasonYear === 2022 && idx === 3 ? 10.4 : 0);
        const wave =
          Math.sin(week * 1.37 + idx * 0.91 + seasonYear) * team.swing +
          Math.cos(week * 0.73 - idx * 1.15) * 8.4;
        const score = round2(Math.max(64.1, team.baseMean + yearShift + wave));
        scoreMap.set(team.managerId, score);
      });

      const schedule = divisionPairings[(week + seasonYear) % 3];
      for (const div of ["RED", "BLACK"] as const) {
        const divTeams = MOCK_TEAMS.filter((t) => t.division === div);
        for (const [aIdx, bIdx] of schedule) {
          const teamA = divTeams[aIdx];
          const teamB = divTeams[bIdx];
          oppMap.set(teamA.managerId, teamB);
          oppMap.set(teamB.managerId, teamA);
        }
      }

      weeklyScores.set(week, scoreMap);
      weeklyOpponents.set(week, oppMap);
    }

    for (const scope of ["VFFL", "RED", "BLACK"] as DbRecordScope[]) {
      const scopedTeams =
        scope === "VFFL"
          ? MOCK_TEAMS
          : MOCK_TEAMS.filter((t) => t.division === scope);

      // Build weekly backing rows for this scope
      const scopedWeeklyByManager = new Map<number, SeasonRecordBackingRow[]>();
      for (const team of scopedTeams) {
        scopedWeeklyByManager.set(team.managerId, []);
      }

      for (let week = 1; week <= 17; week++) {
        const scoreMap = weeklyScores.get(week)!;
        const oppMap = weeklyOpponents.get(week)!;

        const scopedScores = scopedTeams.map((t) => ({
          team: t,
          pf: scoreMap.get(t.managerId)!,
        }));
        const sortedAsc = scopedScores.map((s) => s.pf).sort((a, b) => a - b);
        const sortedDesc = [...sortedAsc].reverse();
        const median = computeMedian(sortedAsc);
        const maxScore = sortedDesc[0];
        const halfCutoffRank = Math.floor(scopedTeams.length / 2);

        for (const { team, pf } of scopedScores) {
          const opp = oppMap.get(team.managerId)!;
          const pa = scoreMap.get(opp.managerId)!;
          const margin = round2(pf - pa);
          const result: "W" | "L" | "T" =
            pf > pa ? "W" : pf < pa ? "L" : "T";
          const vsMedianResult: "W" | "L" | "T" =
            pf > median ? "W" : pf < median ? "L" : "T";

          const weeklyRank = sortedDesc.findIndex((s) => s === pf) + 1;
          const isHighScoreWeek = pf === maxScore;
          const isTopHalf = weeklyRank <= halfCutoffRank;

          let apWins = 0;
          let apLosses = 0;
          let apTies = 0;
          for (const other of scopedScores) {
            if (other.team.managerId === team.managerId) continue;
            if (pf > other.pf) apWins++;
            else if (pf < other.pf) apLosses++;
            else apTies++;
          }

          const apOpponents = scopedTeams.length - 1;
          const deservedWinProb =
            apOpponents > 0
              ? round3((apWins + apTies * 0.5) / apOpponents)
              : 0.5;
          const actualOutcome = result === "W" ? 1 : result === "T" ? 0.5 : 0;
          const gameLuck = round3(actualOutcome - deservedWinProb);

          const row: SeasonRecordBackingRow = {
            seasonYear,
            week,
            scope,
            leagueId: team.leagueId,
            managerId: team.managerId,
            managerName: team.managerName,
            teamName: team.teamName,
            opponentManagerId: opp.managerId,
            opponentManagerName: opp.managerName,
            opponentTeamName: opp.teamName,
            pointsFor: pf,
            pointsAgainst: pa,
            margin,
            result,
            weeklyMedian: median,
            vsMedianResult,
            weeklyRank,
            isHighScoreWeek,
            isTopHalf,
            weeklyAllPlayWins: apWins,
            weeklyAllPlayLosses: apLosses,
            weeklyAllPlayTies: apTies,
            isBlowoutLoss30: margin <= -30,
            isBlowoutWin30: margin >= 30,
            gameLuck,
            deservedWinProb,
            luckCategory: classifyLuck(result, deservedWinProb),
          };

          backingRows.push(row);
          scopedWeeklyByManager.get(team.managerId)!.push(row);
        }
      }

      // Aggregate REGULAR (Weeks 1-14) and FULL (Weeks 1-17) base rows
      for (const seasonType of ["REGULAR", "FULL"] as DbSeasonType[]) {
        const maxWeek = seasonType === "REGULAR" ? 14 : 17;

        let totalLeaguePf = 0;
        let totalLeagueGames = 0;
        for (const team of scopedTeams) {
          const games = scopedWeeklyByManager
            .get(team.managerId)!
            .filter((g) => (g.week ?? 0) <= maxWeek);
          totalLeaguePf += games.reduce((acc, g) => acc + (g.pointsFor ?? 0), 0);
          totalLeagueGames += games.length;
        }
        const seasonLeagueAvgPpg =
          totalLeagueGames > 0 ? round2(totalLeaguePf / totalLeagueGames) : 0;

        for (const team of scopedTeams) {
          const games = scopedWeeklyByManager
            .get(team.managerId)!
            .filter((g) => (g.week ?? 0) <= maxWeek);
          const gp = games.length;
          const wins = games.filter((g) => g.result === "W").length;
          const losses = games.filter((g) => g.result === "L").length;
          const ties = games.filter((g) => g.result === "T").length;
          const actualWins = wins + ties * 0.5;
          const winPct = gp > 0 ? round3(actualWins / gp) : 0;

          const pointsFor = round2(
            games.reduce((acc, g) => acc + (g.pointsFor ?? 0), 0)
          );
          const pointsAgainst = round2(
            games.reduce((acc, g) => acc + (g.pointsAgainst ?? 0), 0)
          );
          const avgPf = gp > 0 ? round2(pointsFor / gp) : 0;
          const avgPa = gp > 0 ? round2(pointsAgainst / gp) : 0;
          const avgPointDiff =
            gp > 0 ? round2((pointsFor - pointsAgainst) / gp) : 0;

          const medianWins = games.filter(
            (g) => g.vsMedianResult === "W"
          ).length;
          const medianLosses = games.filter(
            (g) => g.vsMedianResult === "L"
          ).length;
          const medianTies = games.filter(
            (g) => g.vsMedianResult === "T"
          ).length;
          const vsMedianPct =
            gp > 0 ? round3((medianWins + medianTies * 0.5) / gp) : 0;

          const topHalfWeeks = games.filter((g) => g.isTopHalf).length;
          const bottomHalfWeeks = gp - topHalfWeeks;
          const topHalfPct = gp > 0 ? round3(topHalfWeeks / gp) : 0;

          const highScoreWeeks = games.filter((g) => g.isHighScoreWeek).length;

          const allPlayWins = games.reduce(
            (acc, g) => acc + (g.weeklyAllPlayWins ?? 0),
            0
          );
          const allPlayLosses = games.reduce(
            (acc, g) => acc + (g.weeklyAllPlayLosses ?? 0),
            0
          );
          const allPlayTies = games.reduce(
            (acc, g) => acc + (g.weeklyAllPlayTies ?? 0),
            0
          );
          const apTotal = allPlayWins + allPlayLosses + allPlayTies;
          const allPlayWinPct =
            apTotal > 0 ? round3((allPlayWins + allPlayTies * 0.5) / apTotal) : 0;

          const blowoutLosses30 = games.filter(
            (g) => g.isBlowoutLoss30
          ).length;
          const blowoutWins30 = games.filter((g) => g.isBlowoutWin30).length;

          const deservedWins = round2(
            games.reduce((acc, g) => acc + (g.deservedWinProb ?? 0), 0)
          );
          const luckScore = round2(actualWins - deservedWins);
          const scheduleIndex =
            seasonLeagueAvgPpg > 0
              ? round2((avgPa / seasonLeagueAvgPpg) * 100)
              : 100;

          baseRows.push({
            seasonYear,
            scope,
            seasonType,
            leagueId: team.leagueId,
            leagueName: team.leagueName,
            managerId: team.managerId,
            managerName: team.managerName,
            teamName: team.teamName,
            gamesPlayed: gp,
            wins,
            losses,
            ties,
            winPct,
            pointsFor,
            pointsAgainst,
            avgPf,
            avgPa,
            avgPointDiff,
            medianWins,
            medianLosses,
            medianTies,
            vsMedianPct,
            topHalfWeeks,
            bottomHalfWeeks,
            topHalfPct,
            highScoreWeeks,
            allPlayWins,
            allPlayLosses,
            allPlayTies,
            allPlayWinPct,
            blowoutLosses30,
            blowoutWins30,
            luckScore,
            actualWins,
            deservedWins,
            seasonLeagueAvgPpg,
            scheduleIndex,
          });
        }
      }
    }
  }

  return { baseRows, backingRows };
}

const BUILT_MOCKS = buildMockDatasets();

export const MOCK_SEASON_RECORDS_BASE: SeasonRecordsBaseRow[] =
  BUILT_MOCKS.baseRows;
export const MOCK_SEASON_RECORD_BACKING: SeasonRecordBackingRow[] =
  BUILT_MOCKS.backingRows;
