export type AllProAggMode = "total" | "avg";
export type AllProPosition = "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";
export type AllProSlotLabel = "QB" | "RB" | "WR" | "TE" | "FLEX" | "D/ST" | "K";

export interface AllProPlayerRow {
  playerId: number;
  playerName: string;
  position: AllProPosition | (string & {});
  nflAbbrev: string;
  gp: number;
  posRank: number;
  allProTeam: 1 | 2;
  slotLabel: AllProSlotLabel | (string & {});
  slotOrder: number; // 1=QB, 2=RB, 3=WR, 4=TE, 5-8=FLEX, 9=D/ST, 10=K
  actualFpts: number;
  projFpts: number;
  passCmp: number;
  passAtt: number;
  passYds: number;
  passTd: number;
  rushYds: number;
  rushTd: number;
  rec: number;
  targets: number;
  recYds: number;
  recTd: number;
  ptsAgainst: number;
  ydsAllowed: number;
  defSacks: number;
  defInt: number;
  fumblesForced: number;
  fgMade: number;
  fgAtt: number;
  fgYdsMade: number;
  patMade: number;
  seasonYear?: number;
  aggMode?: AllProAggMode;
}

export interface AllProPageData {
  availableSeasons: number[];
  selectedSeason: number | null;
  agg: AllProAggMode;
  allTimeFirstTeam: AllProPlayerRow[];
  allTimeSecondTeam: AllProPlayerRow[];
  seasonFirstTeam: AllProPlayerRow[];
  seasonSecondTeam: AllProPlayerRow[];
}

export const ALL_PRO_AGG_OPTIONS: ReadonlyArray<{
  value: AllProAggMode;
  label: string;
}> = [
  { value: "total", label: "Total" },
  { value: "avg", label: "Avg" },
];

export interface ParsedAllProSearchParams {
  requestedSeason?: number;
  agg: AllProAggMode;
}

function firstParam(value?: string | string[]): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseAllProSearchParams(params: {
  season?: string | string[];
  agg?: string | string[];
}): ParsedAllProSearchParams {
  const rawSeason = firstParam(params.season);
  const parsedSeason = rawSeason ? Number.parseInt(rawSeason, 10) : NaN;
  const requestedSeason =
    Number.isInteger(parsedSeason) && parsedSeason >= 2000 && parsedSeason <= 2100
      ? parsedSeason
      : undefined;

  const rawAgg = firstParam(params.agg)?.toLowerCase();
  const agg: AllProAggMode = rawAgg === "total" ? "total" : "avg";

  return { requestedSeason, agg };
}
