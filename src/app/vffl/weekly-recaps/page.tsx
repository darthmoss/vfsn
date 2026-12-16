import { and, asc, desc, eq, gt, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  vfflLeagues,
  vfflMatchups,
  vfflPodcasts,
  vfflVwDivPowerRankings,
  vfflVwMatchups,
  vfflVwStandings,
  vfflVwWeeklyProps,
  vfflWeeklyRecaps,
} from "@/db/schema";
import SeasonWeekBadge from "@/components/vffl/SeasonWeekBadge";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import WeeklyRecapArticle from "@/components/vffl/WeeklyRecapArticle";
import WeeklyRecapPodcastPlayer from "@/components/vffl/WeeklyRecapPodcastPlayer";
import WeeklyRecapToc from "@/components/vffl/WeeklyRecapToc";
import {
  PLAYOFF_MATCHUP_TYPES,
  ROUND_ROBIN_MATCHUP_TYPES,
  buildPlayoffBracket,
  type PlayoffBracketData,
  type PlayoffMatchupRecord,
} from "@/app/vffl/standings/playoffs";
import {
  buildPlayoffScenarios,
  type PlayoffScenarioSummary,
} from "@/app/vffl/standings/playoffScenarios";
import {
  MOCK_BLACK_POWER_RANKINGS,
  MOCK_BLACK_STANDINGS,
  MOCK_BLACK_WEEKLY_PROPS,
  MOCK_RED_POWER_RANKINGS,
  MOCK_RED_STANDINGS,
  MOCK_RED_WEEKLY_PROPS,
  MOCK_WEEKLY_RECAP_ROW,
  getWeeklyRecapStage,
  type DivPowerRankingsRow,
  type DivisionRecapBundle,
  type MatchupRow,
  type PodcastRow,
  type StandingsRow,
  type WeeklyPropsRow,
  type WeeklyRecapRow,
} from "./mockData";

export const dynamic = "force-dynamic";

function isRedLeague(leagueName: string | null | undefined): boolean {
  return Boolean(leagueName && leagueName.toLowerCase().includes("red"));
}

function isBlackLeague(leagueName: string | null | undefined): boolean {
  return Boolean(leagueName && leagueName.toLowerCase().includes("black"));
}

/**
 * Resolve active seasonYear, week, and available season/week dropdown options
 * by unioning vffl.leagues, distinct season_year values from vffl.matchups,
 * and published recaps from vffl.weekly_recaps.
 */
async function resolveSeasonAndWeekContext(
  requestedSeason?: number,
  requestedWeek?: number
): Promise<{
  seasonYear: number;
  week: number;
  seasonOptions: number[];
  weekOptions: number[];
}> {
  const [leagues, matchupSeasons, recapMeta] = await Promise.all([
    db
      .select({
        leagueId: vfflLeagues.leagueId,
        name: vfflLeagues.name,
        seasonYear: vfflLeagues.seasonYear,
        currentWeek: vfflLeagues.currentWeek,
      })
      .from(vfflLeagues)
      .orderBy(desc(vfflLeagues.seasonYear), desc(vfflLeagues.currentWeek)),
    db
      .selectDistinct({ seasonYear: vfflMatchups.seasonYear })
      .from(vfflMatchups)
      .orderBy(desc(vfflMatchups.seasonYear)),
    db
      .select({
        seasonYear: vfflWeeklyRecaps.seasonYear,
        week: vfflWeeklyRecaps.week,
      })
      .from(vfflWeeklyRecaps)
      .orderBy(desc(vfflWeeklyRecaps.seasonYear), desc(vfflWeeklyRecaps.week))
      .catch(() => []),
  ]);

  const distinctSeasons = Array.from(
    new Set([
      ...leagues.map((l) => l.seasonYear),
      ...matchupSeasons
        .map((m) => m.seasonYear)
        .filter((s): s is number => s !== null),
      ...recapMeta.map((r) => r.seasonYear),
    ])
  ).sort((a, b) => b - a);

  const latestLeague = leagues[0];
  const defaultSeason =
    recapMeta[0]?.seasonYear ??
    latestLeague?.seasonYear ??
    MOCK_WEEKLY_RECAP_ROW.seasonYear;

  const rawWeek = latestLeague?.currentWeek ?? MOCK_WEEKLY_RECAP_ROW.week;
  const easternWeekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
  }).format(new Date());
  const isTuesday = easternWeekday === "Tue";
  const computedDefaultWeek = isTuesday ? Math.max(1, rawWeek - 1) : rawWeek;

  const seasonYear =
    requestedSeason && !Number.isNaN(requestedSeason)
      ? requestedSeason
      : defaultSeason;

  const seasonOptions = distinctSeasons.includes(seasonYear)
    ? distinctSeasons
    : [seasonYear, ...distinctSeasons].sort((a, b) => b - a);

  const weekRows = await db
    .selectDistinct({ week: vfflMatchups.week })
    .from(vfflMatchups)
    .where(eq(vfflMatchups.seasonYear, seasonYear))
    .orderBy(asc(vfflMatchups.week));

  const dbWeeks = weekRows
    .map((r) => r.week)
    .filter((w): w is number => w !== null && w > 0);

  const recapWeeksForSeason = recapMeta
    .filter((r) => r.seasonYear === seasonYear)
    .map((r) => r.week)
    .sort((a, b) => a - b);

  const weekOptions =
    dbWeeks.length > 0
      ? dbWeeks
      : recapWeeksForSeason.length > 0
        ? recapWeeksForSeason
        : Array.from({ length: 17 }, (_, idx) => idx + 1);

  const latestRecapWeekForSeason =
    recapWeeksForSeason[recapWeeksForSeason.length - 1];

  let week =
    requestedWeek && !Number.isNaN(requestedWeek)
      ? requestedWeek
      : latestRecapWeekForSeason ??
        (seasonYear === defaultSeason
          ? computedDefaultWeek
          : (weekOptions[weekOptions.length - 1] ?? 1));

  if (dbWeeks.length > 0 && !dbWeeks.includes(week)) {
    week =
      latestRecapWeekForSeason ??
      (dbWeeks.includes(computedDefaultWeek)
        ? computedDefaultWeek
        : (dbWeeks[dbWeeks.length - 1] ?? 1));
  }

  return {
    seasonYear,
    week,
    seasonOptions,
    weekOptions,
  };
}

function buildTeamMatchupsMap(
  standingsRows: StandingsRow[],
  matchupsRows: MatchupRow[]
): Record<string, MatchupRow[]> {
  const map: Record<string, MatchupRow[]> = {};
  for (const row of standingsRows) {
    const rowKey = `${row.leagueId ?? "lg"}-${row.managerId ?? ""}`;
    map[rowKey] = matchupsRows.filter(
      (m) =>
        (row.teamName &&
          (m.homeTeam === row.teamName || m.awayTeam === row.teamName)) ||
        (row.managerName &&
          (m.homeMgr === row.managerName || m.awayMgr === row.managerName))
    );
  }
  return map;
}

interface WeeklyRecapsPageProps {
  searchParams: Promise<{
    season?: string;
    week?: string;
  }>;
}

export default async function WeeklyRecapsPage({
  searchParams,
}: WeeklyRecapsPageProps) {
  const resolvedParams = await searchParams;

  const parsedSeason = resolvedParams.season
    ? Number.parseInt(resolvedParams.season, 10)
    : undefined;
  const parsedWeek = resolvedParams.week
    ? Number.parseInt(resolvedParams.week, 10)
    : undefined;

  const { seasonYear, week, seasonOptions, weekOptions } =
    await resolveSeasonAndWeekContext(parsedSeason, parsedWeek);

  const stage = getWeeklyRecapStage(seasonYear, week);
  const shouldLoadPlayoffData = stage.isPlayoffPush || stage.isPlayoffWeek;
  const seedWeekTarget = Math.max(
    1,
    Math.min(stage.regularSeasonEndWeek, week)
  );
  const shouldLoadRemainingRegMatchups =
    stage.isPlayoffPush && stage.regularSeasonEndWeek - week >= 1;

  const [
    recapRows,
    podcastRows,
    propsRows,
    standingsRows,
    matchupsRows,
    powerRows,
    seedStandingsRows,
    postseasonMatchupsRows,
    remainingRegMatchupsRows,
  ] = await Promise.all([
    db
      .select()
      .from(vfflWeeklyRecaps)
      .where(
        and(
          eq(vfflWeeklyRecaps.seasonYear, seasonYear),
          eq(vfflWeeklyRecaps.week, week)
        )
      )
      .limit(1)
      .catch((): WeeklyRecapRow[] => []),
    db
      .select()
      .from(vfflPodcasts)
      .where(
        and(
          eq(vfflPodcasts.seasonYear, seasonYear),
          eq(vfflPodcasts.week, week),
          eq(vfflPodcasts.episodeType, "weekly")
        )
      )
      .orderBy(desc(vfflPodcasts.publishedAt), desc(vfflPodcasts.id))
      .limit(1)
      .catch((): PodcastRow[] => []),
    db
      .select()
      .from(vfflVwWeeklyProps)
      .where(
        and(
          eq(vfflVwWeeklyProps.seasonYear, seasonYear),
          eq(vfflVwWeeklyProps.week, week)
        )
      )
      .catch((): WeeklyPropsRow[] => []),
    db
      .select()
      .from(vfflVwStandings)
      .where(
        and(
          eq(vfflVwStandings.seasonYear, seasonYear),
          eq(vfflVwStandings.week, week)
        )
      )
      .orderBy(
        asc(vfflVwStandings.standing),
        desc(vfflVwStandings.pointsFor)
      )
      .catch((): StandingsRow[] => []),
    db
      .select()
      .from(vfflVwMatchups)
      .where(
        and(
          eq(vfflVwMatchups.seasonYear, seasonYear),
          lte(vfflVwMatchups.week, week)
        )
      )
      .orderBy(asc(vfflVwMatchups.week), asc(vfflVwMatchups.matchupId))
      .catch((): MatchupRow[] => []),
    db
      .select()
      .from(vfflVwDivPowerRankings)
      .where(
        and(
          eq(vfflVwDivPowerRankings.seasonYear, seasonYear),
          eq(vfflVwDivPowerRankings.week, week)
        )
      )
      .orderBy(
        asc(vfflVwDivPowerRankings.stdPowerRank),
        desc(vfflVwDivPowerRankings.stdPowerScore)
      )
      .catch((): DivPowerRankingsRow[] => []),
    shouldLoadPlayoffData
      ? db
          .select()
          .from(vfflVwStandings)
          .where(
            and(
              eq(vfflVwStandings.seasonYear, seasonYear),
              lte(vfflVwStandings.week, seedWeekTarget)
            )
          )
          .orderBy(desc(vfflVwStandings.week), asc(vfflVwStandings.standing))
          .catch((): StandingsRow[] => [])
      : Promise.resolve([] as StandingsRow[]),
    shouldLoadPlayoffData
      ? db
          .select()
          .from(vfflMatchups)
          .where(
            and(
              eq(vfflMatchups.seasonYear, seasonYear),
              inArray(vfflMatchups.matchupType, [
                ...PLAYOFF_MATCHUP_TYPES,
                ...ROUND_ROBIN_MATCHUP_TYPES,
              ])
            )
          )
          .orderBy(asc(vfflMatchups.week), asc(vfflMatchups.id))
          .catch((): PlayoffMatchupRecord[] => [])
      : Promise.resolve([] as PlayoffMatchupRecord[]),
    shouldLoadRemainingRegMatchups
      ? db
          .select()
          .from(vfflMatchups)
          .where(
            and(
              eq(vfflMatchups.seasonYear, seasonYear),
              eq(vfflMatchups.matchupType, "Regular Season"),
              gt(vfflMatchups.week, week),
              lte(vfflMatchups.week, stage.regularSeasonEndWeek)
            )
          )
          .orderBy(asc(vfflMatchups.week), asc(vfflMatchups.id))
          .catch((): PlayoffMatchupRecord[] => [])
      : Promise.resolve([] as PlayoffMatchupRecord[]),
  ]);

  const useMockFallback =
    recapRows.length === 0 &&
    seasonYear === MOCK_WEEKLY_RECAP_ROW.seasonYear &&
    week === MOCK_WEEKLY_RECAP_ROW.week;

  const activeRecapRow: WeeklyRecapRow | null =
    recapRows[0] ?? (useMockFallback ? MOCK_WEEKLY_RECAP_ROW : null);
  const activePodcastRow: PodcastRow | null = podcastRows[0] ?? null;

  const redProps =
    propsRows.filter((r) => isRedLeague(r.leagueName)).length > 0
      ? propsRows.filter((r) => isRedLeague(r.leagueName))
      : useMockFallback
        ? MOCK_RED_WEEKLY_PROPS
        : [];

  const blackProps =
    propsRows.filter((r) => isBlackLeague(r.leagueName)).length > 0
      ? propsRows.filter((r) => isBlackLeague(r.leagueName))
      : useMockFallback
        ? MOCK_BLACK_WEEKLY_PROPS
        : [];

  const redStandings =
    standingsRows.filter((r) => isRedLeague(r.leagueName)).length > 0
      ? standingsRows.filter((r) => isRedLeague(r.leagueName))
      : useMockFallback
        ? MOCK_RED_STANDINGS
        : [];

  const blackStandings =
    standingsRows.filter((r) => isBlackLeague(r.leagueName)).length > 0
      ? standingsRows.filter((r) => isBlackLeague(r.leagueName))
      : useMockFallback
        ? MOCK_BLACK_STANDINGS
        : [];

  const redMatchups = matchupsRows.filter((m) => isRedLeague(m.leagueName));
  const blackMatchups = matchupsRows.filter((m) => isBlackLeague(m.leagueName));

  const redPowerRankings =
    powerRows.filter((r) => isRedLeague(r.leagueName)).length > 0
      ? powerRows.filter((r) => isRedLeague(r.leagueName))
      : useMockFallback
        ? MOCK_RED_POWER_RANKINGS
        : [];

  const blackPowerRankings =
    powerRows.filter((r) => isBlackLeague(r.leagueName)).length > 0
      ? powerRows.filter((r) => isBlackLeague(r.leagueName))
      : useMockFallback
        ? MOCK_BLACK_POWER_RANKINGS
        : [];

  const buildDivisionPlayoffBundle = (
    divStandings: StandingsRow[],
    leaguePredicate: (name: string | null | undefined) => boolean
  ): {
    playoffBracket: PlayoffBracketData | null;
    playoffScenarios: PlayoffScenarioSummary | null;
  } => {
    if (!shouldLoadPlayoffData) {
      return { playoffBracket: null, playoffScenarios: null };
    }
    const divSeedCandidates = seedStandingsRows.filter((r) =>
      leaguePredicate(r.leagueName)
    );
    const actualSeedWeek = divSeedCandidates[0]?.week ?? seedWeekTarget;
    const divSeedRows = divSeedCandidates.filter(
      (r) => r.week === actualSeedWeek
    );
    const divLeagueId =
      divSeedRows[0]?.leagueId ?? divStandings[0]?.leagueId ?? null;

    const divPostseasonMatchups =
      divLeagueId !== null
        ? postseasonMatchupsRows.filter((m) => m.leagueId === divLeagueId)
        : [];

    const playoffBracket =
      divSeedRows.length > 0
        ? buildPlayoffBracket({
            seasonYear,
            seedRows: divSeedRows,
            matchups: divPostseasonMatchups,
            completedWeek: week,
            seedWeek: actualSeedWeek,
            hideLiveFutureScores: true,
          })
        : null;

    let playoffScenarios: PlayoffScenarioSummary | null = null;
    if (shouldLoadRemainingRegMatchups && divLeagueId !== null) {
      const divRemaining = remainingRegMatchupsRows.filter(
        (m) => m.leagueId === divLeagueId
      );
      if (divRemaining.length > 0 && divStandings.length > 0) {
        playoffScenarios = buildPlayoffScenarios({
          seasonYear,
          completedWeek: week,
          standingsRows: divStandings,
          remainingMatchups: divRemaining,
        });
      }
    }

    return { playoffBracket, playoffScenarios };
  };

  const redPlayoff = buildDivisionPlayoffBundle(redStandings, isRedLeague);
  const blackPlayoff = buildDivisionPlayoffBundle(
    blackStandings,
    isBlackLeague
  );

  const divisions: DivisionRecapBundle[] = activeRecapRow
    ? [
        {
          divisionKey: "Red Division",
          anchorPrefix: "red",
          recapSection: activeRecapRow.recapJson.redDivision,
          weeklyProps: redProps,
          standingsRows: redStandings,
          teamMatchupsMap: buildTeamMatchupsMap(redStandings, redMatchups),
          powerRankingsRows: redPowerRankings,
          playoffBracket: redPlayoff.playoffBracket,
          playoffScenarios: redPlayoff.playoffScenarios,
        },
        {
          divisionKey: "Black Division",
          anchorPrefix: "black",
          recapSection: activeRecapRow.recapJson.blackDivision,
          weeklyProps: blackProps,
          standingsRows: blackStandings,
          teamMatchupsMap: buildTeamMatchupsMap(blackStandings, blackMatchups),
          powerRankingsRows: blackPowerRankings,
          playoffBracket: blackPlayoff.playoffBracket,
          playoffScenarios: blackPlayoff.playoffScenarios,
        },
      ]
    : [];

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-10 text-[var(--vfsn-text)]">
      {/* 1. Top Header Component: Interactive Season & Week Dropdown Badge + Themed Podcast Audio Player */}
      <header className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[var(--vfsn-border)]">
        <SeasonWeekBadge
          seasonYear={seasonYear}
          week={week}
          label="Columnist Breakdown"
          title="VFFL Weekly Recaps"
          interactive
          seasonOptions={seasonOptions}
          weekOptions={weekOptions}
        />

        <WeeklyRecapPodcastPlayer
          key={`podcast-${seasonYear}-${week}`}
          podcast={activePodcastRow}
          episodeTitle={activeRecapRow?.recapJson.episodeTitle}
          seasonYear={seasonYear}
          week={week}
        />
      </header>

      {/* 2. Broadcast Loader + 2-Column Architecture: 75% Left (flex-[3]) / 25% Right Sticky TOC (flex-[1]) on Desktop (1024px+), Stacked on Tablet/Mobile */}
      <BroadcastLoader>
        <div className="w-full flex flex-col-reverse lg:flex-row items-start gap-10">
          {/* Left Primary Column (75% Desktop): Long-Form Editorial H2H Weekly Recap */}
          <div className="w-full lg:flex-[3] min-w-0">
            <WeeklyRecapArticle
              recapRow={activeRecapRow}
              divisions={divisions}
              seasonYear={seasonYear}
              week={week}
            />
          </div>

          {/* Right Supporting Column (25% Desktop): Sticky Interactive Table of Contents */}
          <aside className="w-full lg:flex-[1] min-w-0 lg:sticky lg:top-24 self-start">
            <WeeklyRecapToc
              seasonYear={seasonYear}
              week={week}
              redMatchups={activeRecapRow?.recapJson.redDivision.matchups ?? []}
              blackMatchups={
                activeRecapRow?.recapJson.blackDivision.matchups ?? []
              }
            />
          </aside>
        </div>
      </BroadcastLoader>
    </div>
  );
}
