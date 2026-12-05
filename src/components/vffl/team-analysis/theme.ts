import type { CSSProperties } from "react";

// -----------------------------------------------------------------------------
// Zero-Hex CSS Variable & color-mix() Theme Tokens
// -----------------------------------------------------------------------------
// Inside cards, always prefer --nav-text / --nav-background / --nav-highlight
// (which ThemeSelector syncs to --vfsn-accent-2 / --vfsn-surface / --vfsn-accent-1)
// so toggling Light Mode never turns card text dark on dark NFL card surfaces.

export const PAGE_BG = "var(--vfsn-bg)";
export const PAGE_TEXT = "var(--vfsn-text)";

export const SURFACE = "var(--nav-background, var(--vfsn-surface))";
export const TEXT = "var(--nav-text, var(--vfsn-text))";
export const ACCENT = "var(--nav-highlight, var(--vfsn-accent-1))";
export const BORDER = "var(--vfsn-border)";

export const INSET_BG = "rgba(0, 0, 0, 0.22)";
export const INSET_DEEP_BG = "rgba(0, 0, 0, 0.34)";

/** Primary chart series: team line, positive H2H diff, Actual FPTS bar/line. */
export const SERIES_PRIMARY = ACCENT;

/**
 * Secondary chart series: Projected FPTS bar/line.
 * Mixed 22% toward card surface so it remains visually distinct from SERIES_PRIMARY
 * even on NFL themes where --nav-highlight === --nav-text (e.g., NO Saints, PHI Eagles).
 */
export const SERIES_SECONDARY =
  "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 78%, var(--nav-background, var(--vfsn-surface)) 22%)";

/** Negative H2H differential column fill (contrasts cleanly with bright ACCENT wins). */
export const SERIES_NEGATIVE =
  "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 40%, var(--nav-background, var(--vfsn-surface)) 60%)";

/** Muted dashed median / benchmark reference stroke. */
export const MEDIAN_STROKE =
  "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 52%, transparent)";

/**
 * 4-Slice Acquisition Donut Palette (zero hex codes).
 * Mixing against --nav-background/--vfsn-surface guarantees 4 distinct values
 * across all 32 NFL themes + VFSN Default in both Dark and Light mode.
 */
export const ACQUISITION_COLORS: Record<string, string> = {
  Drafted: ACCENT,
  Traded:
    "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 82%, var(--nav-background, var(--vfsn-surface)) 18%)",
  Waivers:
    "color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 55%, var(--nav-background, var(--vfsn-surface)) 45%)",
  "Free Agents":
    "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 35%, var(--nav-background, var(--vfsn-surface)) 65%)",
};

export function getAcquisitionColor(bucket: string | null | undefined): string {
  if (!bucket) return ACQUISITION_COLORS["Free Agents"];
  return ACQUISITION_COLORS[bucket] ?? ACQUISITION_COLORS["Free Agents"];
}

// -----------------------------------------------------------------------------
// Shared Card & Chart Style Primitives
// -----------------------------------------------------------------------------
export const CARD_CLASS =
  "rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-colors duration-300";

export const CARD_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  color: TEXT,
};

export const CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
  borderRadius: 10,
  color: TEXT,
  fontSize: 12,
  fontWeight: 700,
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
};

export const CHART_TICK = {
  fill: TEXT,
  fontSize: 11,
  fontWeight: 700,
};

export const FIXED_TABLE_STYLE: CSSProperties = {
  tableLayout: "fixed",
  width: "100%",
};

// -----------------------------------------------------------------------------
// VFFL Formatting Helpers
// -----------------------------------------------------------------------------
export function fmtFpts(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "0.00";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtSignedFpts(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "0.00";
  const abs = Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val > 0.0001) return `+${abs}`;
  if (val < -0.0001) return `-${abs}`;
  return "0.00";
}

/** Converts a 0..1 ratio (or already-scaled 0..100+ pct) to `XX.X%`. */
export function ratioToPctNumber(val: number | null | undefined): number {
  if (val === null || val === undefined || !Number.isFinite(val)) return 0;
  // Ratios in VFFL views (including perfPct like 1.045 or optPct like 0.892) live near 0..2.5;
  // Guard against pre-scaled 0..100 values (> 3.5).
  return Math.abs(val) <= 3.5 ? val * 100 : val;
}

export function fmtPct(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const pct = ratioToPctNumber(val);
  return `${pct.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

export function fmtRank(rank: number | null | undefined): string {
  if (rank === null || rank === undefined || rank <= 0) return "#—";
  return `#${rank}`;
}

export function fmtRecord(
  wins: number | null | undefined,
  losses: number | null | undefined,
  ties?: number | null | undefined,
  preformatted?: string | null
): string {
  if (preformatted && preformatted.trim().length > 0) return preformatted;
  const w = wins ?? 0;
  const l = losses ?? 0;
  const t = ties ?? 0;
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`;
}

export function buildRankTicks(maxRank: number): number[] {
  const cap = Math.max(2, maxRank);
  if (cap <= 10) return [1, 3, 5, 8, cap];
  if (cap <= 12) return [1, 4, 7, 10, cap];
  if (cap <= 16) return [1, 4, 8, 12, cap];
  return [1, 5, 10, 15, cap];
}
