import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { vfflVwSeasonRecordsBase } from "@/db/schema";
import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import SeasonRecordsHeader from "@/components/vffl/season-records/SeasonRecordsHeader";
import RecordsCategoryTabs from "@/components/vffl/season-records/RecordsCategoryTabs";
import SeasonRecordsWorkspace from "@/components/vffl/season-records/SeasonRecordsWorkspace";
import {
  parseRecordCategoryTab,
  parseRecordScope,
  parseSeasonType,
  scopeToDb,
  seasonTypeToDb,
} from "@/app/vffl/records/season/mockData";
import { buildRecordPayloads } from "@/app/vffl/records/season/recordSpecs";

export const dynamic = "force-dynamic";

interface SeasonRecordsPageProps {
  searchParams: Promise<{
    scope?: string;
    seasonType?: string;
    tab?: string;
  }>;
}

export default async function SeasonRecordsPage({
  searchParams,
}: SeasonRecordsPageProps) {
  const resolvedParams = await searchParams;
  const scope = parseRecordScope(resolvedParams.scope);
  const seasonType = parseSeasonType(resolvedParams.seasonType);
  const activeTab = parseRecordCategoryTab(resolvedParams.tab);

  const dbScope = scopeToDb(scope);
  const dbSeasonType = seasonTypeToDb(seasonType);

  const scopedRows = await db
    .select()
    .from(vfflVwSeasonRecordsBase)
    .where(
      and(
        eq(vfflVwSeasonRecordsBase.scope, dbScope),
        eq(vfflVwSeasonRecordsBase.seasonType, dbSeasonType)
      )
    );

  const cards = buildRecordPayloads(scopedRows, activeTab);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <SeasonRecordsHeader scope={scope} seasonType={seasonType} />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <RecordsCategoryTabs activeTab={activeTab} />
          <SeasonRecordsWorkspace
            cards={cards}
            scope={scope}
            seasonType={seasonType}
          />
        </div>
      </BroadcastLoader>
    </div>
  );
}
