"use server";

import { getStreakBackingData } from "@/db/queries/hof-streaks";
import {
  STREAK_RECORD_MAP,
  parseStreakFilters,
  type StreakBackingPayload,
  type StreakFilters,
  type StreakRecordKey,
} from "@/types/hof-streaks";

const WEEK_BACKING_PATTERN = /^[a-z0-9_]+:\d+:\d{4}:\d{1,2}:\d{4}:\d{1,2}$/;
const SEASON_BACKING_PATTERN = /^[a-z0-9_]+:\d+:\d{4}:\d{4}$/;

export async function getStreakBacking(
  backingKey: string,
  filters: StreakFilters
): Promise<StreakBackingPayload> {
  if (typeof backingKey !== "string" || backingKey.length === 0) {
    throw new Error("Invalid backingKey format");
  }

  const recordKey = backingKey.split(":")[0] as StreakRecordKey;
  const meta = STREAK_RECORD_MAP[recordKey];
  if (!meta) {
    throw new Error(`Unknown streak record key: ${recordKey}`);
  }

  const expectedPattern =
    meta.grain === "week" ? WEEK_BACKING_PATTERN : SEASON_BACKING_PATTERN;
  if (!expectedPattern.test(backingKey)) {
    throw new Error("Invalid backingKey format");
  }

  const sanitizedFilters = parseStreakFilters({
    league: filters?.league,
    manager: filters?.manager,
    window: filters?.window,
    category: filters?.category,
  });

  return getStreakBackingData(backingKey, sanitizedFilters);
}
