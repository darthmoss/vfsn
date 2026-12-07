import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { vfflVwDefenseAnalysis } from "@/db/schema";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import DefenseAnalysisHeader from "@/components/vffl/defense-analysis/DefenseAnalysisHeader";
import DefenseAnalysisWorkspace from "@/components/vffl/defense-analysis/DefenseAnalysisWorkspace";
import type { DefenseAnalysisRow } from "@/components/vffl/defense-analysis/types";

export const dynamic = "force-dynamic";

type RawParam = string | string[] | undefined;

interface DefenseAnalysisPageProps {
  searchParams: Promise<{
    season?: RawParam;
  }>;
}

function parsePositiveInt(raw: RawParam): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) return null;
  const parsed = Number.parseInt(val, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? null : parsed;
}

export default async function DefenseAnalysisPage({
  searchParams,
}: DefenseAnalysisPageProps) {
  const resolvedParams = await searchParams;
  const requestedSeason = parsePositiveInt(resolvedParams.season);

  // Fetch all available seasons directly from vffl.vw_defense_analysis
  const seasonRows = await db
    .selectDistinct({ seasonYear: vfflVwDefenseAnalysis.seasonYear })
    .from(vfflVwDefenseAnalysis)
    .orderBy(desc(vfflVwDefenseAnalysis.seasonYear));

  const availableSeasons = seasonRows
    .map((r) => r.seasonYear)
    .filter((yr): yr is number => yr !== null && yr > 0);

  const defaultSeason = availableSeasons[0] ?? new Date().getFullYear();
  const activeSeason =
    requestedSeason !== null &&
    (availableSeasons.length === 0 || availableSeasons.includes(requestedSeason))
      ? requestedSeason
      : defaultSeason;

  const seasonsForDropdown = availableSeasons.includes(activeSeason)
    ? availableSeasons
    : [activeSeason, ...availableSeasons].sort((a, b) => b - a);

  const defenseRows: DefenseAnalysisRow[] =
    availableSeasons.length > 0
      ? await db
          .select()
          .from(vfflVwDefenseAnalysis)
          .where(eq(vfflVwDefenseAnalysis.seasonYear, activeSeason))
          .orderBy(
            asc(vfflVwDefenseAnalysis.pvoTotal),
            asc(vfflVwDefenseAnalysis.nflAbbrev)
          )
      : [];

  return (
    <div className="w-full max-w-[1800px] mx-auto pr-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <DefenseAnalysisHeader
        season={activeSeason}
        seasons={seasonsForDropdown}
        defenseCount={defenseRows.length}
      />

      <BroadcastLoader>
        <DefenseAnalysisWorkspace
          key={`defense-matrix-${activeSeason}`}
          rows={defenseRows}
          season={activeSeason}
        />
      </BroadcastLoader>
    </div>
  );
}
