import type { TeamPlayerWeeklyRow } from "./mockData";

// -----------------------------------------------------------------------------
// Position Canonical Order & RSC Payload Pruning
// -----------------------------------------------------------------------------
export const CANONICAL_POSITIONS = [
  "QB",
  "RB",
  "WR",
  "TE",
  "K",
  "D/ST",
] as const;

export type CanonicalPosition = (typeof CANONICAL_POSITIONS)[number];

export function normalizePosition(raw: string | null | undefined): CanonicalPosition {
  const upper = (raw ?? "").trim().toUpperCase();
  if (upper === "QB") return "QB";
  if (upper === "RB") return "RB";
  if (upper === "WR") return "WR";
  if (upper === "TE") return "TE";
  if (upper === "K") return "K";
  return "D/ST";
}

export const PLAYER_WEEKLY_BASE_KEYS = [
  "week",
  "playerId",
  "playerName",
  "position",
  "nflAbbrev",
  "opponentAbbrev",
  "slotPosition",
  "isStarter",
  "isActiveGame",
  "actualFpts",
  "projFpts",
  "fptsDiff",
] as const;

type BaseWeeklyKey = (typeof PLAYER_WEEKLY_BASE_KEYS)[number];

type NumericWeeklyKey = {
  [K in keyof TeamPlayerWeeklyRow]-?: TeamPlayerWeeklyRow[K] extends number | null
    ? K
    : never;
}[keyof TeamPlayerWeeklyRow];

export type PlayerStatNumericKey = Exclude<
  NumericWeeklyKey,
  "seasonYear" | "leagueId" | "managerId" | "week" | "playerId" | "nflId" | "opponentId"
>;

export type PrunedPlayerWeeklyRow = Pick<TeamPlayerWeeklyRow, BaseWeeklyKey> &
  Partial<Pick<TeamPlayerWeeklyRow, Exclude<PlayerStatNumericKey, "actualFpts" | "projFpts" | "fptsDiff">>>;

const QB_STAT_KEYS: PlayerStatNumericKey[] = [
  "passCmp", "passAtt", "cmpPct", "passYds", "avgPassYds", "passTd",
  "rushAtt", "rushYds", "avgRushYds", "rushTd", "rushShare",
  "passCmpPts", "passYdsPts", "passTdPts", "rushAttPts", "rushYdsPts", "rushTdPts",
];

const FLEX_STAT_KEYS: PlayerStatNumericKey[] = [
  "rushAtt", "rushYds", "avgRushYds", "rushTd", "rushShare",
  "rec", "targets", "catchPct", "dropRate", "targetShare", "recYds", "avgRecYds", "recTd",
  "rushAttPts", "rushYdsPts", "rushTdPts", "recPts", "recYdsPts", "recTdPts",
];

const K_STAT_KEYS: PlayerStatNumericKey[] = [
  "fgAtt", "fgMade", "fgYdsMade", "patMade",
  "fgAttPts", "fgMadePts", "fgYdsMadePts", "patMadePts",
];

const DST_STAT_KEYS: PlayerStatNumericKey[] = [
  "ptsAgainst", "ydsAllowed", "fumblesForced", "defInt", "defSacks", "defTd",
  "ptsAgainstPts", "ydsAllowedPts", "fumblesForcedPts", "defIntPts", "defSacksPts", "defTdPts",
];

function keysForPosition(pos: CanonicalPosition): PlayerStatNumericKey[] {
  if (pos === "QB") return QB_STAT_KEYS;
  if (pos === "RB" || pos === "WR" || pos === "TE") return FLEX_STAT_KEYS;
  if (pos === "K") return K_STAT_KEYS;
  return DST_STAT_KEYS;
}

/** Strips unused position stat columns on the server to keep the RSC payload tiny (~5 KB gzipped). */
export function prunePlayerWeeklyRows(
  rows: TeamPlayerWeeklyRow[]
): PrunedPlayerWeeklyRow[] {
  return rows.map((r) => {
    const pos = normalizePosition(r.position);
    const out: Record<string, unknown> = {};
    for (const bk of PLAYER_WEEKLY_BASE_KEYS) {
      out[bk] = r[bk];
    }
    for (const sk of keysForPosition(pos)) {
      if (r[sk] !== null && r[sk] !== undefined) {
        out[sk] = r[sk];
      }
    }
    return out as PrunedPlayerWeeklyRow;
  });
}

// -----------------------------------------------------------------------------
// Highlight Metric Pill Definitions (Matching Spec Labels Word-for-Word)
// -----------------------------------------------------------------------------
export type HighlightStatFormat = "count" | "decimal" | "pct" | "points";

export interface HighlightExtraDef {
  label: string;
  num: PlayerStatNumericKey;
  den?: PlayerStatNumericKey;
  format: HighlightStatFormat;
}

export interface HighlightMetricDef {
  key: string;
  label: string;
  /** `dual-fpts` renders Actual FPTS + Projected FPTS dual-line chart & scoring summary. */
  kind: "dual-fpts" | "single";
  value?: PlayerStatNumericKey;
  /** Optional secondary comparison series plotted on the weekly line chart (e.g. Targets alongside Rec). */
  secondary?: { key: PlayerStatNumericKey; label: string };
  points?: PlayerStatNumericKey;
  mode?: "sum" | "rate";
  rate?:
    | { type: "ratio"; num: PlayerStatNumericKey; den: PlayerStatNumericKey }
    | { type: "drop-rate" };
  format: HighlightStatFormat;
  lowerIsBetter?: boolean;
  extras?: HighlightExtraDef[];
}

export const DEFAULT_METRIC_KEY = "actual-vs-proj";

const ACTUAL_VS_PROJ_DEF: HighlightMetricDef = {
  key: DEFAULT_METRIC_KEY,
  label: "Act v Proj",
  kind: "dual-fpts",
  format: "points",
};

const RUSH_METRIC_DEFS: HighlightMetricDef[] = [
  {
    key: "rush-att",
    label: "Rush Att",
    kind: "single",
    value: "rushAtt",
    points: "rushAttPts",
    mode: "sum",
    format: "count",
  },
  {
    key: "rush-yds",
    label: "Rush Yds",
    kind: "single",
    value: "rushYds",
    points: "rushYdsPts",
    mode: "sum",
    format: "count",
  },
  {
    key: "rush-td",
    label: "Rush TDs",
    kind: "single",
    value: "rushTd",
    points: "rushTdPts",
    mode: "sum",
    format: "count",
  },
  {
    key: "yds-per-rush",
    label: "Yds / Rush",
    kind: "single",
    value: "avgRushYds",
    mode: "rate",
    rate: { type: "ratio", num: "rushYds", den: "rushAtt" },
    format: "decimal",
  },
  {
    key: "rush-share",
    label: "Rush Share",
    kind: "single",
    value: "rushShare",
    mode: "rate",
    format: "pct",
  },
];

const FLEX_METRIC_DEFS: HighlightMetricDef[] = [
  ACTUAL_VS_PROJ_DEF,
  ...RUSH_METRIC_DEFS,
  {
    key: "receptions",
    label: "Rec",
    kind: "single",
    value: "rec",
    secondary: { key: "targets", label: "Targets" },
    points: "recPts",
    mode: "sum",
    format: "count",
    extras: [
      { label: "TGT", num: "targets", format: "count" },
      { label: "CATCH %", num: "rec", den: "targets", format: "pct" },
    ],
  },
  {
    key: "rec-yds",
    label: "Rec Yds",
    kind: "single",
    value: "recYds",
    points: "recYdsPts",
    mode: "sum",
    format: "count",
  },
  {
    key: "rec-td",
    label: "Rec TDs",
    kind: "single",
    value: "recTd",
    points: "recTdPts",
    mode: "sum",
    format: "count",
  },
  {
    key: "yds-per-rec",
    label: "Yds / Rec",
    kind: "single",
    value: "avgRecYds",
    mode: "rate",
    rate: { type: "ratio", num: "recYds", den: "rec" },
    format: "decimal",
  },
  {
    key: "target-share",
    label: "Tgt Share",
    kind: "single",
    value: "targetShare",
    mode: "rate",
    format: "pct",
  },
  {
    key: "drop-rate",
    label: "Drop Rate",
    kind: "single",
    value: "dropRate",
    mode: "rate",
    rate: { type: "drop-rate" },
    format: "pct",
    lowerIsBetter: true,
    extras: [
      { label: "TGT", num: "targets", format: "count" },
      { label: "REC", num: "rec", format: "count" },
    ],
  },
];

export const POSITION_HIGHLIGHT_METRICS: Record<
  CanonicalPosition,
  HighlightMetricDef[]
> = {
  QB: [
    ACTUAL_VS_PROJ_DEF,
    {
      key: "completions",
      label: "Completions",
      kind: "single",
      value: "passCmp",
      points: "passCmpPts",
      mode: "sum",
      format: "count",
      extras: [
        { label: "ATT", num: "passAtt", format: "count" },
        { label: "CMP %", num: "passCmp", den: "passAtt", format: "pct" },
      ],
    },
    {
      key: "pass-yds",
      label: "Pass Yds",
      kind: "single",
      value: "passYds",
      points: "passYdsPts",
      mode: "sum",
      format: "count",
    },
    {
      key: "pass-td",
      label: "Pass TDs",
      kind: "single",
      value: "passTd",
      points: "passTdPts",
      mode: "sum",
      format: "count",
    },
    {
      key: "yds-per-pass",
      label: "Yds / Pass",
      kind: "single",
      value: "avgPassYds",
      mode: "rate",
      rate: { type: "ratio", num: "passYds", den: "passCmp" },
      format: "decimal",
    },
    ...RUSH_METRIC_DEFS,
  ],
  RB: FLEX_METRIC_DEFS,
  WR: FLEX_METRIC_DEFS,
  TE: FLEX_METRIC_DEFS,
  K: [
    ACTUAL_VS_PROJ_DEF,
    {
      key: "fg-made",
      label: "FG Made",
      kind: "single",
      value: "fgMade",
      secondary: { key: "fgAtt", label: "FG Att" },
      points: "fgMadePts",
      mode: "sum",
      format: "count",
      extras: [
        { label: "ATT", num: "fgAtt", format: "count" },
        { label: "FG %", num: "fgMade", den: "fgAtt", format: "pct" },
      ],
    },
    {
      key: "fg-yds",
      label: "FG Yds Made",
      kind: "single",
      value: "fgYdsMade",
      points: "fgYdsMadePts",
      mode: "sum",
      format: "count",
    },
    {
      key: "pat-made",
      label: "PAT Made",
      kind: "single",
      value: "patMade",
      points: "patMadePts",
      mode: "sum",
      format: "count",
    },
  ],
  "D/ST": [
    ACTUAL_VS_PROJ_DEF,
    {
      key: "pts-allowed",
      label: "Points Allowed",
      kind: "single",
      value: "ptsAgainst",
      points: "ptsAgainstPts",
      mode: "sum",
      format: "count",
      lowerIsBetter: true,
    },
    {
      key: "yds-allowed",
      label: "Yds Allowed",
      kind: "single",
      value: "ydsAllowed",
      points: "ydsAllowedPts",
      mode: "sum",
      format: "count",
      lowerIsBetter: true,
    },
    {
      key: "fumbles",
      label: "Fumbles",
      kind: "single",
      value: "fumblesForced",
      points: "fumblesForcedPts",
      mode: "sum",
      format: "count",
    },
    {
      key: "interceptions",
      label: "Interceptions",
      kind: "single",
      value: "defInt",
      points: "defIntPts",
      mode: "sum",
      format: "count",
    },
    {
      key: "sacks",
      label: "Sacks",
      kind: "single",
      value: "defSacks",
      points: "defSacksPts",
      mode: "sum",
      format: "count",
    },
    {
      key: "def-tds",
      label: "TDs",
      kind: "single",
      value: "defTd",
      points: "defTdPts",
      mode: "sum",
      format: "count",
    },
  ],
};

// -----------------------------------------------------------------------------
// Formatting & Summary Aggregation
// -----------------------------------------------------------------------------
export function numVal(
  row: PrunedPlayerWeeklyRow,
  key: PlayerStatNumericKey
): number {
  const v = row[key as keyof PrunedPlayerWeeklyRow];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

const sumKey = (rows: PrunedPlayerWeeklyRow[], key: PlayerStatNumericKey) =>
  rows.reduce((acc, r) => acc + numVal(r, key), 0);

function fixed(v: number, digits: number): string {
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatHighlightStat(
  v: number | null | undefined,
  format: HighlightStatFormat,
  { perGame = false }: { perGame?: boolean } = {}
): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  switch (format) {
    case "pct": {
      const scaled = Math.abs(v) <= 2.5 ? v * 100 : v;
      return `${fixed(scaled, 1)}%`;
    }
    case "decimal":
    case "points":
      return fixed(v, 2);
    case "count":
    default:
      if (perGame) return fixed(v, 2);
      return Number.isInteger(v) ? fixed(v, 0) : fixed(v, 1);
  }
}

export interface ComputedHighlightSummary {
  games: number;
  cells: { label: string; value: string; primary?: boolean }[];
  badges: { label: string; display: string }[];
}

export function computeHighlightSummary(
  rows: PrunedPlayerWeeklyRow[],
  def: HighlightMetricDef
): ComputedHighlightSummary {
  const games = rows.length;
  if (games === 0) {
    return {
      games: 0,
      cells: [
        { label: "Total", value: "—", primary: true },
        { label: "Total Pts", value: "—" },
        { label: "Avg / G", value: "—" },
        { label: "Avg / G Pts", value: "—" },
      ],
      badges: [],
    };
  }

  if (def.kind === "dual-fpts") {
    const totalActual = sumKey(rows, "actualFpts");
    const totalProj = sumKey(rows, "projFpts");
    const avgActual = totalActual / games;
    const avgProj = totalProj / games;
    const diff = totalActual - totalProj;
    const perfRatio = totalProj > 0 ? totalActual / totalProj : null;

    const signedDiff =
      diff > 0.005
        ? `+${fixed(diff, 2)}`
        : diff < -0.005
          ? `-${fixed(Math.abs(diff), 2)}`
          : "0.00";

    const badges: { label: string; display: string }[] = [
      { label: "+/-", display: signedDiff },
    ];
    if (perfRatio !== null) {
      badges.push({
        label: "PERF",
        display: formatHighlightStat(perfRatio, "pct"),
      });
    }

    return {
      games,
      cells: [
        { label: "Total Actual", value: fixed(totalActual, 2), primary: true },
        { label: "Total Proj", value: fixed(totalProj, 2) },
        { label: "Avg / G", value: fixed(avgActual, 2) },
        { label: "Avg Proj / G", value: fixed(avgProj, 2) },
      ],
      badges,
    };
  }

  // Single stat mode (use active games when available for rate means; rostered games for counts)
  const activeRows = rows.filter((r) => r.isActiveGame !== false);
  const denomGames = activeRows.length > 0 ? activeRows.length : games;
  const valKey = def.value!;
  const weeklyMean = sumKey(activeRows.length > 0 ? activeRows : rows, valKey) / denomGames;

  let primaryVal: number;
  const avgVal = def.mode === "sum" ? sumKey(rows, valKey) / denomGames : weeklyMean;

  if (def.mode === "sum") {
    primaryVal = sumKey(rows, valKey);
  } else if (def.rate?.type === "drop-rate") {
    const sumTgt = sumKey(rows, "targets");
    const sumRec = sumKey(rows, "rec");
    primaryVal = sumTgt > 0 ? Math.max(sumTgt - sumRec, 0) / sumTgt : 0;
  } else if (def.rate?.type === "ratio") {
    const den = sumKey(rows, def.rate.den);
    primaryVal = den > 0 ? sumKey(rows, def.rate.num) / den : 0;
  } else {
    primaryVal = weeklyMean;
  }

  const totalPts = def.points ? sumKey(rows, def.points) : null;
  const avgPts = totalPts !== null ? totalPts / denomGames : null;

  const badges: { label: string; display: string }[] = [];
  if (def.rate?.type === "drop-rate") {
    const incDrops = Math.max(sumKey(rows, "targets") - sumKey(rows, "rec"), 0);
    badges.push({
      label: "INC / DROPS",
      display: formatHighlightStat(incDrops, "count"),
    });
  }
  for (const x of def.extras ?? []) {
    const num = sumKey(rows, x.num);
    if (x.den) {
      const den = sumKey(rows, x.den);
      badges.push({
        label: x.label,
        display: formatHighlightStat(den > 0 ? num / den : 0, x.format),
      });
    } else {
      badges.push({
        label: x.label,
        display: formatHighlightStat(num, x.format),
      });
    }
  }

  return {
    games: denomGames,
    cells: [
      {
        label: def.mode === "rate" ? "Season" : "Total",
        value: formatHighlightStat(primaryVal, def.format),
        primary: true,
      },
      {
        label: "Total Pts",
        value: totalPts !== null ? formatHighlightStat(totalPts, "points") : "—",
      },
      {
        label: "Avg / G",
        value: formatHighlightStat(avgVal, def.format, { perGame: true }),
      },
      {
        label: "Avg / G Pts",
        value: avgPts !== null ? formatHighlightStat(avgPts, "points") : "—",
      },
    ],
    badges,
  };
}
