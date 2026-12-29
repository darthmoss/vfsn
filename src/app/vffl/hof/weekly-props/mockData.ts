import {
  GOAT_DONUT_POSITIONS,
  GOAT_POSITION_BUCKETS,
  WEEKLY_PROP_AWARDS,
  formatPropValue,
  formatScore,
  scopeToDbScope,
  scopeToLabel,
  type GoatDonutChartData,
  type GoatLeaderEntry,
  type GoatNaturalPosition,
  type GoatPositionBucket,
  type GoatPositionCardData,
  type GoatSeasonLeaderboard,
  type ManagerOption,
  type ManagerPropSummaryRow,
  type ManagerPropsCardData,
  type ManagerViewData,
  type PropBackingReceipt,
  type PropLeaderEntry,
  type PropSeasonLeaderboard,
  type WeeklyGoatPositionRow,
  type WeeklyPropAwardCardData,
  type WeeklyPropAwardSpec,
  type WeeklyPropScopedRow,
  type WeeklyPropsFilters,
  type WeeklyPropsPageData,
  type WeeklyPropsScope,
} from "@/types/hof-weekly-props";

interface MockManager {
  managerId: number;
  managerName: string;
  division: "RED" | "BLACK";
  leagueId: number;
  leagueName: string;
  teamsBySeason: Record<number, string>;
}

const SEASONS = [2025, 2024, 2023] as const;

const MOCK_MANAGERS: readonly MockManager[] = [
  {
    managerId: 101,
    managerName: "Matt M.",
    division: "RED",
    leagueId: 1,
    leagueName: "Red Division",
    teamsBySeason: {
      2025: "Gridiron Alchemists",
      2024: "Gridiron Alchemists",
      2023: "Red Zone Syndicate",
    },
  },
  {
    managerId: 102,
    managerName: "Kyle R.",
    division: "RED",
    leagueId: 1,
    leagueName: "Red Division",
    teamsBySeason: {
      2025: "Blitzkrieg Empire",
      2024: "Blitzkrieg Empire",
      2023: "Sunday Sabotage",
    },
  },
  {
    managerId: 103,
    managerName: "Derek T.",
    division: "RED",
    leagueId: 1,
    leagueName: "Red Division",
    teamsBySeason: {
      2025: "Fourth & Forever",
      2024: "Fourth & Forever",
      2023: "Fourth & Forever",
    },
  },
  {
    managerId: 104,
    managerName: "Jordan B.",
    division: "RED",
    leagueId: 1,
    leagueName: "Red Division",
    teamsBySeason: {
      2025: "Phantom Audibles",
      2024: "Phantom Audibles",
      2023: "Midnight Hail Mary",
    },
  },
  {
    managerId: 105,
    managerName: "Chris W.",
    division: "RED",
    leagueId: 1,
    leagueName: "Red Division",
    teamsBySeason: {
      2025: "Waiver Wire Sharks",
      2024: "Waiver Wire Sharks",
      2023: "Waiver Wire Sharks",
    },
  },
  {
    managerId: 201,
    managerName: "Alex V.",
    division: "BLACK",
    leagueId: 2,
    leagueName: "Black Division",
    teamsBySeason: {
      2025: "Blackout Dynasty",
      2024: "Blackout Dynasty",
      2023: "Obsidian Crush",
    },
  },
  {
    managerId: 202,
    managerName: "Brandon S.",
    division: "BLACK",
    leagueId: 2,
    leagueName: "Black Division",
    teamsBySeason: {
      2025: "Turf War Legends",
      2024: "Turf War Legends",
      2023: "Turf War Legends",
    },
  },
  {
    managerId: 203,
    managerName: "Tyler H.",
    division: "BLACK",
    leagueId: 2,
    leagueName: "Black Division",
    teamsBySeason: {
      2025: "Goal Line Vultures",
      2024: "Goal Line Vultures",
      2023: "Snap Count Cartel",
    },
  },
  {
    managerId: 204,
    managerName: "Marcus D.",
    division: "BLACK",
    leagueId: 2,
    leagueName: "Black Division",
    teamsBySeason: {
      2025: "Air Raid Express",
      2024: "Air Raid Express",
      2023: "Air Raid Express",
    },
  },
  {
    managerId: 205,
    managerName: "Sam P.",
    division: "BLACK",
    leagueId: 2,
    leagueName: "Black Division",
    teamsBySeason: {
      2025: "Pocket Collapse",
      2024: "Pocket Collapse",
      2023: "Iron Curtain FC",
    },
  },
];

interface MockPlayer {
  playerId: number;
  playerName: string;
  position: GoatNaturalPosition;
}

const MOCK_PLAYERS: Record<GoatNaturalPosition, readonly MockPlayer[]> = {
  QB: [
    { playerId: 1001, playerName: "Josh Allen", position: "QB" },
    { playerId: 1002, playerName: "Lamar Jackson", position: "QB" },
    { playerId: 1003, playerName: "Jalen Hurts", position: "QB" },
    { playerId: 1004, playerName: "Joe Burrow", position: "QB" },
  ],
  RB: [
    { playerId: 2001, playerName: "Saquon Barkley", position: "RB" },
    { playerId: 2002, playerName: "Derrick Henry", position: "RB" },
    { playerId: 2003, playerName: "Christian McCaffrey", position: "RB" },
    { playerId: 2004, playerName: "Jahmyr Gibbs", position: "RB" },
  ],
  WR: [
    { playerId: 3001, playerName: "Ja'Marr Chase", position: "WR" },
    { playerId: 3002, playerName: "Justin Jefferson", position: "WR" },
    { playerId: 3003, playerName: "CeeDee Lamb", position: "WR" },
    { playerId: 3004, playerName: "Amon-Ra St. Brown", position: "WR" },
  ],
  TE: [
    { playerId: 4001, playerName: "Brock Bowers", position: "TE" },
    { playerId: 4002, playerName: "George Kittle", position: "TE" },
    { playerId: 4003, playerName: "Trey McBride", position: "TE" },
    { playerId: 4004, playerName: "Travis Kelce", position: "TE" },
  ],
  "D/ST": [
    { playerId: 5001, playerName: "Broncos D/ST", position: "D/ST" },
    { playerId: 5002, playerName: "Vikings D/ST", position: "D/ST" },
    { playerId: 5003, playerName: "Ravens D/ST", position: "D/ST" },
    { playerId: 5004, playerName: "Steelers D/ST", position: "D/ST" },
  ],
  K: [
    { playerId: 6001, playerName: "Brandon Aubrey", position: "K" },
    { playerId: 6002, playerName: "Chris Boswell", position: "K" },
    { playerId: 6003, playerName: "Ka'imi Fairbairn", position: "K" },
    { playerId: 6004, playerName: "Justin Tucker", position: "K" },
  ],
};

function deterministicHash(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getScopedManagers(scope: WeeklyPropsScope): readonly MockManager[] {
  if (scope === "red") {
    return MOCK_MANAGERS.filter((m) => m.division === "RED");
  }
  if (scope === "black") {
    return MOCK_MANAGERS.filter((m) => m.division === "BLACK");
  }
  return MOCK_MANAGERS;
}

function buildMockPropRows(scope: WeeklyPropsScope): WeeklyPropScopedRow[] {
  const dbScope = scopeToDbScope(scope);
  const managers = getScopedManagers(scope);
  const scopeOffset = scope === "vffl" ? 0 : scope === "red" ? 13 : 29;
  const rows: WeeklyPropScopedRow[] = [];

  for (const seasonYear of SEASONS) {
    const weeksInSeason = seasonYear === 2025 ? 14 : 17;
    for (let week = 1; week <= weeksInSeason; week++) {
      for (let awardIdx = 0; awardIdx < WEEKLY_PROP_AWARDS.length; awardIdx++) {
        const spec = WEEKLY_PROP_AWARDS[awardIdx];
        const seed =
          seasonYear * 1000 + week * 37 + awardIdx * 17 + scopeOffset;
        const h = deterministicHash(seed);

        // Bias slightly toward top managers so podiums have realistic separation
        const rawIdx = Math.floor(Math.pow(h, 1.35) * managers.length);
        const managerIdx =
          (rawIdx + awardIdx + (seasonYear % 3)) % managers.length;
        const mgr = managers[managerIdx];
        const teamName = mgr.teamsBySeason[seasonYear] ?? "VFFL Contender";

        let value = 0;
        let supplemental: string | null = null;
        let playerId: number | null = null;
        let playerName: string | null = null;
        let playerPosition: string | null = null;
        let isPerfectOpt = false;

        const h2 = deterministicHash(seed + 501);
        const h3 = deterministicHash(seed + 919);

        switch (spec.award) {
          case "Head of the Table": {
            value = Number((148 + h2 * 44).toFixed(2));
            const opp = Number((value - (14 + h3 * 36)).toFixed(2));
            supplemental = `Defeated opponent ${formatScore(value)}–${formatScore(opp)}`;
            break;
          }
          case "Overachiever": {
            value = Number((22 + h2 * 38).toFixed(2));
            const proj = Number((112 + h3 * 22).toFixed(2));
            supplemental = `Proj ${formatScore(proj)} → Actual ${formatScore(proj + value)}`;
            break;
          }
          case "Body Bag": {
            value = Number((34 + h2 * 52).toFixed(2));
            const winScore = Number((146 + h3 * 30).toFixed(2));
            supplemental = `Won ${formatScore(winScore)}–${formatScore(winScore - value)}`;
            break;
          }
          case "Tough Luck": {
            value = Number((126 + h2 * 31).toFixed(2));
            const oppScore = Number((value + 1.5 + h3 * 14).toFixed(2));
            supplemental = `Lost ${formatScore(value)}–${formatScore(oppScore)}`;
            break;
          }
          case "Heartbreak Kid": {
            value = Number((0.14 + h2 * 4.2).toFixed(2));
            const winScore = Number((114 + h3 * 28).toFixed(2));
            supplemental = `Edged opponent ${formatScore(winScore)}–${formatScore(winScore - value)}`;
            break;
          }
          case "Any Given Sunday": {
            value = Number((74 + h2 * 26).toFixed(2));
            const oppScore = Number((value - (1.2 + h3 * 11)).toFixed(2));
            supplemental = `Won ${formatScore(value)}–${formatScore(oppScore)}`;
            break;
          }
          case "Armchair Architect": {
            const perfect = h2 > 0.68;
            isPerfectOpt = perfect;
            value = perfect ? 1.0 : Number((0.945 + h2 * 0.052).toFixed(4));
            const optScore = Number((132 + h3 * 32).toFixed(2));
            const actScore = Number((optScore * value).toFixed(2));
            supplemental = `${formatScore(actScore)} / ${formatScore(optScore)} optimal`;
            break;
          }
          case "The GOAT": {
            const posRoll = h3;
            const pos: GoatNaturalPosition =
              posRoll < 0.34
                ? "QB"
                : posRoll < 0.62
                  ? "WR"
                  : posRoll < 0.85
                    ? "RB"
                    : posRoll < 0.94
                      ? "TE"
                      : posRoll < 0.98
                        ? "D/ST"
                        : "K";
            const pool = MOCK_PLAYERS[pos];
            const player = pool[Math.floor(h2 * pool.length) % pool.length];
            playerId = player.playerId;
            playerName = player.playerName;
            playerPosition = player.position;
            value = Number((31 + h2 * 22).toFixed(2));
            const proj = Number((17 + h3 * 8).toFixed(2));
            supplemental = `Proj ${formatScore(proj)} (+${formatScore(value - proj)})`;
            break;
          }
          case "You Shall Not Pass": {
            const pool = MOCK_PLAYERS["D/ST"];
            const def = pool[Math.floor(h2 * pool.length) % pool.length];
            playerId = def.playerId;
            playerName = def.playerName;
            playerPosition = "D/ST";
            value = Number((15 + h2 * 15).toFixed(2));
            const proj = Number((6.5 + h3 * 3.5).toFixed(2));
            supplemental = `Proj ${formatScore(proj)} (+${formatScore(value - proj)})`;
            break;
          }
        }

        rows.push({
          scope: dbScope,
          seasonYear,
          week,
          leagueId: mgr.leagueId,
          leagueName: mgr.leagueName,
          award: spec.award,
          definition: spec.definition,
          managerId: mgr.managerId,
          managerName: mgr.managerName,
          teamName,
          playerId,
          playerName,
          playerPosition,
          value,
          supplemental,
          isPerfectOpt,
        });
      }
    }
  }

  return rows;
}

function buildMockGoatRows(scope: WeeklyPropsScope): WeeklyGoatPositionRow[] {
  const dbScope = scopeToDbScope(scope);
  const managers = getScopedManagers(scope);
  const scopeOffset = scope === "vffl" ? 0 : scope === "red" ? 19 : 41;
  const rows: WeeklyGoatPositionRow[] = [];

  for (const seasonYear of SEASONS) {
    const weeksInSeason = seasonYear === 2025 ? 14 : 17;
    for (let week = 1; week <= weeksInSeason; week++) {
      let bestOverall: WeeklyGoatPositionRow | null = null;

      for (let pIdx = 0; pIdx < GOAT_DONUT_POSITIONS.length; pIdx++) {
        const pos = GOAT_DONUT_POSITIONS[pIdx];
        const seed = seasonYear * 1200 + week * 53 + pIdx * 11 + scopeOffset;
        const h1 = deterministicHash(seed);
        const h2 = deterministicHash(seed + 313);
        const h3 = deterministicHash(seed + 719);

        const pool = MOCK_PLAYERS[pos];
        // Slight bias toward #1 star per position so podiums have clear #1/#2/#3
        const playerIdx = Math.floor(Math.pow(h1, 1.45) * pool.length);
        const player = pool[playerIdx % pool.length];
        const mgr = managers[Math.floor(h2 * managers.length) % managers.length];
        const teamName = mgr.teamsBySeason[seasonYear] ?? "VFFL Contender";

        const baseByPos: Record<GoatNaturalPosition, [number, number]> = {
          QB: [26, 22],
          RB: [24, 21],
          WR: [25, 22],
          TE: [17, 17],
          "D/ST": [14, 15],
          K: [13, 10],
        };
        const [base, spread] = baseByPos[pos];
        const actualFpts = Number((base + h3 * spread).toFixed(2));
        const projFpts = Number((base * 0.62 + h2 * 5.5).toFixed(2));

        const row: WeeklyGoatPositionRow = {
          scope: dbScope,
          seasonYear,
          week,
          leagueName: mgr.leagueName,
          positionBucket: pos,
          playerId: player.playerId,
          playerName: player.playerName,
          playerPosition: player.position,
          managerId: mgr.managerId,
          managerName: mgr.managerName,
          teamName,
          actualFpts,
          projFpts,
        };
        rows.push(row);

        if (!bestOverall || row.actualFpts > bestOverall.actualFpts) {
          bestOverall = row;
        }
      }

      if (bestOverall) {
        rows.push({
          ...bestOverall,
          positionBucket: "ALL",
        });
      }
    }
  }

  return rows;
}

function buildPropSupplementalText(
  spec: WeeklyPropAwardSpec,
  extremeFormatted: string,
  avgFormatted: string,
  perfectOptCount: number
): string {
  if (spec.metricMode === "pct") {
    return `100% Wks: ${perfectOptCount} · Avg: ${avgFormatted}`;
  }
  return `${spec.extremeLabel}: ${extremeFormatted} · Avg: ${avgFormatted}`;
}

function aggregatePropEntries(
  rows: WeeklyPropScopedRow[],
  spec: WeeklyPropAwardSpec
): PropLeaderEntry[] {
  const byManager = new Map<number, WeeklyPropScopedRow[]>();
  for (const row of rows) {
    const list = byManager.get(row.managerId);
    if (list) list.push(row);
    else byManager.set(row.managerId, [row]);
  }

  const entries: Omit<PropLeaderEntry, "rank">[] = [];
  for (const [managerId, list] of byManager.entries()) {
    const sortedReceipts = [...list].sort(
      (a, b) => b.seasonYear - a.seasonYear || b.week - a.week
    );
    const latest = sortedReceipts[0];
    const values = list.map((r) => r.value);
    const extremeValue =
      spec.metricMode === "low" ? Math.min(...values) : Math.max(...values);
    const avgValue = values.reduce((acc, v) => acc + v, 0) / values.length;
    const perfectOptCount = list.filter((r) => r.isPerfectOpt).length;

    const extremeFormatted =
      spec.metricMode === "pct"
        ? String(perfectOptCount)
        : formatPropValue(extremeValue, spec.metricMode);
    const avgFormatted = formatPropValue(avgValue, spec.metricMode);

    const receipts: PropBackingReceipt[] = sortedReceipts.map((r) => ({
      seasonYear: r.seasonYear,
      week: r.week,
      leagueName: r.leagueName,
      managerName: r.managerName,
      teamName: r.teamName,
      playerName: r.playerName,
      playerPosition: r.playerPosition,
      value: r.value,
      valueFormatted: formatPropValue(r.value, spec.metricMode),
      supplemental: r.supplemental,
      projFpts: null,
      isPerfectOpt: r.isPerfectOpt,
    }));

    entries.push({
      managerId,
      managerName: latest.managerName,
      teamName: latest.teamName,
      count: list.length,
      extremeValue,
      avgValue,
      perfectOptCount,
      extremeFormatted,
      avgFormatted,
      supplementalText: buildPropSupplementalText(
        spec,
        extremeFormatted,
        avgFormatted,
        perfectOptCount
      ),
      receipts,
    });
  }

  entries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (spec.metricMode === "low") {
      if (a.extremeValue !== b.extremeValue) return a.extremeValue - b.extremeValue;
    } else if (spec.metricMode === "pct") {
      if (b.perfectOptCount !== a.perfectOptCount) {
        return b.perfectOptCount - a.perfectOptCount;
      }
      if (b.avgValue !== a.avgValue) return b.avgValue - a.avgValue;
    } else {
      if (b.extremeValue !== a.extremeValue) return b.extremeValue - a.extremeValue;
    }
    return a.managerName.localeCompare(b.managerName);
  });

  return entries.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

function buildPropsCards(rows: WeeklyPropScopedRow[]): WeeklyPropAwardCardData[] {
  return WEEKLY_PROP_AWARDS.map((spec) => {
    const awardRows = rows.filter((r) => r.award === spec.award);
    const allTime = aggregatePropEntries(awardRows, spec);

    const seasons: PropSeasonLeaderboard[] = SEASONS.map((seasonYear) => {
      const seasonRows = awardRows.filter((r) => r.seasonYear === seasonYear);
      const entries = aggregatePropEntries(seasonRows, spec);
      return {
        seasonYear,
        leader: entries[0],
        entries,
      };
    }).filter((s) => Boolean(s.leader));

    return {
      award: spec.award,
      definition: spec.definition,
      metricMode: spec.metricMode,
      isPlayerAward: spec.isPlayerAward,
      extremeLabel: spec.extremeLabel,
      podium: {
        first: allTime[0] ?? null,
        second: allTime[1] ?? null,
        third: allTime[2] ?? null,
      },
      seasons,
    };
  });
}

function buildManagerPropRows(
  rows: WeeklyPropScopedRow[]
): ManagerPropSummaryRow[] {
  const summaryRows: ManagerPropSummaryRow[] = WEEKLY_PROP_AWARDS.map((spec) => {
    const matching = rows
      .filter((r) => r.award === spec.award)
      .sort((a, b) => b.seasonYear - a.seasonYear || b.week - a.week);

    if (matching.length === 0) {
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
        supplementalText: "No wins recorded",
        receipts: [],
      };
    }

    const values = matching.map((r) => r.value);
    const extremeValue =
      spec.metricMode === "low" ? Math.min(...values) : Math.max(...values);
    const avgValue = values.reduce((acc, v) => acc + v, 0) / values.length;
    const perfectOptCount = matching.filter((r) => r.isPerfectOpt).length;
    const extremeFormatted =
      spec.metricMode === "pct"
        ? String(perfectOptCount)
        : formatPropValue(extremeValue, spec.metricMode);
    const avgFormatted = formatPropValue(avgValue, spec.metricMode);

    return {
      award: spec.award,
      definition: spec.definition,
      metricMode: spec.metricMode,
      isPlayerAward: spec.isPlayerAward,
      extremeLabel: spec.extremeLabel,
      count: matching.length,
      extremeValue,
      avgValue,
      perfectOptCount,
      extremeFormatted,
      avgFormatted,
      supplementalText: buildPropSupplementalText(
        spec,
        extremeFormatted,
        avgFormatted,
        perfectOptCount
      ),
      receipts: matching.map((r) => ({
        seasonYear: r.seasonYear,
        week: r.week,
        leagueName: r.leagueName,
        managerName: r.managerName,
        teamName: r.teamName,
        playerName: r.playerName,
        playerPosition: r.playerPosition,
        value: r.value,
        valueFormatted: formatPropValue(r.value, spec.metricMode),
        supplemental: r.supplemental,
        projFpts: null,
        isPerfectOpt: r.isPerfectOpt,
      })),
    };
  });

  summaryRows.sort(
    (a, b) => b.count - a.count || a.award.localeCompare(b.award)
  );
  return summaryRows;
}

function buildManagerView(
  rows: WeeklyPropScopedRow[],
  scope: WeeklyPropsScope,
  requestedManagerId: number | null
): ManagerViewData {
  const scopedManagers = getScopedManagers(scope);
  const countByManager = new Map<number, number>();
  for (const row of rows) {
    countByManager.set(row.managerId, (countByManager.get(row.managerId) ?? 0) + 1);
  }

  const managers: ManagerOption[] = scopedManagers
    .map((m) => ({
      managerId: m.managerId,
      managerName: m.managerName,
      totalProps: countByManager.get(m.managerId) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.totalProps - a.totalProps || a.managerName.localeCompare(b.managerName)
    );

  const selected =
    managers.find((m) => m.managerId === requestedManagerId) ??
    managers[0] ??
    null;

  if (!selected) {
    return {
      managers: [],
      selectedManagerId: null,
      selectedManagerName: "",
      cards: [],
    };
  }

  const managerMeta = scopedManagers.find(
    (m) => m.managerId === selected.managerId
  );
  const managerRows = rows.filter((r) => r.managerId === selected.managerId);

  const allTimeCard: ManagerPropsCardData = {
    key: "all-time",
    label: "All-Time",
    seasonYear: null,
    teamName: null,
    totalProps: managerRows.length,
    props: buildManagerPropRows(managerRows),
  };

  const seasonCards: ManagerPropsCardData[] = SEASONS.map((seasonYear) => {
    const seasonRows = managerRows.filter((r) => r.seasonYear === seasonYear);
    return {
      key: String(seasonYear),
      label: `${seasonYear} Season`,
      seasonYear,
      teamName: managerMeta?.teamsBySeason[seasonYear] ?? null,
      totalProps: seasonRows.length,
      props: buildManagerPropRows(seasonRows),
    };
  });

  return {
    managers,
    selectedManagerId: selected.managerId,
    selectedManagerName: selected.managerName,
    cards: [allTimeCard, ...seasonCards],
  };
}

function aggregateGoatEntries(rows: WeeklyGoatPositionRow[]): GoatLeaderEntry[] {
  const byPlayer = new Map<number, WeeklyGoatPositionRow[]>();
  for (const row of rows) {
    const list = byPlayer.get(row.playerId);
    if (list) list.push(row);
    else byPlayer.set(row.playerId, [row]);
  }

  const entries: Omit<GoatLeaderEntry, "rank">[] = [];
  for (const [playerId, list] of byPlayer.entries()) {
    const sorted = [...list].sort(
      (a, b) => b.seasonYear - a.seasonYear || b.week - a.week
    );
    const latest = sorted[0];
    const values = list.map((r) => r.actualFpts);
    const highValue = Math.max(...values);
    const avgValue = values.reduce((acc, v) => acc + v, 0) / values.length;
    const highFormatted = formatScore(highValue);
    const avgFormatted = formatScore(avgValue);

    entries.push({
      playerId,
      playerName: latest.playerName,
      playerPosition: latest.playerPosition,
      count: list.length,
      highValue,
      avgValue,
      highFormatted,
      avgFormatted,
      supplementalText: `High: ${highFormatted} · Avg: ${avgFormatted}`,
      receipts: sorted.map((r) => ({
        seasonYear: r.seasonYear,
        week: r.week,
        leagueName: r.leagueName,
        managerName: r.managerName,
        teamName: r.teamName,
        playerName: r.playerName,
        playerPosition: r.playerPosition,
        value: r.actualFpts,
        valueFormatted: formatScore(r.actualFpts),
        supplemental:
          r.projFpts !== null ? `Proj ${formatScore(r.projFpts)}` : null,
        projFpts: r.projFpts,
        isPerfectOpt: false,
      })),
    });
  }

  entries.sort(
    (a, b) =>
      b.count - a.count ||
      b.highValue - a.highValue ||
      a.playerName.localeCompare(b.playerName)
  );

  return entries.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

function buildGoatDonut(
  key: string,
  label: string,
  seasonYear: number | null,
  overallRows: WeeklyGoatPositionRow[]
): GoatDonutChartData {
  const counts = new Map<GoatNaturalPosition, number>();
  const fptsSums = new Map<GoatNaturalPosition, number>();
  for (const pos of GOAT_DONUT_POSITIONS) {
    counts.set(pos, 0);
    fptsSums.set(pos, 0);
  }
  for (const row of overallRows) {
    const pos = row.playerPosition as GoatNaturalPosition;
    if (counts.has(pos)) {
      counts.set(pos, (counts.get(pos) ?? 0) + 1);
      fptsSums.set(pos, (fptsSums.get(pos) ?? 0) + row.actualFpts);
    }
  }
  const totalCount = overallRows.length;
  const slices = GOAT_DONUT_POSITIONS.map((position) => {
    const count = counts.get(position) ?? 0;
    const percentage = totalCount > 0 ? (count / totalCount) * 100 : 0;
    const avgFpts = count > 0 ? (fptsSums.get(position) ?? 0) / count : null;
    return { position, count, percentage, avgFpts };
  });

  const receipts: PropBackingReceipt[] = [...overallRows]
    .sort((a, b) => b.seasonYear - a.seasonYear || b.week - a.week)
    .map((r) => ({
      seasonYear: r.seasonYear,
      week: r.week,
      leagueName: r.leagueName,
      managerName: r.managerName,
      teamName: r.teamName,
      playerName: r.playerName,
      playerPosition: r.playerPosition,
      value: r.actualFpts,
      valueFormatted: formatScore(r.actualFpts),
      supplemental: null,
      projFpts: r.projFpts,
      isPerfectOpt: false,
    }));

  return {
    key,
    label,
    seasonYear,
    totalCount,
    slices,
    receipts,
  };
}

function buildGoatView(rows: WeeklyGoatPositionRow[]) {
  const positionCards: GoatPositionCardData[] = GOAT_POSITION_BUCKETS.map(
    ({ bucket, label, subtitle }) => {
      const bucketRows = rows.filter(
        (r) => r.positionBucket === (bucket as GoatPositionBucket)
      );
      const allTime = aggregateGoatEntries(bucketRows);
      const seasons: GoatSeasonLeaderboard[] = SEASONS.map((seasonYear) => {
        const seasonRows = bucketRows.filter(
          (r) => r.seasonYear === seasonYear
        );
        const entries = aggregateGoatEntries(seasonRows);
        return {
          seasonYear,
          leader: entries[0],
          entries,
        };
      }).filter((s) => Boolean(s.leader));

      return {
        bucket,
        label,
        subtitle,
        podium: {
          first: allTime[0] ?? null,
          second: allTime[1] ?? null,
          third: allTime[2] ?? null,
        },
        seasons,
      };
    }
  );

  const allOverallRows = rows.filter((r) => r.positionBucket === "ALL");
  const donuts: GoatDonutChartData[] = [
    buildGoatDonut("all-time", "All-Time", null, allOverallRows),
    ...SEASONS.map((seasonYear) =>
      buildGoatDonut(
        String(seasonYear),
        `${seasonYear} Season`,
        seasonYear,
        allOverallRows.filter((r) => r.seasonYear === seasonYear)
      )
    ),
  ];

  return { positionCards, donuts };
}

export function getMockWeeklyPropsPageData(
  filters: WeeklyPropsFilters
): WeeklyPropsPageData {
  const propRows = buildMockPropRows(filters.scope);
  const goatRows = buildMockGoatRows(filters.scope);

  const propsCards = buildPropsCards(propRows);
  const managerView = buildManagerView(
    propRows,
    filters.scope,
    filters.managerId
  );
  const goatView = buildGoatView(goatRows);

  return {
    filters: {
      ...filters,
      managerId: managerView.selectedManagerId,
    },
    scopeLabel: scopeToLabel(filters.scope),
    propsCards,
    managerView,
    goatView,
  };
}
