"use server";

import { getWeekMatchups } from "@/db/queries/matchup-records";
import type {
  MatchupRecordScope,
  MatchupRecordWindow,
  WeekMatchupGame,
} from "@/types/matchup-records";

const SCOPES: readonly MatchupRecordScope[] = ["vffl", "red", "black"];
const WINDOWS: readonly MatchupRecordWindow[] = ["regular", "playoffs", "full"];

const isIntInRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/**
 * Server action used by the Matchup Records week modal: returns every played game
 * for the given season/week, filtered by division scope and season window.
 * Invalid input returns an empty list rather than throwing.
 */
export async function fetchWeekMatchups(
  season: number,
  week: number,
  scope: MatchupRecordScope,
  window: MatchupRecordWindow
): Promise<WeekMatchupGame[]> {
  if (
    !isIntInRange(season, 2000, 2100) ||
    !isIntInRange(week, 1, 25) ||
    !SCOPES.includes(scope) ||
    !WINDOWS.includes(window)
  ) {
    return [];
  }

  return getWeekMatchups(season, week, scope, window);
}
