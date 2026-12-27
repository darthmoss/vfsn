import type { StreakGrain } from "@/types/hof-streaks";

/**
 * Theme tokens for the Hall of Fame: Streaks page.
 * Re-exported from the Season Records spec so all Hall of Fame pages stay
 * visually locked together. ZERO hardcoded hex values.
 */
export {
  BORDER,
  CONFIG_CARD_CLASS,
  CONFIG_CARD_STYLE,
  FIXED_TABLE_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TD_CLASS,
  TEXT,
  TH_CLASS,
} from "@/app/vffl/records/season/recordSpecs";

/** Uppercase grain pill label for streak cards and backing modals. */
export function grainLabel(grain: StreakGrain): string {
  return grain === "week" ? "WEEKLY" : "SEASON";
}

/** True for drought records whose grain is season-level (independent of Window toggle). */
export function isSeasonLevelDrought(recordKey: string): boolean {
  return (
    recordKey === "playoff_drought" || recordKey === "championship_drought"
  );
}

/** True when supplementalText is meaningful (non-null, non-empty, not "N/A"). */
export function hasSupplemental(
  text: string | null | undefined
): text is string {
  if (!text) return false;
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.toUpperCase() !== "N/A";
}

/** Color-mix helper built strictly on VFSN highlight token. */
export function mixHighlight(pct: number): string {
  return `color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) ${pct}%, transparent)`;
}
