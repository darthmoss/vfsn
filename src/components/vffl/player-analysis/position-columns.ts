import type {
  AnalysisPosition,
  PlayerStatLine,
  StatKey,
  StatMetricMode,
  StatPointsMap,
} from "@/lib/vffl/player-analysis-types";

/**
 * Single source of truth for Player Analysis stat columns.
 * Reused by the Stats Table (Module A) and the IMR chart toggle pills (Module B).
 */

export type StatFormat = "fpts" | "count" | "rate" | "pct";
export type StatGroup = "Fantasy" | "Passing" | "Rushing" | "Receiving" | "Kicking" | "Defense";

export interface StatColumn {
  key: StatKey;
  /** Abbreviated header label. */
  label: string;
  /** Full name used for `title` tooltips. */
  title: string;
  format: StatFormat;
  group: StatGroup;
  /** Stat can never be negative → IMR lower control bound clamps at 0. */
  nonNegative: boolean;
  /**
   * Has a matching `*_pts` column in `vw_player_stats` (or is `actualFpts`, which is
   * always fantasy points). Derived rates/shares, `passAtt` and `targets` are false.
   */
  hasPoints: boolean;
}

type BaseColumn = Omit<StatColumn, "hasPoints">;

/** Stat keys backed by a `*_pts` column in `vw_player_stats` (plus `actualFpts`). */
const POINT_KEYS = new Set<StatKey>([
  "actualFpts",
  "passComp", "passYds", "passTds",
  "rushAtt", "rushYds", "rushTds",
  "receptions", "recYds", "recTds",
  "fgAtt", "fgMade", "fgMadeYds", "patMade",
  "pointsAllowed", "yardsAllowed", "fumbles", "interceptions", "sacks", "defTds",
]);

const ACT: BaseColumn = { key: "actualFpts", label: "Act", title: "Actual Fantasy Points", format: "fpts", group: "Fantasy", nonNegative: false };

const RUSH_ATT: BaseColumn = { key: "rushAtt", label: "Rush Att", title: "Rushing Attempts", format: "count", group: "Rushing", nonNegative: true };
const RUSH_YDS: BaseColumn = { key: "rushYds", label: "Rush Yds", title: "Rushing Yards", format: "count", group: "Rushing", nonNegative: false };
const RUSH_TDS: BaseColumn = { key: "rushTds", label: "Rush TDs", title: "Rushing Touchdowns", format: "count", group: "Rushing", nonNegative: true };
const YDS_RUSH: BaseColumn = { key: "ydsPerRush", label: "Yds / Rush", title: "Yards per Rush Attempt", format: "rate", group: "Rushing", nonNegative: false };

const SKILL_COLUMNS: BaseColumn[] = [
  ACT,
  RUSH_ATT,
  RUSH_YDS,
  RUSH_TDS,
  YDS_RUSH,
  { key: "rushShare", label: "Share", title: "Team Rushing Attempt Share", format: "pct", group: "Rushing", nonNegative: true },
  { key: "targets", label: "Tgt", title: "Targets", format: "count", group: "Receiving", nonNegative: true },
  { key: "receptions", label: "Rec", title: "Receptions", format: "count", group: "Receiving", nonNegative: true },
  { key: "recYds", label: "Rec Yds", title: "Receiving Yards", format: "count", group: "Receiving", nonNegative: false },
  { key: "recTds", label: "Rec TDs", title: "Receiving Touchdowns", format: "count", group: "Receiving", nonNegative: true },
  { key: "ydsPerRec", label: "Yds / Rec", title: "Yards per Reception", format: "rate", group: "Receiving", nonNegative: false },
  { key: "targetShare", label: "Share", title: "Team Target Share", format: "pct", group: "Receiving", nonNegative: true },
  { key: "dropRate", label: "Drop", title: "Drop Rate (1 − Receptions / Targets)", format: "pct", group: "Receiving", nonNegative: true },
];

const BASE_COLUMNS: Record<AnalysisPosition, BaseColumn[]> = {
  QB: [
    ACT,
    { key: "passAtt", label: "Att", title: "Passing Attempts", format: "count", group: "Passing", nonNegative: true },
    { key: "passComp", label: "Comp", title: "Pass Completions", format: "count", group: "Passing", nonNegative: true },
    { key: "compPct", label: "Comp %", title: "Completion Percentage", format: "pct", group: "Passing", nonNegative: true },
    { key: "passYds", label: "Pass Yds", title: "Passing Yards", format: "count", group: "Passing", nonNegative: false },
    { key: "passTds", label: "Pass TDs", title: "Passing Touchdowns", format: "count", group: "Passing", nonNegative: true },
    { key: "ydsPerPass", label: "Yds / Pass", title: "Yards per Pass", format: "rate", group: "Passing", nonNegative: false },
    RUSH_ATT,
    RUSH_YDS,
    RUSH_TDS,
    YDS_RUSH,
  ],
  RB: SKILL_COLUMNS,
  WR: SKILL_COLUMNS,
  TE: SKILL_COLUMNS,
  K: [
    ACT,
    { key: "fgAtt", label: "FG Att", title: "Field Goal Attempts", format: "count", group: "Kicking", nonNegative: true },
    { key: "fgMade", label: "FG", title: "Field Goals Made", format: "count", group: "Kicking", nonNegative: true },
    { key: "fgPct", label: "FG %", title: "Field Goal Percentage", format: "pct", group: "Kicking", nonNegative: true },
    { key: "fgMadeYds", label: "FG Yds", title: "Made Field Goal Yards", format: "count", group: "Kicking", nonNegative: true },
    { key: "patMade", label: "PAT Made", title: "Extra Points Made", format: "count", group: "Kicking", nonNegative: true },
  ],
  "D/ST": [
    ACT,
    { key: "pointsAllowed", label: "PA", title: "Points Allowed", format: "count", group: "Defense", nonNegative: true },
    { key: "yardsAllowed", label: "YA", title: "Yards Allowed", format: "count", group: "Defense", nonNegative: false },
    { key: "fumbles", label: "Fumble", title: "Fumble Recoveries", format: "count", group: "Defense", nonNegative: true },
    { key: "interceptions", label: "INT", title: "Interceptions", format: "count", group: "Defense", nonNegative: true },
    { key: "sacks", label: "Sacks", title: "Sacks", format: "count", group: "Defense", nonNegative: true },
    { key: "defTds", label: "TDs", title: "Defensive / Special Teams Touchdowns", format: "count", group: "Defense", nonNegative: true },
  ],
};

export const POSITION_COLUMNS: Record<AnalysisPosition, StatColumn[]> = Object.fromEntries(
  (Object.keys(BASE_COLUMNS) as AnalysisPosition[]).map((pos) => [
    pos,
    BASE_COLUMNS[pos].map((c) => ({ ...c, hasPoints: POINT_KEYS.has(c.key) })),
  ])
) as Record<AnalysisPosition, StatColumn[]>;

/** Resolves the displayed number + format for a column under the active metric mode. */
export function resolveStat(
  line: PlayerStatLine & { points?: StatPointsMap },
  col: StatColumn,
  mode: StatMetricMode
): { value: number | null; format: StatFormat } {
  if (mode === "value") return { value: line[col.key], format: col.format };
  if (col.key === "actualFpts") return { value: line.actualFpts, format: "fpts" };
  if (!col.hasPoints) return { value: null, format: "fpts" };
  const v = line.points?.[col.key];
  return { value: v ?? null, format: "fpts" };
}



/** Positions that render the top group header row (Fantasy | Passing/Rushing/Receiving). */
export function hasGroupHeader(pos: AnalysisPosition): boolean {
  return pos === "QB" || pos === "RB" || pos === "WR" || pos === "TE";
}

/** Contiguous column groups (for colSpan group header row). */
export function columnGroups(cols: StatColumn[]): { group: StatGroup; span: number }[] {
  const out: { group: StatGroup; span: number }[] = [];
  for (const c of cols) {
    const last = out[out.length - 1];
    if (last && last.group === c.group) last.span += 1;
    else out.push({ group: c.group, span: 1 });
  }
  return out;
}

/** Display label for pills/tooltips — disambiguates duplicate "Share" labels. */
export function pillLabel(col: StatColumn, cols: StatColumn[]): string {
  const dupes = cols.filter((c) => c.label === col.label).length > 1;
  if (!dupes) return col.label;
  return col.group === "Rushing" ? `Rush ${col.label}` : col.group === "Receiving" ? `Tgt ${col.label}` : col.label;
}

export function formatStat(val: number | null | undefined, format: StatFormat): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  switch (format) {
    case "fpts":
      return val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "rate":
      return val.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    case "pct":
      // Contract: rates are fractions 0–1.
      return `${(val * 100).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    case "count":
    default:
      return val.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: Number.isInteger(val) ? 0 : 1,
      });
  }
}

/**
 * Builds `<colgroup>` percentage widths summing to exactly 100%:
 * [label column, ...stat columns, chevron column].
 */
export function buildColWidths(statCount: number): string[] {
  const LABEL = 14;
  const CHEVRON = 4;
  const remaining = 100 - LABEL - CHEVRON;
  const each = Math.floor((remaining / statCount) * 1000) / 1000;
  const last = +(remaining - each * (statCount - 1)).toFixed(3);
  const widths = [`${LABEL}%`];
  for (let i = 0; i < statCount; i++) {
    widths.push(`${i === statCount - 1 ? last : each}%`);
  }
  widths.push(`${CHEVRON}%`);
  return widths;
}
