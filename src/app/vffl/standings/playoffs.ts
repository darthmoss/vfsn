import type { InferSelectModel } from "@/app/vffl/current-week/mockData";
import { vfflMatchups } from "@/db/schema";
import type { H2HStandingsRow } from "./mockData";

/** Raw `vffl.matchups` row (carries manager IDs needed to slot teams into the bracket). */
export type PlayoffMatchupRecord = InferSelectModel<typeof vfflMatchups>;

export const PLAYOFF_MATCHUP_TYPES = [
  "Bye Week",
  "Wild Card",
  "Semifinals",
  "Championship",
  "Money Game",
  "Consolation",
] as const;

export const ROUND_ROBIN_MATCHUP_TYPES = [
  "1st Round Robin",
  "2nd Round Robin",
  "3rd Round Robin",
] as const;

/** 2023–2025 playoffs kick off Week 15; 2026-forward they kick off Week 14. */
export function getPlayoffStartWeek(seasonYear: number): number {
  return seasonYear <= 2025 ? 15 : 14;
}

/**
 * The non-playoff Round Robin tournament began in 2026. Earlier seasons used ESPN's
 * default non-playoff schedule, so they get no Round Robin leaderboard/matrix.
 */
export const ROUND_ROBIN_START_SEASON = 2026;

export function hasRoundRobinFormat(seasonYear: number): boolean {
  return seasonYear >= ROUND_ROBIN_START_SEASON;
}

export interface BracketTeam {
  managerId: number;
  seed: number | null;
  teamName: string;
  managerName: string;
}

export type GameStatus = "final" | "live" | "upcoming" | "projected" | "tbd";

export interface BracketSide {
  team: BracketTeam | null;
  placeholder: string | null;
  score: number | null;
  outcome: "win" | "loss" | "tie" | null;
  isLeader: boolean;
}

export interface BracketGame {
  key: string;
  label: string;
  week: number;
  status: GameStatus;
  top: BracketSide;
  bottom: BracketSide;
}

export interface ConsolationEntry {
  team: BracketTeam | null;
  placeholder: string | null;
  game1: number | null;
  game2: number | null;
  total: number | null;
  isWinner: boolean;
  isLeader: boolean;
}

export interface ConsolationSeries {
  weeks: [number, number];
  game1Status: GameStatus;
  game2Status: GameStatus;
  entries: [ConsolationEntry, ConsolationEntry];
}

export interface RoundRobinGame {
  key: string;
  round: number;
  week: number;
  status: GameStatus;
  teamAId: number;
  teamBId: number;
  scoreA: number | null;
  scoreB: number | null;
}

export interface RoundRobinStanding {
  team: BracketTeam;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
}

export interface RoundRobinBoardData {
  teams: BracketTeam[];
  standings: RoundRobinStanding[];
  games: RoundRobinGame[];
  weeks: [number, number, number];
  isComplete: boolean;
}

export interface PlayoffBracketData {
  seasonYear: number;
  roundWeeks: [number, number, number];
  isProjected: boolean;
  seedWeek: number;
  hasSeeds: boolean;
  exhibition: BracketGame;
  wildCardA: BracketGame;
  wildCardB: BracketGame;
  semiA: BracketGame;
  semiB: BracketGame;
  championship: BracketGame;
  moneyGame: BracketGame;
  consolation: ConsolationSeries;
  /** Null for pre-2026 seasons (no Round Robin format). */
  roundRobin: RoundRobinBoardData | null;
  /** Pre-2026 only: ESPN-default non-playoff games grouped by week (no rankings). */
  nonPlayoffWeeks: NonPlayoffWeek[] | null;
}

export interface NonPlayoffWeek {
  week: number;
  games: BracketGame[];
}

interface BuildPlayoffBracketInput {
  seasonYear: number;
  seedRows: H2HStandingsRow[];
  matchups: PlayoffMatchupRecord[];
  /** Last fully completed week for the season (later weeks are live/upcoming). */
  completedWeek: number;
  seedWeek: number;
  /**
   * When true (used by historical Weekly Recaps), never treat `completedWeek + 1`
   * as "live" with visible scores — future weeks remain "upcoming" with null scores.
   */
  hideLiveFutureScores?: boolean;
}

const EMPTY_SIDE: BracketSide = {
  team: null,
  placeholder: "TBD",
  score: null,
  outcome: null,
  isLeader: false,
};

function hasManager(row: PlayoffMatchupRecord, managerId: number | null | undefined) {
  if (managerId === null || managerId === undefined) return false;
  return row.homeManagerId === managerId || row.awayManagerId === managerId;
}

/** Pick the row for slot A by preferred manager IDs, then give slot B the next unused row. */
function assignPair(
  rows: PlayoffMatchupRecord[],
  preferredA: (number | null | undefined)[],
  preferredB: (number | null | undefined)[]
): [PlayoffMatchupRecord | undefined, PlayoffMatchupRecord | undefined] {
  let rowA = rows.find((r) => preferredA.some((id) => hasManager(r, id)));
  let rowB = rows.find(
    (r) => r !== rowA && preferredB.some((id) => hasManager(r, id))
  );
  if (!rowA) rowA = rows.find((r) => r !== rowB);
  if (!rowB) rowB = rows.find((r) => r !== rowA);
  return [rowA, rowB];
}

export function buildPlayoffBracket({
  seasonYear,
  seedRows,
  matchups,
  completedWeek,
  seedWeek,
  hideLiveFutureScores = false,
}: BuildPlayoffBracketInput): PlayoffBracketData {
  const playoffStartWeek = getPlayoffStartWeek(seasonYear);
  const lastRegWeek = playoffStartWeek - 1;
  const roundWeeks: [number, number, number] = [
    playoffStartWeek,
    playoffStartWeek + 1,
    playoffStartWeek + 2,
  ];
  const isProjected = completedWeek < lastRegWeek;

  // --- Team lookup keyed by manager ID (seed = H2H standing at the seed week) ---
  const teamMap = new Map<number, BracketTeam>();
  for (const row of seedRows) {
    if (row.managerId === null) continue;
    teamMap.set(row.managerId, {
      managerId: row.managerId,
      seed: row.standing ?? null,
      teamName: row.teamName ?? "Unknown Team",
      managerName: row.managerName ?? "",
    });
  }
  const getTeam = (managerId: number | null): BracketTeam | null => {
    if (managerId === null) return null;
    return (
      teamMap.get(managerId) ?? {
        managerId,
        seed: null,
        teamName: "Unknown Team",
        managerName: "",
      }
    );
  };
  const seedTeam = (seed: number): BracketTeam | null =>
    Array.from(teamMap.values()).find((t) => t.seed === seed) ?? null;
  const seedId = (seed: number) => seedTeam(seed)?.managerId ?? null;

  // --- Row helpers ---
  const rowStatus = (row: PlayoffMatchupRecord): GameStatus => {
    if (row.week <= completedWeek) return "final";
    if (!hideLiveFutureScores && row.week === completedWeek + 1) return "live";
    return "upcoming";
  };

  const sideFromRow = (
    row: PlayoffMatchupRecord,
    managerId: number | null,
    status: GameStatus
  ): BracketSide => {
    const isHome = row.homeManagerId === managerId;
    const rawScore = isHome ? row.homeScore : row.awayScore;
    const rawOpp = isHome ? row.awayScore : row.homeScore;
    const showScores = status === "final" || status === "live";
    const score = showScores ? rawScore : null;
    const opp = showScores ? rawOpp : null;
    let outcome: BracketSide["outcome"] = null;
    if (status === "final" && score !== null && opp !== null) {
      outcome = score > opp ? "win" : score < opp ? "loss" : "tie";
    }
    return {
      team: getTeam(managerId),
      placeholder: null,
      score,
      outcome,
      isLeader: status === "live" && score !== null && opp !== null && score > opp,
    };
  };

  const bySeed = (a: BracketSide, b: BracketSide) =>
    (a.team?.seed ?? 99) - (b.team?.seed ?? 99);

  const gameFromRow = (
    row: PlayoffMatchupRecord,
    key: string,
    label: string
  ): BracketGame => {
    const status = rowStatus(row);
    const sides = [
      sideFromRow(row, row.homeManagerId, status),
      sideFromRow(row, row.awayManagerId, status),
    ].sort(bySeed);
    return { key, label, week: row.week, status, top: sides[0], bottom: sides[1] };
  };

  const teamSide = (team: BracketTeam | null, fallback: string): BracketSide =>
    team
      ? { team, placeholder: null, score: null, outcome: null, isLeader: false }
      : { ...EMPTY_SIDE, placeholder: fallback };

  const placeholderSide = (text: string): BracketSide => ({
    ...EMPTY_SIDE,
    placeholder: text,
  });

  const winnerId = (row: PlayoffMatchupRecord | undefined): number | null => {
    if (!row || rowStatus(row) !== "final") return null;
    if (row.homeScore === null || row.awayScore === null) return null;
    if (row.homeScore === row.awayScore) return null;
    return row.homeScore > row.awayScore ? row.homeManagerId : row.awayManagerId;
  };

  const rowsOf = (type: string) => matchups.filter((m) => m.matchupType === type);
  const seededStatus: GameStatus = isProjected ? "projected" : "upcoming";

  // --- Round 1: Bye-Week Exhibition (#1 vs #2) + Wild Card (#4 vs #5, #3 vs #6) ---
  const exhibitionRow = rowsOf("Bye Week")[0];
  const exhibition: BracketGame = exhibitionRow
    ? gameFromRow(exhibitionRow, "exhibition", "Bye-Week Exhibition")
    : {
        key: "exhibition",
        label: "Bye-Week Exhibition",
        week: roundWeeks[0],
        status: seededStatus,
        top: teamSide(seedTeam(1), "#1 Seed"),
        bottom: teamSide(seedTeam(2), "#2 Seed"),
      };

  const [wcRowA, wcRowB] = assignPair(
    rowsOf("Wild Card"),
    [seedId(4), seedId(5)],
    [seedId(3), seedId(6)]
  );
  const wildCardA: BracketGame = wcRowA
    ? gameFromRow(wcRowA, "wild-card-a", "Wild Card")
    : {
        key: "wild-card-a",
        label: "Wild Card",
        week: roundWeeks[0],
        status: seededStatus,
        top: teamSide(seedTeam(4), "#4 Seed"),
        bottom: teamSide(seedTeam(5), "#5 Seed"),
      };
  const wildCardB: BracketGame = wcRowB
    ? gameFromRow(wcRowB, "wild-card-b", "Wild Card")
    : {
        key: "wild-card-b",
        label: "Wild Card",
        week: roundWeeks[0],
        status: seededStatus,
        top: teamSide(seedTeam(3), "#3 Seed"),
        bottom: teamSide(seedTeam(6), "#6 Seed"),
      };

  // --- Round 2: Semifinals (#1 vs WC-A winner, #2 vs WC-B winner) ---
  const [semiRowA, semiRowB] = assignPair(
    rowsOf("Semifinals"),
    [seedId(1), winnerId(wcRowA)],
    [seedId(2), winnerId(wcRowB)]
  );
  const semiA: BracketGame = semiRowA
    ? gameFromRow(semiRowA, "semi-a", "Semifinal")
    : {
        key: "semi-a",
        label: "Semifinal",
        week: roundWeeks[1],
        status: "tbd",
        top: teamSide(seedTeam(1), "#1 Seed"),
        bottom: placeholderSide("Winner of #4 vs #5"),
      };
  const semiB: BracketGame = semiRowB
    ? gameFromRow(semiRowB, "semi-b", "Semifinal")
    : {
        key: "semi-b",
        label: "Semifinal",
        week: roundWeeks[1],
        status: "tbd",
        top: teamSide(seedTeam(2), "#2 Seed"),
        bottom: placeholderSide("Winner of #3 vs #6"),
      };

  // --- Round 3: Championship + Money Game ---
  const champRow = rowsOf("Championship")[0];
  const championship: BracketGame = champRow
    ? gameFromRow(champRow, "championship", "Championship")
    : {
        key: "championship",
        label: "Championship",
        week: roundWeeks[2],
        status: "tbd",
        top: placeholderSide("Winner of #1 Seed Semifinal"),
        bottom: placeholderSide("Winner of #2 Seed Semifinal"),
      };

  const moneyRow = rowsOf("Money Game")[0];
  const moneyGame: BracketGame = moneyRow
    ? gameFromRow(moneyRow, "money-game", "Money Game")
    : {
        key: "money-game",
        label: "Money Game",
        week: roundWeeks[2],
        status: "tbd",
        top: placeholderSide("Loser of #1 Seed Semifinal"),
        bottom: placeholderSide("Loser of #2 Seed Semifinal"),
      };

  // --- Consolation Series (Wild Card losers, Rounds 2 + 3, two-game total) ---
  const consRows = rowsOf("Consolation").sort((a, b) => a.week - b.week);
  const consG1 = consRows.find((r) => r.week === roundWeeks[1]) ?? consRows[0];
  const consG2 =
    consRows.find((r) => r.week === roundWeeks[2] && r !== consG1) ??
    consRows.find((r) => r !== consG1);
  const g1Status: GameStatus = consG1 ? rowStatus(consG1) : "tbd";
  const g2Status: GameStatus = consG2 ? rowStatus(consG2) : "tbd";
  const consPair = consG1 ?? consG2;

  const scoreFor = (
    row: PlayoffMatchupRecord | undefined,
    status: GameStatus,
    managerId: number
  ): number | null => {
    if (!row || (status !== "final" && status !== "live")) return null;
    if (row.homeManagerId === managerId) return row.homeScore;
    if (row.awayManagerId === managerId) return row.awayScore;
    return null;
  };

  let consolationEntries: [ConsolationEntry, ConsolationEntry];
  if (consPair && consPair.homeManagerId !== null && consPair.awayManagerId !== null) {
    const ids = [consPair.homeManagerId, consPair.awayManagerId].sort(
      (a, b) => (getTeam(a)?.seed ?? 99) - (getTeam(b)?.seed ?? 99)
    );
    const raw = ids.map((id) => {
      const game1 = scoreFor(consG1, g1Status, id);
      const game2 = scoreFor(consG2, g2Status, id);
      const total =
        game1 === null && game2 === null ? null : (game1 ?? 0) + (game2 ?? 0);
      return { id, game1, game2, total };
    });
    const bothFinal = g1Status === "final" && g2Status === "final";
    const [a, b] = raw;
    const aAhead = a.total !== null && b.total !== null && a.total > b.total;
    const bAhead = a.total !== null && b.total !== null && b.total > a.total;
    consolationEntries = [
      {
        team: getTeam(a.id),
        placeholder: null,
        game1: a.game1,
        game2: a.game2,
        total: a.total,
        isWinner: bothFinal && aAhead,
        isLeader: !bothFinal && aAhead,
      },
      {
        team: getTeam(b.id),
        placeholder: null,
        game1: b.game1,
        game2: b.game2,
        total: b.total,
        isWinner: bothFinal && bAhead,
        isLeader: !bothFinal && bAhead,
      },
    ];
  } else {
    const blank = (placeholder: string): ConsolationEntry => ({
      team: null,
      placeholder,
      game1: null,
      game2: null,
      total: null,
      isWinner: false,
      isLeader: false,
    });
    consolationEntries = [blank("Loser of #4 vs #5"), blank("Loser of #3 vs #6")];
  }

  // --- Round Robin (non-playoff teams, 3 rounds) ---
  const rrRows = matchups.filter((m) =>
    (ROUND_ROBIN_MATCHUP_TYPES as readonly string[]).includes(m.matchupType ?? "")
  );
  const rrIds = new Set<number>();
  for (const r of rrRows) {
    if (r.homeManagerId !== null) rrIds.add(r.homeManagerId);
    if (r.awayManagerId !== null) rrIds.add(r.awayManagerId);
  }
  if (rrIds.size === 0) {
    for (const t of teamMap.values()) {
      if (t.seed !== null && t.seed >= 7) rrIds.add(t.managerId);
    }
  }
  const rrTeams = Array.from(rrIds)
    .map((id) => getTeam(id))
    .filter((t): t is BracketTeam => t !== null)
    .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));

  const rrGames: RoundRobinGame[] = rrRows
    .filter((r) => r.homeManagerId !== null && r.awayManagerId !== null)
    .map((r) => {
      const status = rowStatus(r);
      const showScores = status === "final" || status === "live";
      return {
        key: `rr-${r.id}`,
        round: Number.parseInt((r.matchupType ?? "1").charAt(0), 10) || 1,
        week: r.week,
        status,
        teamAId: r.homeManagerId as number,
        teamBId: r.awayManagerId as number,
        scoreA: showScores ? r.homeScore : null,
        scoreB: showScores ? r.awayScore : null,
      };
    })
    .sort((a, b) => a.round - b.round);

  const tally = new Map<number, Omit<RoundRobinStanding, "rank">>();
  for (const team of rrTeams) {
    tally.set(team.managerId, {
      team,
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    });
  }
  for (const g of rrGames) {
    if (g.status !== "final" || g.scoreA === null || g.scoreB === null) continue;
    const a = tally.get(g.teamAId);
    const b = tally.get(g.teamBId);
    if (a) {
      a.pointsFor += g.scoreA;
      a.pointsAgainst += g.scoreB;
      if (g.scoreA > g.scoreB) a.wins += 1;
      else if (g.scoreA < g.scoreB) a.losses += 1;
      else a.ties += 1;
    }
    if (b) {
      b.pointsFor += g.scoreB;
      b.pointsAgainst += g.scoreA;
      if (g.scoreB > g.scoreA) b.wins += 1;
      else if (g.scoreB < g.scoreA) b.losses += 1;
      else b.ties += 1;
    }
  }
  const rrStandings: RoundRobinStanding[] = Array.from(tally.values())
    .sort(
      (a, b) =>
        b.wins - a.wins ||
        b.pointsFor - a.pointsFor ||
        (a.team.seed ?? 99) - (b.team.seed ?? 99)
    )
    .map((s, idx) => ({ ...s, rank: idx + 1 }));

  const finalRrGames = rrGames.filter((g) => g.status === "final").length;
  const expectedRrGames = Math.floor(rrTeams.length / 2) * 3;

  // Pre-2026: list ESPN-default non-playoff games by week instead of a Round Robin board.
  const nonPlayoffWeeks: NonPlayoffWeek[] | null = hasRoundRobinFormat(seasonYear)
    ? null
    : roundWeeks
        .map((wk) => ({
          week: wk,
          games: rrRows
            .filter((r) => r.week === wk)
            .map((r) => gameFromRow(r, `non-playoff-${r.id}`, "Non-Playoff")),
        }))
        .filter((w) => w.games.length > 0);

  return {
    seasonYear,
    roundWeeks,
    isProjected,
    seedWeek,
    hasSeeds: teamMap.size > 0,
    exhibition,
    wildCardA,
    wildCardB,
    semiA,
    semiB,
    championship,
    moneyGame,
    consolation: {
      weeks: [roundWeeks[1], roundWeeks[2]],
      game1Status: g1Status,
      game2Status: g2Status,
      entries: consolationEntries,
    },
    roundRobin: hasRoundRobinFormat(seasonYear)
      ? {
          teams: rrTeams,
          standings: rrStandings,
          games: rrGames,
          weeks: roundWeeks,
          isComplete: expectedRrGames > 0 && finalRrGames >= expectedRrGames,
        }
      : null,
    nonPlayoffWeeks,
  };
}
