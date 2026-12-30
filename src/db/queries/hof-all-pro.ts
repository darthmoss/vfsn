/**
 * Server-side database queries for the VFFL Hall of Fame: All-Pro Teams page
 * (`/vffl/hof/all-pro`).
 *
 * Backing SQL views: src/db/sql/hof_all_pro_views.sql
 *   - vffl.vw_all_pro_all_time
 *   - vffl.vw_all_pro_season
 */

import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { vfflVwAllProAllTime, vfflVwAllProSeason } from "@/db/schema";

export type AllProAggMode = "total" | "avg";
export type AllProPosition = "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";
export type AllProSlotLabel = "QB" | "RB" | "WR" | "TE" | "FLEX" | "D/ST" | "K";

const VALID_POSITIONS = new Set<string>(["QB", "RB", "WR", "TE", "D/ST", "K"]);
const VALID_SLOT_LABELS = new Set<string>([
  "QB",
  "RB",
  "WR",
  "TE",
  "FLEX",
  "D/ST",
  "K",
]);

export interface AllProPlayerRow {
  playerId: number;
  playerName: string;
  position: AllProPosition;
  nflAbbrev: string;
  gp: number;
  posRank: number;
  allProTeam: 1 | 2;
  slotLabel: AllProSlotLabel;
  slotOrder: number;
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

type RawAllProAllTimeRow = typeof vfflVwAllProAllTime.$inferSelect;
type RawAllProSeasonRow = typeof vfflVwAllProSeason.$inferSelect;

function toNum(val: number | null | undefined): number {
  return val !== null && val !== undefined && Number.isFinite(Number(val))
    ? Number(val)
    : 0;
}

function normalizeAllProRow(
  raw: RawAllProAllTimeRow | RawAllProSeasonRow
): AllProPlayerRow | null {
  if (
    raw.playerId === null ||
    raw.playerId === undefined ||
    !raw.playerName ||
    !raw.position ||
    !VALID_POSITIONS.has(raw.position) ||
    (raw.allProTeam !== 1 && raw.allProTeam !== 2)
  ) {
    return null;
  }

  const position = raw.position as AllProPosition;
  const rawSlot = raw.slotLabel ?? position;
  const slotLabel: AllProSlotLabel = VALID_SLOT_LABELS.has(rawSlot)
    ? (rawSlot as AllProSlotLabel)
    : position;

  const row: AllProPlayerRow = {
    playerId: Number(raw.playerId),
    playerName: raw.playerName,
    position,
    nflAbbrev: raw.nflAbbrev ?? "",
    gp: toNum(raw.gp),
    posRank: toNum(raw.posRank),
    allProTeam: raw.allProTeam,
    slotLabel,
    slotOrder: toNum(raw.slotOrder),
    actualFpts: toNum(raw.actualFpts),
    projFpts: toNum(raw.projFpts),
    passCmp: toNum(raw.passCmp),
    passAtt: toNum(raw.passAtt),
    passYds: toNum(raw.passYds),
    passTd: toNum(raw.passTd),
    rushYds: toNum(raw.rushYds),
    rushTd: toNum(raw.rushTd),
    rec: toNum(raw.rec),
    targets: toNum(raw.targets),
    recYds: toNum(raw.recYds),
    recTd: toNum(raw.recTd),
    ptsAgainst: toNum(raw.ptsAgainst),
    ydsAllowed: toNum(raw.ydsAllowed),
    defSacks: toNum(raw.defSacks),
    defInt: toNum(raw.defInt),
    fumblesForced: toNum(raw.fumblesForced),
    fgMade: toNum(raw.fgMade),
    fgAtt: toNum(raw.fgAtt),
    fgYdsMade: toNum(raw.fgYdsMade),
    patMade: toNum(raw.patMade),
  };

  if ("seasonYear" in raw && raw.seasonYear !== null && raw.seasonYear !== undefined) {
    row.seasonYear = Number(raw.seasonYear);
  }
  if ("aggMode" in raw && (raw.aggMode === "total" || raw.aggMode === "avg")) {
    row.aggMode = raw.aggMode;
  }

  return row;
}

function sortBySlotOrder(a: AllProPlayerRow, b: AllProPlayerRow): number {
  return a.slotOrder - b.slotOrder;
}

export async function getAllProPageData(
  requestedSeason?: number,
  agg: AllProAggMode = "avg"
): Promise<AllProPageData> {
  const safeAgg: AllProAggMode = agg === "total" ? "total" : "avg";

  const [rawAllTimeRows, rawSeasonRows] = await Promise.all([
    db
      .select()
      .from(vfflVwAllProAllTime)
      .orderBy(
        asc(vfflVwAllProAllTime.allProTeam),
        asc(vfflVwAllProAllTime.slotOrder)
      ),
    db
      .select()
      .from(vfflVwAllProSeason)
      .where(eq(vfflVwAllProSeason.aggMode, safeAgg))
      .orderBy(
        desc(vfflVwAllProSeason.seasonYear),
        asc(vfflVwAllProSeason.allProTeam),
        asc(vfflVwAllProSeason.slotOrder)
      ),
  ]);

  const allTimeFirstTeam: AllProPlayerRow[] = [];
  const allTimeSecondTeam: AllProPlayerRow[] = [];

  for (const raw of rawAllTimeRows) {
    const row = normalizeAllProRow(raw);
    if (!row) continue;
    if (row.allProTeam === 1) {
      allTimeFirstTeam.push(row);
    } else {
      allTimeSecondTeam.push(row);
    }
  }

  allTimeFirstTeam.sort(sortBySlotOrder);
  allTimeSecondTeam.sort(sortBySlotOrder);

  const seasonSet = new Set<number>();
  for (const raw of rawSeasonRows) {
    if (raw.seasonYear !== null && raw.seasonYear !== undefined) {
      seasonSet.add(Number(raw.seasonYear));
    }
  }

  const availableSeasons = Array.from(seasonSet).sort((a, b) => b - a);
  const selectedSeason =
    requestedSeason !== undefined && seasonSet.has(requestedSeason)
      ? requestedSeason
      : (availableSeasons[0] ?? null);

  const seasonFirstTeam: AllProPlayerRow[] = [];
  const seasonSecondTeam: AllProPlayerRow[] = [];

  if (selectedSeason !== null) {
    for (const raw of rawSeasonRows) {
      if (raw.seasonYear !== selectedSeason) continue;
      const row = normalizeAllProRow(raw);
      if (!row) continue;
      if (row.allProTeam === 1) {
        seasonFirstTeam.push(row);
      } else {
        seasonSecondTeam.push(row);
      }
    }
  }

  seasonFirstTeam.sort(sortBySlotOrder);
  seasonSecondTeam.sort(sortBySlotOrder);

  return {
    availableSeasons,
    selectedSeason,
    agg: safeAgg,
    allTimeFirstTeam,
    allTimeSecondTeam,
    seasonFirstTeam,
    seasonSecondTeam,
  };
}
