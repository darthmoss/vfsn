import { redirect } from "next/navigation";

interface DefenseAnalysisRedirectProps {
  searchParams: Promise<{
    season?: string | string[];
  }>;
}

export default async function DefenseAnalysisRedirect({
  searchParams,
}: DefenseAnalysisRedirectProps) {
  const resolved = await searchParams;
  const season = Array.isArray(resolved.season)
    ? resolved.season[0]
    : resolved.season;
  const target = season
    ? `/vffl/defense?season=${encodeURIComponent(season)}`
    : "/vffl/defense";
  redirect(target);
}
