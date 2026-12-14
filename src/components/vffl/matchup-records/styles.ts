/**
 * Theme tokens for the Matchup Records page. Re-exported from the Season
 * Records spec so both Hall of Fame pages stay visually locked together.
 * ZERO hardcoded hex values.
 */
export {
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
