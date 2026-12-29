/**
 * Shared view-agnostic TypeScript contract for the VFFL Hall of Fame: Weekly Props page
 * (`/vffl/hof/weekly-props`).
 *
 *  - Track A (`db-specialist`) builds SQL views + Drizzle `.view(...).existing()` in `src/db/schema.ts`
 *    and produces data matching these interfaces in `src/db/queries/hof-weekly-props.ts`.
 *  - Track B (`ui-architect`) builds layout, mockData, and components consuming these interfaces.
 */

// ---------------------------------------------------------------------------
// URL-Driven Filter Types
// ---------------------------------------------------------------------------

export type WeeklyPropsScope = "vffl" | "red" | "black";
export type WeeklyPropsDbScope = "VFFL" | "RED" | "BLACK";
export type WeeklyPropsView = "props" | "manager" | "goat";

export interface WeeklyPropsFilters {
  scope: WeeklyPropsScope;
  view: WeeklyPropsView;
  managerId: number | null;
}

export const WEEKLY_PROPS_SCOPE_OPTIONS: readonly {
  value: WeeklyPropsScope;
  dbValue: WeeklyPropsDbScope;
  label: string;
}[] = [
  { value: "vffl", dbValue: "VFFL", label: "VFFL" },
  { value: "red", dbValue: "RED", label: "Red Division" },
  { value: "black", dbValue: "BLACK", label: "Black Division" },
] as const;

export const WEEKLY_PROPS_VIEW_OPTIONS: readonly {
  value: WeeklyPropsView;
  label: string;
}[] = [
  { value: "props", label: "View by Weekly Props" },
  { value: "manager", label: "View by Manager" },
  { value: "goat", label: "The GOAT" },
] as const;

export function scopeToDbScope(scope: WeeklyPropsScope): WeeklyPropsDbScope {
  switch (scope) {
    case "red":
      return "RED";
    case "black":
      return "BLACK";
    default:
      return "VFFL";
  }
}

export function scopeToLabel(scope: WeeklyPropsScope): string {
  switch (scope) {
    case "red":
      return "Red Division";
    case "black":
      return "Black Division";
    default:
      return "VFFL (20-Team)";
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseWeeklyPropsScope(
  value?: string | string[]
): WeeklyPropsScope {
  const v = firstParam(value)?.toLowerCase();
  if (v === "red" || v === "black" || v === "vffl") return v;
  return "vffl";
}

export function parseWeeklyPropsView(
  value?: string | string[]
): WeeklyPropsView {
  const v = firstParam(value)?.toLowerCase();
  if (v === "props" || v === "manager" || v === "goat") return v;
  return "props";
}

export function parseWeeklyPropsManagerId(
  value?: string | string[]
): number | null {
  const v = firstParam(value);
  if (!v || !/^\d+$/.test(v)) return null;
  const parsed = Number.parseInt(v, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseWeeklyPropsFilters(params: {
  scope?: string | string[];
  view?: string | string[];
  managerId?: string | string[];
}): WeeklyPropsFilters {
  return {
    scope: parseWeeklyPropsScope(params.scope),
    view: parseWeeklyPropsView(params.view),
    managerId: parseWeeklyPropsManagerId(params.managerId),
  };
}

// ---------------------------------------------------------------------------
// Award & Positional GOAT Metadata
// ---------------------------------------------------------------------------

export type WeeklyPropAwardName =
  | "Head of the Table"
  | "Overachiever"
  | "Body Bag"
  | "Tough Luck"
  | "Heartbreak Kid"
  | "Any Given Sunday"
  | "Armchair Architect"
  | "The GOAT"
  | "You Shall Not Pass";

export type PropMetricMode = "high" | "low" | "pct";

export interface WeeklyPropAwardSpec {
  award: WeeklyPropAwardName;
  definition: string;
  metricMode: PropMetricMode;
  isPlayerAward: boolean;
  extremeLabel: string;
}

export const WEEKLY_PROP_AWARDS: readonly WeeklyPropAwardSpec[] = [
  {
    award: "Head of the Table",
    definition: "Highest Scoring Team",
    metricMode: "high",
    isPlayerAward: false,
    extremeLabel: "High",
  },
  {
    award: "Overachiever",
    definition: "Highest Margin to Projection",
    metricMode: "high",
    isPlayerAward: false,
    extremeLabel: "High",
  },
  {
    award: "Body Bag",
    definition: "Highest Margin of Victory",
    metricMode: "high",
    isPlayerAward: false,
    extremeLabel: "High",
  },
  {
    award: "Tough Luck",
    definition: "Highest Score for a Losing Team",
    metricMode: "high",
    isPlayerAward: false,
    extremeLabel: "High",
  },
  {
    award: "Heartbreak Kid",
    definition: "Lowest Margin of Victory",
    metricMode: "low",
    isPlayerAward: false,
    extremeLabel: "Low",
  },
  {
    award: "Any Given Sunday",
    definition: "Lowest Score for a Winning Team",
    metricMode: "low",
    isPlayerAward: false,
    extremeLabel: "Low",
  },
  {
    award: "Armchair Architect",
    definition: "Highest Lineup Optimization",
    metricMode: "pct",
    isPlayerAward: false,
    extremeLabel: "Perfect",
  },
  {
    award: "The GOAT",
    definition: "Highest Scoring Player",
    metricMode: "high",
    isPlayerAward: true,
    extremeLabel: "High",
  },
  {
    award: "You Shall Not Pass",
    definition: "Highest Scoring Defense",
    metricMode: "high",
    isPlayerAward: true,
    extremeLabel: "High",
  },
] as const;

export type GoatPositionBucket = "ALL" | "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";
export type GoatNaturalPosition = "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";

export const GOAT_POSITION_BUCKETS: readonly {
  bucket: GoatPositionBucket;
  label: string;
  subtitle: string;
}[] = [
  { bucket: "ALL", label: "All Positions", subtitle: "Overall Highest Scoring Starter" },
  { bucket: "QB", label: "QB", subtitle: "Highest Scoring Quarterback" },
  { bucket: "RB", label: "RB", subtitle: "Highest Scoring Running Back" },
  { bucket: "WR", label: "WR", subtitle: "Highest Scoring Wide Receiver" },
  { bucket: "TE", label: "TE", subtitle: "Highest Scoring Tight End" },
  { bucket: "D/ST", label: "D/ST", subtitle: "Highest Scoring Defense / Special Teams" },
  { bucket: "K", label: "K", subtitle: "Highest Scoring Kicker" },
] as const;

export const GOAT_DONUT_POSITIONS: readonly GoatNaturalPosition[] = [
  "QB",
  "RB",
  "WR",
  "TE",
  "D/ST",
  "K",
] as const;

// ---------------------------------------------------------------------------
// Raw View Row Shapes (Mirroring Neon SQL Views)
// ---------------------------------------------------------------------------

export interface WeeklyPropScopedRow {
  scope: WeeklyPropsDbScope;
  seasonYear: number;
  week: number;
  leagueId: number;
  leagueName: string;
  award: WeeklyPropAwardName;
  definition: string;
  managerId: number;
  managerName: string;
  teamName: string;
  playerId: number | null;
  playerName: string | null;
  playerPosition: string | null;
  value: number;
  supplemental: string | null;
  isPerfectOpt: boolean;
}

export interface WeeklyGoatPositionRow {
  scope: WeeklyPropsDbScope;
  seasonYear: number;
  week: number;
  leagueName: string;
  positionBucket: GoatPositionBucket;
  playerId: number;
  playerName: string;
  playerPosition: string;
  managerId: number;
  managerName: string;
  teamName: string;
  actualFpts: number;
  projFpts: number | null;
}

// ---------------------------------------------------------------------------
// Backing Modal Receipt & Payload Shapes
// ---------------------------------------------------------------------------

export interface PropBackingReceipt {
  seasonYear: number;
  week: number;
  leagueName: string;
  managerName: string;
  teamName: string;
  playerName: string | null;
  playerPosition: string | null;
  value: number;
  valueFormatted: string;
  supplemental: string | null;
  projFpts: number | null;
  isPerfectOpt: boolean;
}

export interface BackingModalPayload {
  mode: "prop" | "goat" | "goat-share";
  title: string;
  subtitle: string;
  scopeLabel: string;
  entityLabel: string;
  isPlayerAward: boolean;
  receipts: PropBackingReceipt[];
}

// ---------------------------------------------------------------------------
// View Mode 1: View by Weekly Props (`?view=props`)
// ---------------------------------------------------------------------------

export interface PropLeaderEntry {
  rank: number;
  managerId: number;
  managerName: string;
  teamName: string;
  count: number;
  extremeValue: number;
  avgValue: number;
  perfectOptCount: number;
  extremeFormatted: string;
  avgFormatted: string;
  supplementalText: string;
  receipts: PropBackingReceipt[];
}

export interface PropSeasonLeaderboard {
  seasonYear: number;
  leader: PropLeaderEntry;
  entries: PropLeaderEntry[];
}

export interface WeeklyPropAwardCardData {
  award: WeeklyPropAwardName;
  definition: string;
  metricMode: PropMetricMode;
  isPlayerAward: boolean;
  extremeLabel: string;
  podium: {
    first: PropLeaderEntry | null;
    second: PropLeaderEntry | null;
    third: PropLeaderEntry | null;
  };
  seasons: PropSeasonLeaderboard[];
}

// ---------------------------------------------------------------------------
// View Mode 2: View by Manager (`?view=manager`)
// ---------------------------------------------------------------------------

export interface ManagerOption {
  managerId: number;
  managerName: string;
  totalProps: number;
}

export interface ManagerPropSummaryRow {
  award: WeeklyPropAwardName;
  definition: string;
  metricMode: PropMetricMode;
  isPlayerAward: boolean;
  extremeLabel: string;
  count: number;
  extremeValue: number | null;
  avgValue: number | null;
  perfectOptCount: number;
  extremeFormatted: string;
  avgFormatted: string;
  supplementalText: string;
  receipts: PropBackingReceipt[];
}

export interface ManagerPropsCardData {
  key: string; // "all-time" or "<seasonYear>"
  label: string; // "All-Time" or "2025 Season"
  seasonYear: number | null;
  teamName: string | null;
  totalProps: number;
  props: ManagerPropSummaryRow[];
}

export interface ManagerViewData {
  managers: ManagerOption[];
  selectedManagerId: number | null;
  selectedManagerName: string;
  cards: ManagerPropsCardData[];
}

// ---------------------------------------------------------------------------
// View Mode 3: The GOAT (`?view=goat`)
// ---------------------------------------------------------------------------

export interface GoatLeaderEntry {
  rank: number;
  playerId: number;
  playerName: string;
  playerPosition: string;
  count: number;
  highValue: number;
  avgValue: number;
  highFormatted: string;
  avgFormatted: string;
  supplementalText: string;
  receipts: PropBackingReceipt[];
}

export interface GoatSeasonLeaderboard {
  seasonYear: number;
  leader: GoatLeaderEntry;
  entries: GoatLeaderEntry[];
}

export interface GoatPositionCardData {
  bucket: GoatPositionBucket;
  label: string;
  subtitle: string;
  podium: {
    first: GoatLeaderEntry | null;
    second: GoatLeaderEntry | null;
    third: GoatLeaderEntry | null;
  };
  seasons: GoatSeasonLeaderboard[];
}

export interface GoatDonutSlice {
  position: GoatNaturalPosition;
  count: number;
  percentage: number;
  avgFpts: number | null;
}

export interface GoatDonutChartData {
  key: string; // "all-time" or "<seasonYear>"
  label: string; // "All-Time" or "2025 Season"
  seasonYear: number | null;
  totalCount: number;
  slices: GoatDonutSlice[];
  receipts: PropBackingReceipt[];
}

export interface GoatViewData {
  positionCards: GoatPositionCardData[];
  donuts: GoatDonutChartData[];
}

// ---------------------------------------------------------------------------
// Page-Level Payload
// ---------------------------------------------------------------------------

export interface WeeklyPropsPageData {
  filters: WeeklyPropsFilters;
  scopeLabel: string;
  propsCards: WeeklyPropAwardCardData[];
  managerView: ManagerViewData;
  goatView: GoatViewData;
}

// ---------------------------------------------------------------------------
// Shared Number Formatting Helpers
// ---------------------------------------------------------------------------

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatOptPct(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) {
    return "—";
  }
  return `${(ratio * 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatPropValue(
  value: number | null | undefined,
  metricMode: PropMetricMode
): string {
  if (metricMode === "pct") return formatOptPct(value);
  return formatScore(value);
}
