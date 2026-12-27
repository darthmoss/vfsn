import {
  CAREER_RECORD_CATEGORIES,
  type CareerRecordCategory,
} from "@/lib/vffl/career-records-types";
import {
  getCareerRecordsData,
  parseCareerAggregation,
  parseCareerScope,
  parseCareerWindow,
} from "@/lib/vffl/career-records-queries";
import CareerRecordsClient from "@/components/vffl/career-records/CareerRecordsClient";

export const dynamic = "force-dynamic";

interface CareerPageProps {
  searchParams: Promise<{
    scope?: string;
    window?: string;
    aggregation?: string;
    category?: string;
  }>;
}

function parseCareerCategory(raw: string | undefined): CareerRecordCategory {
  const normalized = raw?.toLowerCase();
  const match = CAREER_RECORD_CATEGORIES.find((c) => c === normalized);
  return match ?? "winning";
}

export default async function CareerPage({ searchParams }: CareerPageProps) {
  const resolved = await searchParams;
  const scope = parseCareerScope(resolved.scope);
  const windowFilter = parseCareerWindow(resolved.window);
  const aggregation = parseCareerAggregation(resolved.aggregation);
  const initialCategory = parseCareerCategory(resolved.category);

  const payload = await getCareerRecordsData({
    scope,
    window: windowFilter,
    aggregation,
  });

  return (
    <div className="w-full max-w-[1800px] mx-auto pr-8 space-y-8 text-[var(--vfsn-text)]">
      <CareerRecordsClient
        payload={payload}
        initialCategory={initialCategory}
      />
    </div>
  );
}
