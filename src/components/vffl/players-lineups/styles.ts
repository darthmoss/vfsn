import type { RecordGrain } from "@/types/hof-players-lineups";

/**
 * Theme tokens for the Hall of Fame: Players & Lineups page.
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

/** Short division tag ("Red" | "Black") from a division/league label. */
export function shortDivision(division: string | null | undefined): string | null {
  if (!division) return null;
  if (/red/i.test(division)) return "Red";
  if (/black/i.test(division)) return "Black";
  return division;
}

/** Uppercase grain pill label for record cards and modals. */
export function grainLabel(grain: RecordGrain): string {
  switch (grain) {
    case "career":
      return "CAREER";
    case "season":
      return "SEASON";
    case "game":
      return "SINGLE GAME";
  }
}

/** True when supplementalText is meaningful (non-null, non-empty, not "N/A"). */
export function hasSupplemental(text: string | null | undefined): text is string {
  if (!text) return false;
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.toUpperCase() !== "N/A";
}

/** Color-mix helper built strictly on VFSN highlight token. */
export function mixHighlight(pct: number): string {
  return `color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) ${pct}%, transparent)`;
}
