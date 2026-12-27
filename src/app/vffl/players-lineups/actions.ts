"use server";

import { getRecordBackingData } from "@/db/queries/hof-players-lineups";
import {
  parseHofFilters,
  type HofPlayersLineupsFilters,
  type RecordBackingPayload,
} from "@/types/hof-players-lineups";

const BACKING_KEY_PATTERN = /^(pp|lm|tr|pr):[a-z0-9_]+:(career|season|game)(:-?\d+){1,3}$/;

export async function getRecordBacking(
  backingKey: string,
  filters: HofPlayersLineupsFilters
): Promise<RecordBackingPayload> {
  if (typeof backingKey !== "string" || !BACKING_KEY_PATTERN.test(backingKey)) {
    throw new Error("Invalid backingKey format");
  }

  const sanitizedFilters = parseHofFilters({
    league: filters?.league,
    manager: filters?.manager,
    nfl: filters?.nfl,
    position: filters?.position,
    scope: filters?.scope,
    window: filters?.window,
    category: filters?.category,
    timeframe: filters?.timeframe,
  });

  return getRecordBackingData(backingKey, sanitizedFilters);
}
