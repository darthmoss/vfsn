import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import CategoryBar from "@/components/vffl/streaks/CategoryBar";
import StreaksHeader from "@/components/vffl/streaks/StreaksHeader";
import StreaksWorkspace from "@/components/vffl/streaks/StreaksWorkspace";
import {
  getHofStreaksCards,
  getStreakManagerOptions,
} from "@/db/queries/hof-streaks";
import { parseStreakFilters } from "@/types/hof-streaks";
import { getStreakBacking } from "./actions";

export const dynamic = "force-dynamic";

export interface HallOfFameStreaksPageProps {
  searchParams: Promise<{
    league?: string | string[];
    manager?: string | string[];
    window?: string | string[];
    category?: string | string[];
  }>;
}

export default async function HallOfFameStreaksPage({
  searchParams,
}: HallOfFameStreaksPageProps) {
  const resolvedParams = await searchParams;
  const filters = parseStreakFilters(resolvedParams);

  const [managers, cards] = await Promise.all([
    getStreakManagerOptions(),
    getHofStreaksCards(filters),
  ]);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <StreaksHeader filters={filters} managers={managers} />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <CategoryBar category={filters.category} />
          <StreaksWorkspace
            cards={cards}
            filters={filters}
            fetchBacking={getStreakBacking}
          />
        </div>
      </BroadcastLoader>
    </div>
  );
}
