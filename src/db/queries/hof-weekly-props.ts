/**
 * Server-side database queries for the VFFL Hall of Fame: Weekly Props page
 * (`/vffl/hof/weekly-props`).
 *
 * Contract: src/types/hof-weekly-props.ts
 * Backing SQL views: src/db/sql/hof_weekly_props_views.sql
 *   - vffl.vw_weekly_props_scoped
 *   - vffl.vw_weekly_goat_by_position
 */

import { eq, type Table, type View } from "drizzle-orm";
import { db } from "@/db";
import {
  vfflVwWeeklyGoatByPosition,
  vfflVwWeeklyPropsScoped,
} from "@/db/schema";
import {
  GOAT_DONUT_POSITIONS,
  GOAT_POSITION_BUCKETS,
  WEEKLY_PROP_AWARDS,
  formatOptPct,
  formatPropValue,
  formatScore,
  scopeToDbScope,
  scopeToLabel,
  type GoatDonutChartData,
  type GoatDonutSlice,
  type GoatLeaderEntry,
  type GoatPositionBucket,
  type GoatPositionCardData,
  type GoatSeasonLeaderboard,
  type GoatViewData,
  type ManagerOption,
  type ManagerPropSummaryRow,
  type ManagerPropsCardData,
  type ManagerViewData,
  type PropBackingReceipt,
  type PropLeaderEntry,
  type PropMetricMode,
  type PropSeasonLeaderboard,
  type WeeklyGoatPositionRow,
  type WeeklyPropAwardCardData,
  type WeeklyPropAwardName,
  type WeeklyPropAwardSpec,
  type WeeklyPropScopedRow,
  type WeeklyPropsDbScope,
  type WeeklyPropsFilters,
  type WeeklyPropsPageData,
} from "@/types/hof-weekly-props";

// Polymorphic view/table select model helper (avoids TS2344 on pgView definitions)
type InferSelectModel<T extends Table | View> = T["$inferSelect"];

type RawScopedPropRow = InferSelectModel<typeof vfflVwWeeklyPropsScoped>;
type RawGoatPositionRow = InferSelectModel<typeof vfflVwWeeklyGoatByPosition>;

// ---------------------------------------------------------------------------
// Row Normalization Helpers
// ---------------------------------------------------------------------------

const VALID_AWARDS = new Set<string>(WEEKLY_PROP_AWARDS.map((a) => a.award));
const VALID_BUCKETS = new Set<string>(GOAT_POSITION_BUCKETS.map((b) => b.bucket));

function normalizePropRow(raw: RawScopedPropRow): WeeklyPropScopedRow | null {
  if (
    !raw.scope ||
    raw.seasonYear === null ||
    raw.week === null ||
    raw.leagueId === null ||
    !raw.award ||
    !VALID_AWARDS.has(raw.award) ||
    raw.managerId === null ||
    raw.value === null
  ) {
    return null;
  }

  return {
    scope: raw.scope as WeeklyPropsDbScope,
    seasonYear: raw.seasonYear,
    week: raw.week,
    leagueId: raw.leagueId,
    leagueName: raw.leagueName ?? "",
    award: raw.award as WeeklyPropAwardName,
    definition: raw.definition ?? "",
    managerId: raw.managerId,
    managerName: raw.managerName ?? `Manager #${raw.managerId}`,
    teamName: raw.teamName ?? "TBD",
    playerId: raw.playerId ?? null,
    playerName: raw.playerName ?? null,
    playerPosition: raw.playerPosition ?? null,
    value: Number(raw.value),
    supplemental: raw.supplemental ?? null,
    isPerfectOpt: Boolean(raw.isPerfectOpt),
  };
}

function normalizeGoatRow(raw: RawGoatPositionRow): WeeklyGoatPositionRow | null {
  if (
    !raw.scope ||
    raw.seasonYear === null ||
    raw.week === null ||
    !raw.positionBucket ||
    !VALID_BUCKETS.has(raw.positionBucket) ||
    raw.playerId === null ||
    !raw.playerName ||
    !raw.playerPosition ||
    raw.managerId === null ||
    raw.actualFpts === null
  ) {
    return null;
  }

  return {
    scope: raw.scope as WeeklyPropsDbScope,
    seasonYear: raw.seasonYear,
    week: raw.week,
    leagueName: raw.leagueName ?? "",
    positionBucket: raw.positionBucket as GoatPositionBucket,
    playerId: raw.playerId,
    playerName: raw.playerName,
    playerPosition: raw.playerPosition,
    managerId: raw.managerId,
    managerName: raw.managerName ?? `Manager #${raw.managerId}`,
    teamName: raw.teamName ?? "TBD",
    actualFpts: Number(raw.actualFpts),
    projFpts: raw.projFpts !== null ? Number(raw.projFpts) : null,
  };
}

function compareRecencyDesc(
  a: { seasonYear: number; week: number },
  b: { seasonYear: number; week: number }
): number {
  if (b.seasonYear !== a.seasonYear) return b.seasonYear - a.seasonYear;
  return b.week - a.week;
}

// ---------------------------------------------------------------------------
// Formatting Helpers
// ---------------------------------------------------------------------------

function buildPropMetricFormatting(
  metricMode: PropMetricMode,
  extremeValue: number,
  avgValue: number,
  perfectOptCount: number
): {
  extremeFormatted: string;
  avgFormatted: string;
  supplementalText: string;
} {
  if (metricMode === "pct") {
    const extremeFormatted = String(perfectOptCount);
    const avgFormatted = formatOptPct(avgValue);
    return {
      extremeFormatted,
      avgFormatted,
      supplementalText: `${perfectOptCount}× Perfect · Avg ${avgFormatted}`,
    };
  }

  const extremeFormatted = formatPropValue(extremeValue, metricMode);
  const avgFormatted = formatPropValue(avgValue, metricMode);
  const prefix = metricMode === "low" ? "Low" : "High";
  return {
    extremeFormatted,
    avgFormatted,
    supplementalText: `${prefix} ${extremeFormatted} · Avg ${avgFormatted}`,
  };
}

function toPropReceipt(
  row: WeeklyPropScopedRow,
  metricMode: PropMetricMode
): PropBackingReceipt {
  return {
    seasonYear: row.seasonYear,
    week: row.week,
    leagueName: row.leagueName,
    managerName: row.managerName,
    teamName: row.teamName,
    playerName: row.playerName,
    playerPosition: row.playerPosition,
    value: row.value,
    valueFormatted: formatPropValue(row.value, metricMode),
    supplemental: row.supplemental,
    projFpts: null,
    isPerfectOpt: row.isPerfectOpt,
  };
}

function toGoatReceipt(row: WeeklyGoatPositionRow): PropBackingReceipt {
  return {
    seasonYear: row.seasonYear,
    week: row.week,
    leagueName: row.leagueName,
    managerName: row.managerName,
    teamName: row.teamName,
    playerName: row.playerName,
    playerPosition: row.playerPosition,
    value: row.actualFpts,
    valueFormatted: formatScore(row.actualFpts),
    supplemental:
      row.projFpts !== null ? `Proj ${formatScore(row.projFpts)}` : null,
    projFpts: row.projFpts,
    isPerfectOpt: false,
  };
}

// ---------------------------------------------------------------------------
// View Mode 1: View by Weekly Props
// ---------------------------------------------------------------------------

function buildPropLeaderEntries(
  rows: WeeklyPropScopedRow[],
  metricMode: PropMetricMode
): PropLeaderEntry[] {
  const byManager = new Map<number, WeeklyPropScopedRow[]>();
  for (const row of rows) {
    const bucket = byManager.get(row.managerId);
    if (bucket) {
      bucket.push(row);
    } else {
      byManager.set(row.managerId, [row]);
    }
  }

  const entries: PropLeaderEntry[] = [];
  for (const [managerId, managerRows] of byManager.entries()) {
    const sortedRows = [...managerRows].sort(compareRecencyDesc);
    const latest = sortedRows[0];
    const count = sortedRows.length;

    let sum = 0;
    let extremeValue = sortedRows[0].value;
    let perfectOptCount = 0;

    for (const r of sortedRows) {
      sum += r.value;
      if (metricMode === "low") {
        if (r.value < extremeValue) extremeValue = r.value;
      } else {
        if (r.value > extremeValue) extremeValue = r.value;
      }
      if (r.isPerfectOpt) perfectOptCount += 1;
    }

    const avgValue = sum / count;
    const { extremeFormatted, avgFormatted, supplementalText } =
      buildPropMetricFormatting(
        metricMode,
        extremeValue,
        avgValue,
        perfectOptCount
      );

    entries.push({
      rank: 0,
      managerId,
      managerName: latest.managerName,
      teamName: latest.teamName,
      count,
      extremeValue,
      avgValue,
      perfectOptCount,
      extremeFormatted,
      avgFormatted,
      supplementalText,
      receipts: sortedRows.map((r) => toPropReceipt(r, metricMode)),
    });
  }

  entries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (metricMode === "low") {
      if (a.extremeValue !== b.extremeValue) {
        return a.extremeValue - b.extremeValue;
      }
    } else if (metricMode === "pct") {
      if (b.perfectOptCount !== a.perfectOptCount) {
        return b.perfectOptCount - a.perfectOptCount;
      }
      if (b.avgValue !== a.avgValue) return b.avgValue - a.avgValue;
    } else {
      if (b.extremeValue !== a.extremeValue) {
        return b.extremeValue - a.extremeValue;
      }
    }
    if (b.avgValue !== a.avgValue) return b.avgValue - a.avgValue;
    return a.managerName.localeCompare(b.managerName);
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

function buildPropsCards(
  propRows: WeeklyPropScopedRow[]
): WeeklyPropAwardCardData[] {
  const rowsByAward = new Map<WeeklyPropAwardName, WeeklyPropScopedRow[]>();
  for (const row of propRows) {
    const bucket = rowsByAward.get(row.award);
    if (bucket) {
      bucket.push(row);
    } else {
      rowsByAward.set(row.award, [row]);
    }
  }

  return WEEKLY_PROP_AWARDS.map((spec: WeeklyPropAwardSpec) => {
    const awardRows = rowsByAward.get(spec.award) ?? [];
    const allTimeEntries = buildPropLeaderEntries(awardRows, spec.metricMode);

    const bySeason = new Map<number, WeeklyPropScopedRow[]>();
    for (const row of awardRows) {
      const bucket = bySeason.get(row.seasonYear);
      if (bucket) {
        bucket.push(row);
      } else {
        bySeason.set(row.seasonYear, [row]);
      }
    }

    const seasonYears = [...bySeason.keys()].sort((a, b) => b - a);
    const seasons: PropSeasonLeaderboard[] = [];
    for (const seasonYear of seasonYears) {
      const entries = buildPropLeaderEntries(
        bySeason.get(seasonYear) ?? [],
        spec.metricMode
      );
      if (entries.length > 0) {
        seasons.push({
          seasonYear,
          leader: entries[0],
          entries,
        });
      }
    }

    return {
      award: spec.award,
      definition: spec.definition,
      metricMode: spec.metricMode,
      isPlayerAward: spec.isPlayerAward,
      extremeLabel: spec.extremeLabel,
      podium: {
        first: allTimeEntries[0] ?? null,
        second: allTimeEntries[1] ?? null,
        third: allTimeEntries[2] ?? null,
      },
      seasons,
    };
  });
}

// ---------------------------------------------------------------------------
// View Mode 2: View by Manager
// ---------------------------------------------------------------------------

function buildManagerCardProps(
  rows: WeeklyPropScopedRow[]
): ManagerPropSummaryRow[] {
  const byAward = new Map<WeeklyPropAwardName, WeeklyPropScopedRow[]>();
  for (const row of rows) {
    const bucket = byAward.get(row.award);
    if (bucket) {
      bucket.push(row);
    } else {
      byAward.set(row.award, [row]);
    }
  }

  const summaries: ManagerPropSummaryRow[] = WEEKLY_PROP_AWARDS.map((spec) => {
    const awardRows = [...(byAward.get(spec.award) ?? [])].sort(
      compareRecencyDesc
    );
    const count = awardRows.length;

    if (count === 0) {
      return {
        award: spec.award,
        definition: spec.definition,
        metricMode: spec.metricMode,
        isPlayerAward: spec.isPlayerAward,
        extremeLabel: spec.extremeLabel,
        count: 0,
        extremeValue: null,
        avgValue: null,
        perfectOptCount: 0,
        extremeFormatted: "—",
        avgFormatted: "—",
        supplementalText: "—",
        receipts: [],
      };
    }

    let sum = 0;
    let extremeValue = awardRows[0].value;
    let perfectOptCount = 0;

    for (const r of awardRows) {
      sum += r.value;
      if (spec.metricMode === "low") {
        if (r.value < extremeValue) extremeValue = r.value;
      } else {
        if (r.value > extremeValue) extremeValue = r.value;
      }
      if (r.isPerfectOpt) perfectOptCount += 1;
    }

    const avgValue = sum / count;
    const { extremeFormatted, avgFormatted, supplementalText } =
      buildPropMetricFormatting(
        spec.metricMode,
        extremeValue,
        avgValue,
        perfectOptCount
      );

    return {
      award: spec.award,
      definition: spec.definition,
      metricMode: spec.metricMode,
      isPlayerAward: spec.isPlayerAward,
      extremeLabel: spec.extremeLabel,
      count,
      extremeValue,
      avgValue,
      perfectOptCount,
      extremeFormatted,
      avgFormatted,
      supplementalText,
      receipts: awardRows.map((r) => toPropReceipt(r, spec.metricMode)),
    };
  });

  summaries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.award.localeCompare(b.award);
  });

  return summaries;
}

function buildManagerView(
  propRows: WeeklyPropScopedRow[],
  requestedManagerId: number | null
): ManagerViewData {
  const byManager = new Map<number, WeeklyPropScopedRow[]>();
  for (const row of propRows) {
    const bucket = byManager.get(row.managerId);
    if (bucket) {
      bucket.push(row);
    } else {
      byManager.set(row.managerId, [row]);
    }
  }

  const managers: ManagerOption[] = [];
  for (const [managerId, rows] of byManager.entries()) {
    const latest = [...rows].sort(compareRecencyDesc)[0];
    managers.push({
      managerId,
      managerName: latest.managerName,
      totalProps: rows.length,
    });
  }

  managers.sort((a, b) => {
    if (b.totalProps !== a.totalProps) return b.totalProps - a.totalProps;
    return a.managerName.localeCompare(b.managerName);
  });

  const requestedExists =
    requestedManagerId !== null && byManager.has(requestedManagerId);
  const selectedManagerId = requestedExists
    ? requestedManagerId
    : (managers[0]?.managerId ?? null);

  if (selectedManagerId === null) {
    return {
      managers,
      selectedManagerId: null,
      selectedManagerName: "",
      cards: [],
    };
  }

  const selectedRows = byManager.get(selectedManagerId) ?? [];
  const selectedManagerName =
    managers.find((m) => m.managerId === selectedManagerId)?.managerName ?? "";

  const cards: ManagerPropsCardData[] = [
    {
      key: "all-time",
      label: "All-Time",
      seasonYear: null,
      teamName: null,
      totalProps: selectedRows.length,
      props: buildManagerCardProps(selectedRows),
    },
  ];

  const bySeason = new Map<number, WeeklyPropScopedRow[]>();
  for (const row of selectedRows) {
    const bucket = bySeason.get(row.seasonYear);
    if (bucket) {
      bucket.push(row);
    } else {
      bySeason.set(row.seasonYear, [row]);
    }
  }

  const seasonYears = [...bySeason.keys()].sort((a, b) => b - a);
  for (const seasonYear of seasonYears) {
    const seasonRows = [...(bySeason.get(seasonYear) ?? [])].sort(
      compareRecencyDesc
    );
    cards.push({
      key: String(seasonYear),
      label: `${seasonYear} Season`,
      seasonYear,
      teamName: seasonRows[0]?.teamName ?? null,
      totalProps: seasonRows.length,
      props: buildManagerCardProps(seasonRows),
    });
  }

  return {
    managers,
    selectedManagerId,
    selectedManagerName,
    cards,
  };
}

// ---------------------------------------------------------------------------
// View Mode 3: The GOAT
// ---------------------------------------------------------------------------

function buildGoatLeaderEntries(
  rows: WeeklyGoatPositionRow[]
): GoatLeaderEntry[] {
  const byPlayer = new Map<number, WeeklyGoatPositionRow[]>();
  for (const row of rows) {
    const bucket = byPlayer.get(row.playerId);
    if (bucket) {
      bucket.push(row);
    } else {
      byPlayer.set(row.playerId, [row]);
    }
  }

  const entries: GoatLeaderEntry[] = [];
  for (const [playerId, playerRows] of byPlayer.entries()) {
    const sortedRows = [...playerRows].sort(compareRecencyDesc);
    const latest = sortedRows[0];
    const count = sortedRows.length;

    let sum = 0;
    let highValue = sortedRows[0].actualFpts;
    for (const r of sortedRows) {
      sum += r.actualFpts;
      if (r.actualFpts > highValue) highValue = r.actualFpts;
    }

    const avgValue = sum / count;
    const highFormatted = formatScore(highValue);
    const avgFormatted = formatScore(avgValue);

    entries.push({
      rank: 0,
      playerId,
      playerName: latest.playerName,
      playerPosition: latest.playerPosition,
      count,
      highValue,
      avgValue,
      highFormatted,
      avgFormatted,
      supplementalText: `High ${highFormatted} · Avg ${avgFormatted}`,
      receipts: sortedRows.map(toGoatReceipt),
    });
  }

  entries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.highValue !== a.highValue) return b.highValue - a.highValue;
    if (b.avgValue !== a.avgValue) return b.avgValue - a.avgValue;
    return a.playerName.localeCompare(b.playerName);
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

function buildDonutChart(
  key: string,
  label: string,
  seasonYear: number | null,
  allBucketRows: WeeklyGoatPositionRow[]
): GoatDonutChartData {
  const counts = new Map<string, number>();
  const fptsSums = new Map<string, number>();
  for (const pos of GOAT_DONUT_POSITIONS) {
    counts.set(pos, 0);
    fptsSums.set(pos, 0);
  }

  let totalCount = 0;
  for (const row of allBucketRows) {
    if (counts.has(row.playerPosition)) {
      counts.set(row.playerPosition, (counts.get(row.playerPosition) ?? 0) + 1);
      fptsSums.set(
        row.playerPosition,
        (fptsSums.get(row.playerPosition) ?? 0) + row.actualFpts
      );
      totalCount += 1;
    }
  }

  const slices: GoatDonutSlice[] = GOAT_DONUT_POSITIONS.map((position) => {
    const count = counts.get(position) ?? 0;
    const percentage =
      totalCount > 0 ? Math.round((count / totalCount) * 1000) / 10 : 0;
    const avgFpts = count > 0 ? (fptsSums.get(position) ?? 0) / count : null;
    return {
      position,
      count,
      percentage,
      avgFpts,
    };
  });

  const receipts = [...allBucketRows]
    .sort((a, b) => b.seasonYear - a.seasonYear || b.week - a.week)
    .map(toGoatReceipt);

  return {
    key,
    label,
    seasonYear,
    totalCount,
    slices,
    receipts,
  };
}

function buildGoatView(goatRows: WeeklyGoatPositionRow[]): GoatViewData {
  const byBucket = new Map<GoatPositionBucket, WeeklyGoatPositionRow[]>();
  for (const row of goatRows) {
    const bucket = byBucket.get(row.positionBucket);
    if (bucket) {
      bucket.push(row);
    } else {
      byBucket.set(row.positionBucket, [row]);
    }
  }

  const positionCards: GoatPositionCardData[] = GOAT_POSITION_BUCKETS.map(
    (bucketSpec) => {
      const bucketRows = byBucket.get(bucketSpec.bucket) ?? [];
      const allTimeEntries = buildGoatLeaderEntries(bucketRows);

      const bySeason = new Map<number, WeeklyGoatPositionRow[]>();
      for (const row of bucketRows) {
        const list = bySeason.get(row.seasonYear);
        if (list) {
          list.push(row);
        } else {
          bySeason.set(row.seasonYear, [row]);
        }
      }

      const seasonYears = [...bySeason.keys()].sort((a, b) => b - a);
      const seasons: GoatSeasonLeaderboard[] = [];
      for (const seasonYear of seasonYears) {
        const entries = buildGoatLeaderEntries(bySeason.get(seasonYear) ?? []);
        if (entries.length > 0) {
          seasons.push({
            seasonYear,
            leader: entries[0],
            entries,
          });
        }
      }

      return {
        bucket: bucketSpec.bucket,
        label: bucketSpec.label,
        subtitle: bucketSpec.subtitle,
        podium: {
          first: allTimeEntries[0] ?? null,
          second: allTimeEntries[1] ?? null,
          third: allTimeEntries[2] ?? null,
        },
        seasons,
      };
    }
  );

  // Donut charts from positionBucket === "ALL" rows
  const allBucketRows = byBucket.get("ALL") ?? [];
  const donuts: GoatDonutChartData[] = [
    buildDonutChart("all-time", "All-Time", null, allBucketRows),
  ];

  const allBySeason = new Map<number, WeeklyGoatPositionRow[]>();
  for (const row of allBucketRows) {
    const list = allBySeason.get(row.seasonYear);
    if (list) {
      list.push(row);
    } else {
      allBySeason.set(row.seasonYear, [row]);
    }
  }

  const donutSeasonYears = [...allBySeason.keys()].sort((a, b) => b - a);
  for (const seasonYear of donutSeasonYears) {
    donuts.push(
      buildDonutChart(
        String(seasonYear),
        `${seasonYear} Season`,
        seasonYear,
        allBySeason.get(seasonYear) ?? []
      )
    );
  }

  return {
    positionCards,
    donuts,
  };
}

// ---------------------------------------------------------------------------
// Public Entry Point
// ---------------------------------------------------------------------------

export async function getWeeklyPropsPageData(
  filters: WeeklyPropsFilters
): Promise<WeeklyPropsPageData> {
  const dbScope = scopeToDbScope(filters.scope);

  if (filters.view === "goat") {
    const rawGoatRows = await db
      .select()
      .from(vfflVwWeeklyGoatByPosition)
      .where(eq(vfflVwWeeklyGoatByPosition.scope, dbScope));

    const goatRows: WeeklyGoatPositionRow[] = [];
    for (const raw of rawGoatRows) {
      const normalized = normalizeGoatRow(raw);
      if (normalized) goatRows.push(normalized);
    }

    return {
      filters,
      scopeLabel: scopeToLabel(filters.scope),
      propsCards: [],
      managerView: {
        managers: [],
        selectedManagerId: null,
        selectedManagerName: "",
        cards: [],
      },
      goatView: buildGoatView(goatRows),
    };
  }

  const rawPropRows = await db
    .select()
    .from(vfflVwWeeklyPropsScoped)
    .where(eq(vfflVwWeeklyPropsScoped.scope, dbScope));

  const propRows: WeeklyPropScopedRow[] = [];
  for (const raw of rawPropRows) {
    const normalized = normalizePropRow(raw);
    if (normalized) propRows.push(normalized);
  }

  return {
    filters,
    scopeLabel: scopeToLabel(filters.scope),
    propsCards: filters.view === "props" ? buildPropsCards(propRows) : [],
    managerView:
      filters.view === "manager"
        ? buildManagerView(propRows, filters.managerId)
        : {
            managers: [],
            selectedManagerId: null,
            selectedManagerName: "",
            cards: [],
          },
    goatView: {
      positionCards: [],
      donuts: [],
    },
  };
}
