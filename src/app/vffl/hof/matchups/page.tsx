import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import MatchupRecordsHeader from "@/components/vffl/matchup-records/MatchupRecordsHeader";
import MatchupCategoryTabs from "@/components/vffl/matchup-records/MatchupCategoryTabs";
import MatchupRecordsWorkspace from "@/components/vffl/matchup-records/MatchupRecordsWorkspace";
import { getMatchupRecords } from "@/db/queries/matchup-records";
import {
  parseCategory,
  parseManagers,
  parseScope,
  parseWindow,
} from "@/types/matchup-records";

export const dynamic = "force-dynamic";

interface MatchupRecordsPageProps {
  searchParams: Promise<{
    scope?: string | string[];
    window?: string | string[];
    managers?: string | string[];
    category?: string | string[];
  }>;
}

export default async function MatchupRecordsPage({
  searchParams,
}: MatchupRecordsPageProps) {
  const resolvedParams = await searchParams;
  const scope = parseScope(resolvedParams.scope);
  const window = parseWindow(resolvedParams.window);
  const managers = parseManagers(resolvedParams.managers);
  const category = parseCategory(resolvedParams.category);

  const cards = await getMatchupRecords({ scope, window, managers });

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <MatchupRecordsHeader scope={scope} window={window} managers={managers} />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <MatchupCategoryTabs activeCategory={category} />
          <MatchupRecordsWorkspace
            cards={cards}
            category={category}
            scope={scope}
            window={window}
          />
        </div>
      </BroadcastLoader>
    </div>
  );
}
