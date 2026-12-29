import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import GoatViewSection from "@/components/vffl/weekly-props/GoatViewSection";
import ManagerPropsGrid from "@/components/vffl/weekly-props/ManagerPropsGrid";
import PropsAwardGrid from "@/components/vffl/weekly-props/PropsAwardGrid";
import WeeklyPropsHeader from "@/components/vffl/weekly-props/WeeklyPropsHeader";
import WeeklyPropsSubHeader from "@/components/vffl/weekly-props/WeeklyPropsSubHeader";
import { getWeeklyPropsPageData } from "@/db/queries/hof-weekly-props";
import { parseWeeklyPropsFilters } from "@/types/hof-weekly-props";

export const dynamic = "force-dynamic";

export interface HallOfFameWeeklyPropsPageProps {
  searchParams: Promise<{
    scope?: string | string[];
    view?: string | string[];
    managerId?: string | string[];
  }>;
}

export default async function HallOfFameWeeklyPropsPage({
  searchParams,
}: HallOfFameWeeklyPropsPageProps) {
  const resolvedParams = await searchParams;
  const filters = parseWeeklyPropsFilters(resolvedParams);

  const data = await getWeeklyPropsPageData(filters);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <WeeklyPropsHeader filters={data.filters} scopeLabel={data.scopeLabel} />

      <BroadcastLoader>
        <div className="w-full flex flex-col gap-8">
          <WeeklyPropsSubHeader
            filters={data.filters}
            managers={data.managerView.managers}
            selectedManagerId={data.managerView.selectedManagerId}
          />

          {data.filters.view === "props" && (
            <PropsAwardGrid
              cards={data.propsCards}
              scopeLabel={data.scopeLabel}
            />
          )}

          {data.filters.view === "manager" && (
            <ManagerPropsGrid
              managerView={data.managerView}
              scopeLabel={data.scopeLabel}
            />
          )}

          {data.filters.view === "goat" && (
            <GoatViewSection
              goatView={data.goatView}
              scopeLabel={data.scopeLabel}
            />
          )}
        </div>
      </BroadcastLoader>
    </div>
  );
}
