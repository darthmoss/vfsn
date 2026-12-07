/**
 * Data layer for the VFFL "Player Analysis" page (/vffl/players).
 *
 * Contract: ./player-analysis-types.ts (UI-facing DTOs).
 *
 * Sources:
 *  - vffl.vw_player_stats   (vfflVwPlayerStats)   — pivoted weekly stat line per player (1 row = 1 player-week).
 *      A row exists only when ESPN stat '210' (games played) = 1, so COUNT(rows) = games played.
 *      drop_rate (appended 2026-12-06) = 1 - rec / NULLIF(targets, 0)  (catch-rate proxy).
 *  - vffl.players           (vfflPlayers)         — name / position / current nfl_id.
 *  - vffl.nfl               (vfflNfl)             — NFL team abbrev.
 *  - vffl.player_stats      (vfflPlayerStats)     — raw team weekly volume for share denominators.
 *
 * Position codes: vffl.players.position already uses 'QB','RB','WR','TE','K','D/ST' (identical to
 * AnalysisPosition). Any other code (e.g. a stray 'CB') is excluded.
 *
 * NFL team: by product decision, the player's CURRENT team (vffl.players.nfl_id) is used for all
 * seasons, including team-share denominators.
 *
 * All aggregation (season / career rollups, rates, ranks, team-share denominators) runs in Postgres;
 * TS only renames columns to DTO keys and nulls out fields irrelevant to the player's position.
 *
 * Performance: vw_player_stats groups its pivot by p.nfl_id (2026-12-06 restructure), so an outer
 *   `nfl_id = X` filter pushes below both the share windows and the pivot aggregate. The bundle query
 *   therefore ALWAYS filters on the player's nfl_id (or `nfl_id IS NULL`) in addition to player_id.
 */
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type InferSelectModel, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { vfflNfl, vfflPlayerStats, vfflPlayers, vfflVwPlayerStats, vfflWeeklyPlayerStatus } from "@/db/schema";
import {
  ANALYSIS_POSITIONS,
  PLAYER_RANK_PAGE_SIZE,
  type AnalysisPosition,
  type PlayerRankRow,
  type PlayerRankingsResult,
  type PlayerSeasonStatRow,
  type PlayerStatLine,
  type PlayerStatsBundle,
  type PlayerWeeklyStatRow,
  type StatKey,
  type StatPointsMap,
  type WeekPlayStatus,
} from "./player-analysis-types";

// ---------------------------------------------------------------------------
// Raw row typings (Drizzle-inferred)
// ---------------------------------------------------------------------------
type PlayerRow = InferSelectModel<typeof vfflPlayers>;
type NflRow = InferSelectModel<typeof vfflNfl>;
type VwPlayerStatsRow = typeof vfflVwPlayerStats.$inferSelect;

/** Raw stat line as selected from SQL (column names mirror vw_player_stats where possible). */
type RawStatLine = {
  actualFpts: number | null;
  passAtt: VwPlayerStatsRow["passAtt"];
  passCmp: VwPlayerStatsRow["passCmp"];
  cmpPct: number | null;
  passYds: VwPlayerStatsRow["passYds"];
  passTd: VwPlayerStatsRow["passTd"];
  ydsPerPass: number | null;
  rushAtt: VwPlayerStatsRow["rushAtt"];
  rushYds: VwPlayerStatsRow["rushYds"];
  rushTd: VwPlayerStatsRow["rushTd"];
  ydsPerRush: number | null;
  rushShare: number | null;
  targets: VwPlayerStatsRow["targets"];
  rec: VwPlayerStatsRow["rec"];
  recYds: VwPlayerStatsRow["recYds"];
  recTd: VwPlayerStatsRow["recTd"];
  ydsPerRec: number | null;
  targetShare: number | null;
  dropRate: VwPlayerStatsRow["dropRate"];
  fgAtt: VwPlayerStatsRow["fgAtt"];
  fgMade: VwPlayerStatsRow["fgMade"];
  fgPct: number | null;
  fgYdsMade: VwPlayerStatsRow["fgYdsMade"];
  patMade: VwPlayerStatsRow["patMade"];
  ptsAgainst: VwPlayerStatsRow["ptsAgainst"];
  ydsAllowed: VwPlayerStatsRow["ydsAllowed"];
  fumblesForced: VwPlayerStatsRow["fumblesForced"];
  defInt: VwPlayerStatsRow["defInt"];
  defSacks: VwPlayerStatsRow["defSacks"];
  defTd: VwPlayerStatsRow["defTd"];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const isAnalysisPosition = (v: unknown): v is AnalysisPosition =>
  typeof v === "string" && (ANALYSIS_POSITIONS as readonly string[]).includes(v);

const num = (expr: SQL) => expr.mapWith(Number) as SQL<number | null>;

/** Escape LIKE wildcards in user input. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Stat keys relevant per position; every other key is returned as null. */
const ALWAYS: StatKey[] = ["actualFpts"];
const PASSING: StatKey[] = ["passAtt", "passComp", "compPct", "passYds", "passTds", "ydsPerPass"];
const RUSHING: StatKey[] = ["rushAtt", "rushYds", "rushTds", "ydsPerRush", "rushShare"];
const RECEIVING: StatKey[] = [
  "targets",
  "receptions",
  "recYds",
  "recTds",
  "ydsPerRec",
  "targetShare",
  "dropRate",
];
const KICKING: StatKey[] = ["fgAtt", "fgMade", "fgPct", "fgMadeYds", "patMade"];
const DEFENSE: StatKey[] = [
  "pointsAllowed",
  "yardsAllowed",
  "fumbles",
  "interceptions",
  "sacks",
  "defTds",
];
const RELEVANT_KEYS: Record<AnalysisPosition, ReadonlySet<StatKey>> = {
  QB: new Set([...ALWAYS, ...PASSING, ...RUSHING]),
  RB: new Set([...ALWAYS, ...RUSHING, ...RECEIVING]),
  WR: new Set([...ALWAYS, ...RUSHING, ...RECEIVING]),
  TE: new Set([...ALWAYS, ...RUSHING, ...RECEIVING]),
  K: new Set([...ALWAYS, ...KICKING]),
  "D/ST": new Set([...ALWAYS, ...DEFENSE]),
};

/** Paired `*_pts` columns on vffl.vw_player_stats keyed by PlayerStatLine StatKey. */
const PTS_COLUMNS = {
  passComp: "passCmpPts",
  passYds: "passYdsPts",
  passTds: "passTdPts",
  rushAtt: "rushAttPts",
  rushYds: "rushYdsPts",
  rushTds: "rushTdPts",
  receptions: "recPts",
  recYds: "recYdsPts",
  recTds: "recTdPts",
  fgAtt: "fgAttPts",
  fgMade: "fgMadePts",
  fgMadeYds: "fgYdsMadePts",
  patMade: "patMadePts",
  pointsAllowed: "ptsAgainstPts",
  yardsAllowed: "ydsAllowedPts",
  fumbles: "fumblesForcedPts",
  interceptions: "defIntPts",
  sacks: "defSacksPts",
  defTds: "defTdPts",
} as const satisfies Partial<Record<StatKey, keyof typeof vfflVwPlayerStats>>;

type PtsKey = keyof typeof PTS_COLUMNS;
type PtsAlias = `${PtsKey}Pts`;
const PTS_KEYS = Object.keys(PTS_COLUMNS) as PtsKey[];
const ptsAlias = (k: PtsKey): PtsAlias => `${k}Pts`;

function ptsFromPw(pw: object) {
  const rec = pw as Record<PtsAlias, unknown>;
  return Object.fromEntries(
    PTS_KEYS.map((k) => {
      const a = ptsAlias(k);
      return [a, rec[a] as SQL<number | null>];
    })
  ) as Record<PtsAlias, SQL<number | null>>;
}

function ptsSumFromPw(pw: object) {
  const rec = pw as Record<PtsAlias, unknown>;
  return Object.fromEntries(
    PTS_KEYS.map((k) => {
      const a = ptsAlias(k);
      return [a, num(sql`round(sum(${rec[a]})::numeric, 2)::float8`)];
    })
  ) as Record<PtsAlias, SQL<number | null>>;
}

function toPoints(
  row: Partial<Record<PtsAlias, number | null>> | undefined,
  pos: AnalysisPosition
): StatPointsMap {
  if (!row) return {};
  const keep = RELEVANT_KEYS[pos];
  const out: StatPointsMap = {};
  for (const k of PTS_KEYS) {
    if (!keep.has(k)) continue;
    const val = row[ptsAlias(k)];
    out[k] = val !== undefined && val !== null && Number.isFinite(val) ? val : null;
  }
  return out;
}

/** Rename raw SQL columns to the DTO and null-out fields irrelevant to the position. */
function toStatLine(r: RawStatLine, pos: AnalysisPosition): PlayerStatLine {
  const line: PlayerStatLine = {
    actualFpts: r.actualFpts,
    passAtt: r.passAtt,
    passComp: r.passCmp,
    compPct: r.cmpPct,
    passYds: r.passYds,
    passTds: r.passTd,
    ydsPerPass: r.ydsPerPass,
    rushAtt: r.rushAtt,
    rushYds: r.rushYds,
    rushTds: r.rushTd,
    ydsPerRush: r.ydsPerRush,
    rushShare: r.rushShare,
    targets: r.targets,
    receptions: r.rec,
    recYds: r.recYds,
    recTds: r.recTd,
    ydsPerRec: r.ydsPerRec,
    targetShare: r.targetShare,
    dropRate: r.dropRate, // 1 - rec/targets (weekly from vw_player_stats.drop_rate; rollups from summed totals)
    fgAtt: r.fgAtt,
    fgMade: r.fgMade,
    fgPct: r.fgPct,
    fgMadeYds: r.fgYdsMade, // ESPN stat_id '214' (FG yards made), exposed as vw_player_stats.fg_yds_made
    patMade: r.patMade,
    pointsAllowed: r.ptsAgainst,
    yardsAllowed: r.ydsAllowed,
    fumbles: r.fumblesForced, // defensiveForcedFumbles (same definition as Who Should I Start)
    interceptions: r.defInt,
    sacks: r.defSacks,
    defTds: r.defTd,
  };
  const keep = RELEVANT_KEYS[pos];
  for (const k of Object.keys(line) as StatKey[]) {
    if (!keep.has(k)) line[k] = null;
  }
  return line;
}

// ---------------------------------------------------------------------------
// getAnalysisSeasons
// ---------------------------------------------------------------------------

/**
 * Seasons with player stats, latest first (UI defaults to [0]).
 * Reads the base table (index player_stats_season_week_player_idx) rather than vw_player_stats:
 * an unfiltered scan of the view pivots every row. Every player_stats row has a players row, so the
 * season set is identical.
 */
export async function getAnalysisSeasons(): Promise<number[]> {
  const rows = await db
    .selectDistinct({ seasonYear: vfflPlayerStats.seasonYear })
    .from(vfflPlayerStats)
    .orderBy(desc(vfflPlayerStats.seasonYear));
  return rows.map((r) => r.seasonYear);
}

// ---------------------------------------------------------------------------
// getPlayerRankings
// ---------------------------------------------------------------------------

/**
 * Global player pool (rostered or not) at a position for a season, ranked by season actual FPTS.
 * Rank is computed before the search filter so it stays the overall rank.
 */
export async function getPlayerRankings(args: {
  pos: AnalysisPosition;
  season: number;
  q?: string;
  page?: number;
}): Promise<PlayerRankingsResult> {
  const pageSize = PLAYER_RANK_PAGE_SIZE;
  const page = Math.max(1, Math.floor(Number(args.page) || 1));
  const empty: PlayerRankingsResult = { rows: [], total: 0, page, pageSize, maxFpts: 0 };
  if (!isAnalysisPosition(args.pos) || !Number.isInteger(args.season)) return empty;

  const v = vfflVwPlayerStats;

  // 1 row per player-season with stable overall rank, all in SQL.
  const ranked = db.$with("ranked").as(
    db
      .select({
        playerId: v.playerId,
        playerName: sql<string>`max(${v.playerName})`.as("player_name"),
        nflTeam: sql<string | null>`max(${v.nflAbbrev})`.as("nfl_team"),
        nflLocation: sql<string | null>`max(${v.nflLocation})`.as("nfl_location"),
        nflName: sql<string | null>`max(${v.nflName})`.as("nfl_name"),
        actualFpts: sql<number>`round(coalesce(sum(${v.actualFpts}), 0)::numeric, 2)::float8`.as(
          "actual_fpts"
        ),
        rank: sql<number>`(row_number() over (
            order by coalesce(sum(${v.actualFpts}), 0) desc,
                     max(${v.playerName}) asc,
                     ${v.playerId} asc))::int`.as("rank"),
      })
      .from(v)
      .where(and(eq(v.seasonYear, args.season), eq(v.position, args.pos)))
      .groupBy(v.playerId)
  );

  const term = args.q?.trim();
  const search = term
    ? or(
        ilike(ranked.playerName, `%${escapeLike(term)}%`),
        ilike(ranked.nflTeam, `%${escapeLike(term)}%`),
        ilike(ranked.nflLocation, `%${escapeLike(term)}%`),
        ilike(ranked.nflName, `%${escapeLike(term)}%`)
      )
    : undefined;

  const [rows, [meta]] = await Promise.all([
    db
      .with(ranked)
      .select({
        rank: ranked.rank,
        playerId: ranked.playerId,
        playerName: ranked.playerName,
        nflTeam: ranked.nflTeam,
        actualFpts: ranked.actualFpts,
      })
      .from(ranked)
      .where(search)
      .orderBy(asc(ranked.rank))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .with(ranked)
      .select({
        total: sql<number>`(count(*) filter (where ${search ?? sql`true`}))::int`.mapWith(Number),
        // Bar-chart scale = actualFpts of the unfiltered #1 player.
        maxFpts: sql<number>`coalesce(max(${ranked.actualFpts}) filter (where ${ranked.rank} = 1), 0)::float8`.mapWith(
          Number
        ),
      })
      .from(ranked),
  ]);

  return {
    rows: rows.map(
      (r): PlayerRankRow => ({
        rank: Number(r.rank),
        playerId: String(r.playerId),
        playerName: r.playerName,
        nflTeam: r.nflTeam,
        position: args.pos,
        actualFpts: Number(r.actualFpts),
      })
    ),
    total: meta?.total ?? 0,
    page,
    pageSize,
    maxFpts: meta?.maxFpts ?? 0,
  };
}

// ---------------------------------------------------------------------------
// getPlayerStatsBundle
// ---------------------------------------------------------------------------

/**
 * Profile + career rollup + per-season rows (DESC) + weekly rows (season ASC, week ASC).
 *
 * Rates are fractions/ratios computed from summed totals with NULLIF guards (→ null on /0):
 *   compPct = cmp/att, ydsPerPass = passYds/passAtt, ydsPerRush = rushYds/rushAtt,
 *   ydsPerRec = recYds/rec, fgPct = fgMade/fgAtt, dropRate = 1 - rec/targets.
 * rushShare / targetShare = player total ÷ team total over the weeks the player appeared, where the
 *   team total is SUM over every player sharing the player's current nfl_id that week.
 * Season + career rows come from ONE grouped query (GROUPING SETS ((season), ())).
 */
export async function getPlayerStatsBundle(
  playerId: string,
  pos: AnalysisPosition
): Promise<PlayerStatsBundle | null> {
  const id = Number(playerId);
  if (!Number.isSafeInteger(id) || id === 0) return null; // D/ST ids are negative (e.g. -16026)

  const [player] = await db
    .select({
      id: vfflPlayers.id,
      name: vfflPlayers.name,
      position: vfflPlayers.position,
      nflId: vfflPlayers.nflId,
      nflAbbrev: vfflNfl.abbrev,
    })
    .from(vfflPlayers)
    .leftJoin(vfflNfl, eq(vfflNfl.id, vfflPlayers.nflId))
    .where(eq(vfflPlayers.id, id))
    .limit(1);
  if (!player) return null;

  const p: Pick<PlayerRow, "id" | "name" | "position" | "nflId"> & {
    nflAbbrev: NflRow["abbrev"] | null;
  } = player;
  // Prefer the DB position; fall back to the requested one only if the DB code is unmapped.
  const position: AnalysisPosition = isAnalysisPosition(p.position)
    ? p.position
    : isAnalysisPosition(pos)
      ? pos
      : "QB";

  const v = vfflVwPlayerStats;
  const ptsPwFields = Object.fromEntries(
    PTS_KEYS.map((k) => [ptsAlias(k), sql<number | null>`${v[PTS_COLUMNS[k]]}`.as(ptsAlias(k))])
  ) as Record<PtsAlias, SQL.Aliased<number | null>>;

  // Team-level weekly volume for share denominators (player's current NFL team), read from the raw
  // vffl.player_stats table (only the two stat_ids needed; ~50 ms).
  const teamVol = db.$with("team_vol").as(
    db
      .select({
        seasonYear: vfflPlayerStats.seasonYear,
        week: vfflPlayerStats.week,
        teamRushAtt: sql<number>`coalesce(sum(${vfflPlayerStats.statValue}) filter (where ${vfflPlayerStats.statId} = 'rushingAttempts'), 0)::real`.as(
          "team_rush_att"
        ),
        teamTargets: sql<number>`coalesce(sum(${vfflPlayerStats.statValue}) filter (where ${vfflPlayerStats.statId} = 'receivingTargets'), 0)::real`.as(
          "team_targets"
        ),
      })
      .from(vfflPlayerStats)
      .innerJoin(vfflPlayers, eq(vfflPlayers.id, vfflPlayerStats.playerId))
      .where(
        and(
          p.nflId !== null ? eq(vfflPlayers.nflId, p.nflId) : sql`false`,
          inArray(vfflPlayerStats.statId, ["rushingAttempts", "receivingTargets"])
        )
      )
      .groupBy(vfflPlayerStats.seasonYear, vfflPlayerStats.week)
  );

  // Base weekly rows for this player (1 row = 1 player-week).
  // NOTE: references `team_vol`; outer queries declare `.with(teamVol, pw)` in that order.
  const pw = db.$with("pw").as(
    db
      .select({
        // Unique aliases: Drizzle renders CTE columns unqualified.
        seasonYear: sql<number>`${v.seasonYear}`.as("pw_season"),
        week: sql<number>`${v.week}`.as("pw_week"),
        opponent: sql<string | null>`${v.opponentAbbrev}`.as("opponent"),
        actualFpts: sql<number | null>`${v.actualFpts}`.as("actual_fpts"),
        passAtt: sql<number | null>`${v.passAtt}`.as("pass_att"),
        passCmp: sql<number | null>`${v.passCmp}`.as("pass_cmp"),
        passYds: sql<number | null>`${v.passYds}`.as("pass_yds"),
        passTd: sql<number | null>`${v.passTd}`.as("pass_td"),
        rushAtt: sql<number | null>`${v.rushAtt}`.as("rush_att"),
        rushYds: sql<number | null>`${v.rushYds}`.as("rush_yds"),
        rushTd: sql<number | null>`${v.rushTd}`.as("rush_td"),
        targets: sql<number | null>`${v.targets}`.as("targets"),
        rec: sql<number | null>`${v.rec}`.as("rec"),
        recYds: sql<number | null>`${v.recYds}`.as("rec_yds"),
        recTd: sql<number | null>`${v.recTd}`.as("rec_td"),
        dropRate: sql<number | null>`${v.dropRate}`.as("drop_rate"),
        fgAtt: sql<number | null>`${v.fgAtt}`.as("fg_att"),
        fgMade: sql<number | null>`${v.fgMade}`.as("fg_made"),
        fgYdsMade: sql<number | null>`${v.fgYdsMade}`.as("fg_yds_made"),
        patMade: sql<number | null>`${v.patMade}`.as("pat_made"),
        ptsAgainst: sql<number | null>`${v.ptsAgainst}`.as("pts_against"),
        ydsAllowed: sql<number | null>`${v.ydsAllowed}`.as("yds_allowed"),
        fumblesForced: sql<number | null>`${v.fumblesForced}`.as("fumbles_forced"),
        defInt: sql<number | null>`${v.defInt}`.as("def_int"),
        defSacks: sql<number | null>`${v.defSacks}`.as("def_sacks"),
        defTd: sql<number | null>`${v.defTd}`.as("def_td"),
        teamRushAtt: sql<number | null>`${teamVol.teamRushAtt}`.as("team_rush_att"),
        teamTargets: sql<number | null>`${teamVol.teamTargets}`.as("team_targets"),
        ...ptsPwFields,
      })
      .from(v)
      .leftJoin(teamVol, and(eq(teamVol.seasonYear, v.seasonYear), eq(teamVol.week, v.week)))
      .where(
        and(
          eq(v.playerId, id),
          // REQUIRED for performance: nfl_id is a grouping/partition key of vw_player_stats, so this
          // qual is pushed below the pivot (view nfl_id = players.nfl_id, so it is lossless).
          p.nflId !== null ? eq(v.nflId, p.nflId) : isNull(v.nflId)
        )
      )
  );

  // Full week grid for every season the player appears in: weeks 1..max(week with stats) per season.
  // max(week) is an index-only lookup on player_stats_season_week_player_idx.
  const seasonMax = db
    .select({
      season: sql<number>`${pw.seasonYear}`.as("sm_season"),
      maxWeek: sql<number>`(select max(${vfflPlayerStats.week}) from ${vfflPlayerStats} where ${vfflPlayerStats.seasonYear} = ${pw.seasonYear})`.as(
        "sm_max_week"
      ),
    })
    .from(pw)
    .groupBy(pw.seasonYear)
    .as("season_max");
  const grid = db.$with("grid").as(
    db
      .select({
        season: sql<number>`${seasonMax.season}`.as("g_season"),
        week: sql<number>`gs.wk`.as("g_week"),
      })
      .from(seasonMax)
      .innerJoin(sql`generate_series(1, ${seasonMax.maxWeek}) as gs(wk)`, sql`true`)
  );

  const wps = vfflWeeklyPlayerStatus;
  // Bye = the player's (current) NFL team has no game that week. Every game row in player_stats
  // carries opponent_id, so "some row has opponent_id = team" <=> the team played (verified: identical
  // to D/ST appearances for all 1,894 team-weeks). Undetectable when the player has no nfl_id.
  const isBye =
    p.nflId !== null
      ? sql`not exists (select 1 from ${vfflPlayerStats} b where b.season_year = ${grid.season} and b.week = ${grid.week} and b.opponent_id = ${p.nflId})`
      : sql`false`;
  // Opponent for missed (non-bye) weeks: the D/ST whose stat row lists our team as its opponent.
  const missedOpponent =
    p.nflId !== null
      ? sql`(select n.abbrev from ${vfflPlayerStats} o join vffl.players op on op.id = o.player_id join vffl.nfl n on n.id = op.nfl_id
             where o.season_year = ${grid.season} and o.week = ${grid.week} and o.opponent_id = ${p.nflId} and op.position = 'D/ST' limit 1)`
      : sql`null`;
  // weekly_player_status: is_injured is only true for OUT / INJURY_RESERVE; a missed game while
  // QUESTIONABLE / DOUBTFUL / DAY_TO_DAY is also treated as injury.
  const injuredStatus = sql`(${wps.isInjured} or ${wps.injuryStatus} in ('OUT', 'INJURY_RESERVE', 'DOUBTFUL', 'QUESTIONABLE', 'DAY_TO_DAY'))`;

  const [weeklyRaw, rollupRaw] = await Promise.all([
    db
      .with(teamVol, pw, grid)
      .select({
        seasonYear: grid.season,
        week: grid.week,
        status: sql<WeekPlayStatus>`case
            when ${pw.week} is not null then 'played'
            when ${isBye} then 'bye'
            when ${injuredStatus} then 'injured'
            else 'dnp' end`,
        // Raw status for missed, non-bye weeks when it is not a healthy value (e.g. OUT, IR, SUSPENSION).
        injuryStatus: sql<string | null>`case
            when ${pw.week} is null and not (${isBye})
             and ${wps.injuryStatus} not in ('ACTIVE', 'NORMAL', '{}') then ${wps.injuryStatus}
            end`,
        opponent: sql<string | null>`case
            when ${pw.week} is not null then ${pw.opponent}
            when not (${isBye}) then ${missedOpponent}
            end`,
        actualFpts: pw.actualFpts,
        passAtt: pw.passAtt,
        passCmp: pw.passCmp,
        cmpPct: num(sql`${pw.passCmp} / nullif(${pw.passAtt}, 0)`),
        passYds: pw.passYds,
        passTd: pw.passTd,
        ydsPerPass: num(sql`${pw.passYds} / nullif(${pw.passAtt}, 0)`),
        rushAtt: pw.rushAtt,
        rushYds: pw.rushYds,
        rushTd: pw.rushTd,
        ydsPerRush: num(sql`${pw.rushYds} / nullif(${pw.rushAtt}, 0)`),
        rushShare: num(sql`${pw.rushAtt} / nullif(${pw.teamRushAtt}, 0)`),
        targets: pw.targets,
        rec: pw.rec,
        recYds: pw.recYds,
        recTd: pw.recTd,
        ydsPerRec: num(sql`${pw.recYds} / nullif(${pw.rec}, 0)`),
        targetShare: num(sql`${pw.targets} / nullif(${pw.teamTargets}, 0)`),
        dropRate: pw.dropRate,
        fgAtt: pw.fgAtt,
        fgMade: pw.fgMade,
        fgPct: num(sql`${pw.fgMade} / nullif(${pw.fgAtt}, 0)`),
        fgYdsMade: pw.fgYdsMade,
        patMade: pw.patMade,
        ptsAgainst: pw.ptsAgainst,
        ydsAllowed: pw.ydsAllowed,
        fumblesForced: pw.fumblesForced,
        defInt: pw.defInt,
        defSacks: pw.defSacks,
        defTd: pw.defTd,
        ...ptsFromPw(pw),
      })
      .from(grid)
      .leftJoin(pw, and(eq(pw.seasonYear, grid.season), eq(pw.week, grid.week)))
      .leftJoin(
        wps,
        and(eq(wps.seasonYear, grid.season), eq(wps.week, grid.week), eq(wps.playerId, id))
      )
      .orderBy(asc(grid.season), asc(grid.week)),
    // Season rows + career row (season_year NULL) in one pass. All rates from summed totals.
    db
      .with(teamVol, pw)
      .select({
        seasonYear: sql<number | null>`${pw.seasonYear}`,
        isCareer: sql<boolean>`grouping(${pw.seasonYear}) = 1`,
        gamesPlayed: sql<number>`count(*)::int`.mapWith(Number),
        actualFpts: num(sql`round(sum(${pw.actualFpts})::numeric, 2)::float8`),
        passAtt: num(sql`sum(${pw.passAtt})`),
        passCmp: num(sql`sum(${pw.passCmp})`),
        cmpPct: num(sql`sum(${pw.passCmp}) / nullif(sum(${pw.passAtt}), 0)`),
        passYds: num(sql`sum(${pw.passYds})`),
        passTd: num(sql`sum(${pw.passTd})`),
        ydsPerPass: num(sql`sum(${pw.passYds}) / nullif(sum(${pw.passAtt}), 0)`),
        rushAtt: num(sql`sum(${pw.rushAtt})`),
        rushYds: num(sql`sum(${pw.rushYds})`),
        rushTd: num(sql`sum(${pw.rushTd})`),
        ydsPerRush: num(sql`sum(${pw.rushYds}) / nullif(sum(${pw.rushAtt}), 0)`),
        rushShare: num(sql`sum(${pw.rushAtt}) / nullif(sum(${pw.teamRushAtt}), 0)`),
        targets: num(sql`sum(${pw.targets})`),
        rec: num(sql`sum(${pw.rec})`),
        recYds: num(sql`sum(${pw.recYds})`),
        recTd: num(sql`sum(${pw.recTd})`),
        ydsPerRec: num(sql`sum(${pw.recYds}) / nullif(sum(${pw.rec}), 0)`),
        targetShare: num(sql`sum(${pw.targets}) / nullif(sum(${pw.teamTargets}), 0)`),
        dropRate: num(sql`1 - sum(${pw.rec}) / nullif(sum(${pw.targets}), 0)`),
        fgAtt: num(sql`sum(${pw.fgAtt})`),
        fgMade: num(sql`sum(${pw.fgMade})`),
        fgPct: num(sql`sum(${pw.fgMade}) / nullif(sum(${pw.fgAtt}), 0)`),
        fgYdsMade: num(sql`sum(${pw.fgYdsMade})`),
        patMade: num(sql`sum(${pw.patMade})`),
        ptsAgainst: num(sql`sum(${pw.ptsAgainst})`),
        ydsAllowed: num(sql`sum(${pw.ydsAllowed})`),
        fumblesForced: num(sql`sum(${pw.fumblesForced})`),
        defInt: num(sql`sum(${pw.defInt})`),
        defSacks: num(sql`sum(${pw.defSacks})`),
        defTd: num(sql`sum(${pw.defTd})`),
        ...ptsSumFromPw(pw),
      })
      .from(pw)
      .groupBy(sql`grouping sets ((${pw.seasonYear}), ())`)
      .orderBy(sql`${pw.seasonYear} desc nulls first`),
  ]);

  const careerRow = rollupRaw.find((r) => r.isCareer);
  const seasonRows = rollupRaw.filter((r) => !r.isCareer);

  return {
    profile: {
      playerId: String(p.id),
      playerName: p.name,
      position,
      nflTeam: p.nflAbbrev ?? null,
    },
    career: {
      ...toStatLine(careerRow as RawStatLine, position),
      gamesPlayed: careerRow?.gamesPlayed ?? 0,
      points: toPoints(careerRow, position),
    },
    seasons: seasonRows.map(
      (r): PlayerSeasonStatRow => ({
        ...toStatLine(r as RawStatLine, position),
        season: Number(r.seasonYear),
        gamesPlayed: r.gamesPlayed ?? 0,
        points: toPoints(r, position),
      })
    ),
    // Missed weeks (status !== "played") have no pw row, so every stat field is already null.
    weekly: weeklyRaw.map(
      (r): PlayerWeeklyStatRow => ({
        ...toStatLine(r as RawStatLine, position),
        season: Number(r.seasonYear),
        week: Number(r.week),
        opponent: r.opponent ?? null,
        status: r.status,
        injuryStatus: r.injuryStatus ?? null,
        // Missed weeks: every *_pts is null (no pw row).
        points: toPoints(r, position),
      })
    ),
  };
}
