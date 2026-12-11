"use server";

import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { vfflVwSeasonRecordBacking } from "@/db/schema";
import {
  getSeasonMaxWeek,
  scopeToDb,
  type RecordScope,
  type SeasonRecordBackingRow,
  type SeasonTypeParam,
} from "./mockData";

export interface FetchRecordBackingParams {
  seasonYear: number;
  managerId: number;
  scope: RecordScope;
  seasonType: SeasonTypeParam;
  leagueId?: number | null;
}

const isPositiveInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

export async function fetchRecordBacking({
  seasonYear,
  managerId,
  scope,
  seasonType,
  leagueId,
}: FetchRecordBackingParams): Promise<SeasonRecordBackingRow[]> {
  if (!isPositiveInt(seasonYear) || !isPositiveInt(managerId)) {
    return [];
  }

  const dbScope = scopeToDb(scope);
  const maxWeek = getSeasonMaxWeek(seasonYear, seasonType);

  return db
    .select()
    .from(vfflVwSeasonRecordBacking)
    .where(
      and(
        eq(vfflVwSeasonRecordBacking.seasonYear, seasonYear),
        eq(vfflVwSeasonRecordBacking.managerId, managerId),
        eq(vfflVwSeasonRecordBacking.scope, dbScope),
        ...(isPositiveInt(leagueId)
          ? [eq(vfflVwSeasonRecordBacking.leagueId, leagueId)]
          : []),
        lte(vfflVwSeasonRecordBacking.week, maxWeek)
      )
    )
    .orderBy(asc(vfflVwSeasonRecordBacking.week));
}
