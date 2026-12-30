import { Suspense } from "react";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import AllProCard from "@/components/vffl/all-pro/AllProCard";
import AllProSeasonControls from "@/components/vffl/all-pro/AllProSeasonControls";
import AllProSkeleton from "@/components/vffl/all-pro/AllProSkeleton";
import { getAllProPageData } from "@/db/queries/hof-all-pro";
import {
  parseAllProSearchParams,
  type AllProAggMode,
} from "@/types/hof-all-pro";

export const dynamic = "force-dynamic";

const HEADER_CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const HEADER_CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";

export interface HallOfFameAllProPageProps {
  searchParams: Promise<{
    season?: string | string[];
    agg?: string | string[];
  }>;
}

async function AllProContent({
  requestedSeason,
  agg,
}: {
  requestedSeason?: number;
  agg: AllProAggMode;
}) {
  const data = await getAllProPageData(requestedSeason, agg);

  const seasonTitle =
    data.selectedSeason !== null
      ? `${data.selectedSeason} All-Pro Teams`
      : "Season All-Pro Teams";

  const seasonSubtitle =
    data.agg === "avg"
      ? "Avg FPTS / Game · Non-bye Weeks 1–16"
      : "Total Season FPTS · Weeks 1–16";

  return (
    <div className="w-full flex flex-col gap-10">
      {/* Card 1: All-Time All-Pro Teams */}
      <AllProCard
        title="All-Time All-Pro Teams"
        subtitle="Avg FPTS / Game · Min. 16 non-bye weeks (Weeks 1–16)"
        aggMode="avg"
        firstTeam={data.allTimeFirstTeam}
        secondTeam={data.allTimeSecondTeam}
        emptyMessage="No qualifying players have met the 16 non-bye week minimum yet."
      />

      {/* Card 2: Season All-Pro Teams */}
      <AllProCard
        title={seasonTitle}
        subtitle={seasonSubtitle}
        aggMode={data.agg}
        firstTeam={data.seasonFirstTeam}
        secondTeam={data.seasonSecondTeam}
        headerRight={
          <AllProSeasonControls
            availableSeasons={data.availableSeasons}
            selectedSeason={data.selectedSeason}
            agg={data.agg}
          />
        }
        emptyMessage={
          data.selectedSeason !== null
            ? `No qualifying All-Pro player data is available for the ${data.selectedSeason} season yet.`
            : "No qualifying seasonal All-Pro data is available yet."
        }
      />
    </div>
  );
}

export default async function HallOfFameAllProPage({
  searchParams,
}: HallOfFameAllProPageProps) {
  const resolvedParams = await searchParams;
  const { requestedSeason, agg } = parseAllProSearchParams(resolvedParams);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-10 text-[var(--vfsn-text)]">
      {/* Page Header */}
      <header
        className={`${HEADER_CARD_CLASS} w-full flex flex-col gap-1.5`}
        style={HEADER_CARD_STYLE}
      >
        <span className="text-[11px] font-black uppercase tracking-[0.18em] opacity-65">
          VFFL HALL OF FAME
        </span>
        <h1
          className="text-3xl font-black uppercase tracking-tight leading-none"
          style={{ color: HIGHLIGHT }}
        >
          Hall of Fame: All-Pro Teams
        </h1>
        <p className="text-xs font-semibold opacity-75 pt-0.5">
          The 1st and 2nd All-Pro teams are the best fantasy players in the VFFL.
        </p>
      </header>

      <BroadcastLoader>
        <Suspense fallback={<AllProSkeleton />}>
          <AllProContent requestedSeason={requestedSeason} agg={agg} />
        </Suspense>
      </BroadcastLoader>
    </div>
  );
}
