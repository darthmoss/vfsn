import { redirect } from "next/navigation";

type RawParam = string | string[] | undefined;

interface MatchupRecordsRedirectProps {
  searchParams: Promise<Record<string, RawParam>>;
}

export default async function MatchupRecordsRedirect({
  searchParams,
}: MatchupRecordsRedirectProps) {
  const resolved = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(resolved)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) {
      params.set(key, first);
    }
  }
  const qs = params.toString();
  redirect(qs ? `/vffl/hof/matchups?${qs}` : "/vffl/hof/matchups");
}
