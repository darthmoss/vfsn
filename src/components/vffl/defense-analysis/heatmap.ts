// -----------------------------------------------------------------------------
// Defense Analysis — Independent Per-Column Heatmap Scale
// -----------------------------------------------------------------------------
// Interpolates smoothly across a 4-stop translucent spectrum:
// green (lowest / toughest defense) -> yellow -> orange -> red (highest / easiest)
// using a rank-blended scale (60% percentile rank + 40% min-max value) at
// ~36–50% opacity so every band pops crisply behind var(--vfsn-text).

export interface ColumnMinMax {
  min: number;
  max: number;
  sortedValues: number[];
}

interface ColorStop {
  t: number;
  r: number;
  g: number;
  b: number;
}

const HEATMAP_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 34, g: 197, b: 94 },   // Vivid Green (Tough)
  { t: 0.33, r: 250, g: 204, b: 21 }, // Bright Yellow
  { t: 0.67, r: 249, g: 115, b: 22 }, // Vivid Orange
  { t: 1.0, r: 239, g: 68, b: 68 },   // Vivid Red (Easy)
];

export function computeColumnRange(
  values: readonly (number | null | undefined)[]
): ColumnMinMax | null {
  const valid: number[] = [];

  for (const val of values) {
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    valid.push(val);
  }

  if (valid.length === 0) return null;

  valid.sort((a, b) => a - b);
  return {
    min: valid[0],
    max: valid[valid.length - 1],
    sortedValues: valid,
  };
}

function getPercentileRank(value: number, sortedValues: readonly number[]): number {
  const n = sortedValues.length;
  if (n <= 1) return 0.5;

  let below = 0;
  let equal = 0;
  for (let i = 0; i < n; i++) {
    if (sortedValues[i] < value) below++;
    else if (sortedValues[i] === value) equal++;
  }

  const avgRank = below + (equal > 0 ? (equal - 1) / 2 : 0);
  return Math.max(0, Math.min(1, avgRank / (n - 1)));
}

function computeHeatmapRgb(
  value: number | null | undefined,
  range: ColumnMinMax | null
): { r: number; g: number; b: number; alpha: number } | null {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    !range
  ) {
    return null;
  }

  const span = range.max - range.min;
  if (span <= 0) return null;

  const tLinear = Math.max(0, Math.min(1, (value - range.min) / span));
  const tRank = getPercentileRank(value, range.sortedValues);
  const t = Math.max(0, Math.min(1, tLinear * 0.4 + tRank * 0.6));

  let start = HEATMAP_STOPS[0];
  let end = HEATMAP_STOPS[HEATMAP_STOPS.length - 1];
  for (let i = 0; i < HEATMAP_STOPS.length - 1; i++) {
    if (t >= HEATMAP_STOPS[i].t && t <= HEATMAP_STOPS[i + 1].t) {
      start = HEATMAP_STOPS[i];
      end = HEATMAP_STOPS[i + 1];
      break;
    }
  }

  const localSpan = end.t - start.t;
  const localT = localSpan > 0 ? (t - start.t) / localSpan : 0;

  const r = Math.round(start.r + (end.r - start.r) * localT);
  const g = Math.round(start.g + (end.g - start.g) * localT);
  const b = Math.round(start.b + (end.b - start.b) * localT);

  const distFromMid = Math.abs(t - 0.5) * 2;
  const alpha = Number((0.36 + distFromMid * 0.14).toFixed(3));

  return { r, g, b, alpha };
}

/**
 * Returns an `rgba(...)` translucent cell fill for a value within its column's
 * independent rank-blended spread.
 *
 * - `min` (toughest defense) -> green
 * - lower-mid                -> yellow
 * - upper-mid                -> orange
 * - `max` (easiest matchup)  -> red
 */
export function getHeatmapCellBg(
  value: number | null | undefined,
  range: ColumnMinMax | null
): string {
  const color = computeHeatmapRgb(value, range);
  if (!color) return "transparent";
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.alpha})`;
}

/**
 * Returns both `backgroundColor` and a subtle matching `boxShadow` inner border
 * so adjacent heatmap cells stay crisply separated.
 */
export function getHeatmapCellStyle(
  value: number | null | undefined,
  range: ColumnMinMax | null
): { backgroundColor: string; boxShadow?: string } {
  const color = computeHeatmapRgb(value, range);
  if (!color) return { backgroundColor: "transparent" };
  return {
    backgroundColor: `rgba(${color.r}, ${color.g}, ${color.b}, ${color.alpha})`,
    boxShadow: `inset 0 0 0 1px rgba(${color.r}, ${color.g}, ${color.b}, 0.3)`,
  };
}
