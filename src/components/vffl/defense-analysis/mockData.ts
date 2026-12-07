import type { DefenseAnalysisRow } from "./types";

// -----------------------------------------------------------------------------
// Defense Analysis — Typed Mock Dataset (Temporary Fallback Before DB Wiring)
// -----------------------------------------------------------------------------
// Matches the exact Shared Data Contract for `vffl.vw_defense_analysis`.

const NFL_TEAMS: readonly { id: number; abbrev: string; name: string }[] = [
  { id: 1, abbrev: "DEN", name: "Denver Broncos" },
  { id: 2, abbrev: "PHI", name: "Philadelphia Eagles" },
  { id: 3, abbrev: "MIN", name: "Minnesota Vikings" },
  { id: 4, abbrev: "KC", name: "Kansas City Chiefs" },
  { id: 5, abbrev: "LAC", name: "Los Angeles Chargers" },
  { id: 6, abbrev: "BAL", name: "Baltimore Ravens" },
  { id: 7, abbrev: "PIT", name: "Pittsburgh Steelers" },
  { id: 8, abbrev: "HOU", name: "Houston Texans" },
  { id: 9, abbrev: "GB", name: "Green Bay Packers" },
  { id: 10, abbrev: "DET", name: "Detroit Lions" },
  { id: 11, abbrev: "BUF", name: "Buffalo Bills" },
  { id: 12, abbrev: "CHI", name: "Chicago Bears" },
  { id: 13, abbrev: "SEA", name: "Seattle Seahawks" },
  { id: 14, abbrev: "SF", name: "San Francisco 49ers" },
  { id: 15, abbrev: "NYJ", name: "New York Jets" },
  { id: 16, abbrev: "LAR", name: "Los Angeles Rams" },
  { id: 17, abbrev: "MIA", name: "Miami Dolphins" },
  { id: 18, abbrev: "ARI", name: "Arizona Cardinals" },
  { id: 19, abbrev: "CLE", name: "Cleveland Browns" },
  { id: 20, abbrev: "WAS", name: "Washington Commanders" },
  { id: 21, abbrev: "TB", name: "Tampa Bay Buccaneers" },
  { id: 22, abbrev: "IND", name: "Indianapolis Colts" },
  { id: 23, abbrev: "ATL", name: "Atlanta Falcons" },
  { id: 24, abbrev: "NO", name: "New Orleans Saints" },
  { id: 25, abbrev: "NYG", name: "New York Giants" },
  { id: 26, abbrev: "TEN", name: "Tennessee Titans" },
  { id: 27, abbrev: "LV", name: "Las Vegas Raiders" },
  { id: 28, abbrev: "NE", name: "New England Patriots" },
  { id: 29, abbrev: "CIN", name: "Cincinnati Bengals" },
  { id: 30, abbrev: "DAL", name: "Dallas Cowboys" },
  { id: 31, abbrev: "JAX", name: "Jacksonville Jaguars" },
  { id: 32, abbrev: "CAR", name: "Carolina Panthers" },
];

const BASE_AVG = {
  qb: 17.85,
  rb: 22.4,
  wr: 31.6,
  te: 11.45,
  k: 8.35,
  dst: 7.55,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Deterministic pseudo-random offset so each position has an independent spread. */
function seededOffset(seed: number, range: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = x - Math.floor(x); // [0, 1)
  return (frac * 2 - 1) * range;
}

function buildMockSeason(seasonYear: number): DefenseAnalysisRow[] {
  const gamesPlayed = 17;
  const yearShift = seasonYear === 2025 ? 0 : 7;

  return NFL_TEAMS.map((team, idx) => {
    // Spread teams from tough (~ -12) to easy (~ +12) overall, with distinct positional strengths
    const rankFactor = (idx / (NFL_TEAMS.length - 1)) * 2 - 1; // -1 to +1
    const baseSeed = team.id * 17 + yearShift * 31;

    const pvoQb = round2(rankFactor * 2.6 + seededOffset(baseSeed + 1, 2.2));
    const pvoRb = round2(rankFactor * 3.1 + seededOffset(baseSeed + 2, 2.8));
    const pvoWr = round2(rankFactor * 3.6 + seededOffset(baseSeed + 3, 3.1));
    const pvoTe = round2(rankFactor * 1.6 + seededOffset(baseSeed + 4, 1.8));
    const pvoK = round2(rankFactor * 0.9 + seededOffset(baseSeed + 5, 1.3));
    const pvoDst = round2(rankFactor * 1.4 + seededOffset(baseSeed + 6, 1.9));
    const pvoTotal = round2(pvoQb + pvoRb + pvoWr + pvoTe + pvoK + pvoDst);

    const fptsAvgQb = round2(Math.max(8, BASE_AVG.qb + pvoQb));
    const fptsAvgRb = round2(Math.max(10, BASE_AVG.rb + pvoRb));
    const fptsAvgWr = round2(Math.max(15, BASE_AVG.wr + pvoWr));
    const fptsAvgTe = round2(Math.max(4, BASE_AVG.te + pvoTe));
    const fptsAvgK = round2(Math.max(3, BASE_AVG.k + pvoK));
    const fptsAvgDst = round2(Math.max(1, BASE_AVG.dst + pvoDst));
    const fptsAvgTotal = round2(
      fptsAvgQb + fptsAvgRb + fptsAvgWr + fptsAvgTe + fptsAvgK + fptsAvgDst
    );

    return {
      seasonYear,
      nflId: team.id,
      nflAbbrev: team.abbrev,
      nflName: team.name,
      gamesPlayed,

      pvoTotal,
      pvoQb,
      pvoRb,
      pvoWr,
      pvoTe,
      pvoK,
      pvoDst,

      fptsTotal: round2(fptsAvgTotal * gamesPlayed),
      fptsTotalQb: round2(fptsAvgQb * gamesPlayed),
      fptsTotalRb: round2(fptsAvgRb * gamesPlayed),
      fptsTotalWr: round2(fptsAvgWr * gamesPlayed),
      fptsTotalTe: round2(fptsAvgTe * gamesPlayed),
      fptsTotalK: round2(fptsAvgK * gamesPlayed),
      fptsTotalDst: round2(fptsAvgDst * gamesPlayed),

      fptsAvgTotal,
      fptsAvgQb,
      fptsAvgRb,
      fptsAvgWr,
      fptsAvgTe,
      fptsAvgK,
      fptsAvgDst,
    };
  });
}

export const MOCK_DEFENSE_SEASONS: readonly number[] = [2025, 2024];

export function getMockDefenseAnalysis(seasonYear: number): DefenseAnalysisRow[] {
  return buildMockSeason(seasonYear);
}
