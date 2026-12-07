import type { CSSProperties } from "react";
import type {
  PlayerWeeklyStatRow,
  WeekPlayStatus,
} from "@/lib/vffl/player-analysis-types";
import { ACCENT, TEXT } from "./theme";

/** Short, readable forms for common ESPN injury status codes. */
const INJURY_ALIASES: Record<string, string> = {
  INJURY_RESERVE: "IR",
  IR: "IR",
  OUT: "Out",
  DOUBTFUL: "Doubtful",
  QUESTIONABLE: "Questionable",
  PROBABLE: "Probable",
  SUSPENSION: "Suspended",
  SUSPENDED: "Suspended",
  DAY_TO_DAY: "Day-to-Day",
  PUP: "PUP",
  PHYSICALLY_UNABLE_TO_PERFORM: "PUP",
  NFI: "NFI",
};

export function formatInjuryStatus(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const key = v.toUpperCase().replace(/[\s-]+/g, "_");
  if (INJURY_ALIASES[key]) return INJURY_ALIASES[key];
  // Fallback: `SOME_STATUS` → `Some Status`
  return key
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

/** Human label for a non-played week: `Injured (IR)`, `Bye Week`, `Did Not Play`. */
export function weekStatusLabel(
  w: Pick<PlayerWeeklyStatRow, "status" | "injuryStatus">
): string | null {
  switch (w.status) {
    case "injured": {
      const detail = formatInjuryStatus(w.injuryStatus);
      return detail ? `Injured (${detail})` : "Injured";
    }
    case "bye":
      return "Bye Week";
    case "dnp": {
      const detail = formatInjuryStatus(w.injuryStatus);
      return detail ? `Did Not Play (${detail})` : "Did Not Play";
    }
    case "played":
    default:
      return null;
  }
}

/** Zero-hex pill styles per missed-week status. */
export function weekStatusPillStyle(status: WeekPlayStatus): CSSProperties {
  switch (status) {
    case "injured":
      return {
        backgroundColor: `color-mix(in srgb, ${ACCENT} 16%, transparent)`,
        borderColor: `color-mix(in srgb, ${ACCENT} 55%, transparent)`,
        color: ACCENT,
      };
    case "bye":
      return {
        backgroundColor: `color-mix(in srgb, ${TEXT} 10%, transparent)`,
        borderColor: `color-mix(in srgb, ${TEXT} 30%, transparent)`,
        color: TEXT,
      };
    case "dnp":
    default:
      return {
        backgroundColor: "transparent",
        borderColor: `color-mix(in srgb, ${TEXT} 28%, transparent)`,
        color: `color-mix(in srgb, ${TEXT} 75%, transparent)`,
      };
  }
}
