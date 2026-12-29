import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { nflGames, vfflWeeklyRecaps } from "@/db/schema";

export interface DefaultWeekResult {
  defaultWeek: number;
  isTuesday: boolean;
  isFinalWeekCompleted: boolean;
}

/**
 * Resolve the default active week for the latest VFFL season.
 *
 * Normally ESPN cycles `vffl.leagues.current_week` early on Tuesday morning, so
 * Tuesdays hold at `current_week - 1` until Wednesday. However, ESPN caps
 * `current_week` at the final playoff week (regSeasonCount + 3: Week 17 in
 * 2023-2025, Week 16 in 2026+) once the fantasy season ends. When `rawWeek` is
 * at or past that final playoff week AND that week is already complete (either
 * its weekly recap is published in `vffl.weekly_recaps` or all regular-season
 * `nfl.games` for that week are `STATUS_FINAL`), keep `defaultWeek = rawWeek`
 * and mark `isFinalWeekCompleted = true`.
 */
export async function resolveDefaultWeekForSeason(
  seasonYear: number,
  rawWeek: number,
  regSeasonCount?: number | null
): Promise<DefaultWeekResult> {
  const easternWeekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
  }).format(new Date());
  const isTuesday = easternWeekday === "Tue";

  const effectiveRegSeasonCount =
    regSeasonCount && regSeasonCount > 0
      ? regSeasonCount
      : seasonYear <= 2025
        ? 14
        : 13;
  const finalPlayoffWeek = effectiveRegSeasonCount + 3;

  let isFinalWeekCompleted = false;
  if (rawWeek >= finalPlayoffWeek) {
    const [recapRows, nflWeekGames] = await Promise.all([
      db
        .select({ id: vfflWeeklyRecaps.id })
        .from(vfflWeeklyRecaps)
        .where(
          and(
            eq(vfflWeeklyRecaps.seasonYear, seasonYear),
            eq(vfflWeeklyRecaps.week, rawWeek)
          )
        )
        .limit(1)
        .catch(() => []),
      db
        .select({ status: nflGames.status })
        .from(nflGames)
        .where(
          and(
            eq(nflGames.seasonYear, seasonYear),
            eq(nflGames.seasonType, 2),
            eq(nflGames.week, rawWeek)
          )
        )
        .catch(() => []),
    ]);

    const hasPublishedRecap = recapRows.length > 0;
    const allNflGamesFinal =
      nflWeekGames.length > 0 &&
      nflWeekGames.every(
        (g) => g.status?.toUpperCase() === "STATUS_FINAL"
      );

    isFinalWeekCompleted = hasPublishedRecap || allNflGamesFinal;
  }

  const defaultWeek =
    isTuesday && !isFinalWeekCompleted ? Math.max(1, rawWeek - 1) : rawWeek;

  return {
    defaultWeek,
    isTuesday,
    isFinalWeekCompleted,
  };
}
