"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";

/**
 * Shared URL-state navigator for Player Analysis filters (pos, season, page, q, playerId).
 * Mutates a copy of the current search params, fires the BroadcastLoader sweep, and pushes.
 */
export function usePlayerAnalysisNav() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useCallback(
    (mutate: (params: URLSearchParams) => void, label: string) => {
      const currentStr = searchParams.toString();
      const params = new URLSearchParams(currentStr);
      mutate(params);
      const nextStr = params.toString();
      if (nextStr === currentStr) return;
      triggerVfsnFilterLoading(nextStr, currentStr, label);
      router.push(nextStr ? `${pathname}?${nextStr}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );
}
