import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import CategoryBar from "@/components/vffl/players-lineups/CategoryBar";
import PlayersLineupsHeader from "@/components/vffl/players-lineups/PlayersLineupsHeader";
import PlayersLineupsWorkspace from "@/components/vffl/players-lineups/PlayersLineupsWorkspace";
import {
  getHofFilterOptions,
  getHofPlayersLineupsCards,
} from "@/db/queries/hof-players-lineups";
import { parseHofFilters } from "@/types/hof-players-lineups";
import { getRecordBacking } from "@/app/vffl/players-lineups/actions";

export const dynamic = "force-dynamic";

interface PlayersLineupsPageProps {
  searchParams: Promise<{
    league?: string | string[];
    manager?: string | string[];
    nfl?: string | string[];
    position?: string | string[];
    scope?: string | string[];
    window?: string | string[];
    category?: string | string[];
    timeframe?: string | string[];
  }>;
}

export default async function PlayersAndLineupsPage({
  searchParams,
}: PlayersLineupsPageProps) {
  const resolvedParams = await searchParams;
  const filters = parseHofFilters(resolvedParams);

  const [filterOptions, cards] = await Promise.all([
    getHofFilterOptions(),
    getHofPlayersLineupsCards(filters),
  ]);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <PlayersLineupsHeader filters={filters} filterOptions={filterOptions} />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <CategoryBar
            category={filters.category}
            timeframe={filters.timeframe}
          />
          <PlayersLineupsWorkspace
            cards={cards}
            filters={filters}
            fetchBacking={getRecordBacking}
          />
        </div>
      </BroadcastLoader>
    </div>
  );
}
