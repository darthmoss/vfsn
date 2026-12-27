import { redirect } from "next/navigation";

type RawParam = string | string[] | undefined;

interface SeasonRecordsRedirectProps {
  searchParams: Promise<Record<string, RawParam>>;
}

export default async function SeasonRecordsRedirect({
  searchParams,
}: SeasonRecordsRedirectProps) {
  const resolved = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(resolved)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) {
      params.set(key, first);
    }
  }
  const qs = params.toString();
  redirect(qs ? `/vffl/hof/season?${qs}` : "/vffl/hof/season");
}
