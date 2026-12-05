"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";
import { ChevronIcon } from "@/components/vffl/manager-profiles/ui";
import type { TeamSelectorOption } from "@/app/vffl/team-analysis/mockData";
import { ACCENT, INSET_BG, INSET_DEEP_BG, SURFACE, TEXT } from "./theme";

interface TeamAnalysisHeaderProps {
  seasonYear: number;
  yearOptions: number[];
  teams: TeamSelectorOption[];
  selectedManagerId: number;
  selectedLeagueId: number;
}

const OPTION_HOVER_CSS = `
  .vfsn-ta-option:hover {
    background-color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
    color: var(--nav-background, var(--vfsn-surface)) !important;
  }
`;

export default function TeamAnalysisHeader({
  seasonYear,
  yearOptions,
  teams,
  selectedManagerId,
  selectedLeagueId,
}: TeamAnalysisHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [openMenu, setOpenMenu] = useState<"year" | "team" | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const selectedTeam =
    teams.find(
      (t) =>
        t.managerId === selectedManagerId && t.leagueId === selectedLeagueId
    ) ??
    teams.find((t) => t.managerId === selectedManagerId) ??
    teams[0];

  const duplicateManagerIds = new Set<number>();
  const seenMgr = new Set<number>();
  for (const t of teams) {
    if (seenMgr.has(t.managerId)) duplicateManagerIds.add(t.managerId);
    seenMgr.add(t.managerId);
  }

  const handleSelectYear = (nextYear: number) => {
    setOpenMenu(null);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("year", String(nextYear));
    params.delete("leagueId");
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(
      nextStr,
      currentStr,
      `Loading ${nextYear} Season...`
    );
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  const handleSelectTeam = (option: TeamSelectorOption) => {
    setOpenMenu(null);
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("year", String(seasonYear));
    params.set("managerId", String(option.managerId));
    if (duplicateManagerIds.has(option.managerId)) {
      params.set("leagueId", String(option.leagueId));
    } else {
      params.delete("leagueId");
    }
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(
      nextStr,
      currentStr,
      `Loading ${option.teamName}...`
    );
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  const years = yearOptions.length > 0 ? yearOptions : [seasonYear];

  return (
    <header
      ref={containerRef}
      className="w-full flex flex-wrap items-center justify-between gap-6 pb-6 border-b border-[var(--vfsn-border)]"
    >
      <style dangerouslySetInnerHTML={{ __html: OPTION_HOVER_CSS }} />

      {/* Left: Year Dropdown + Page Title */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={openMenu === "year"}
            onClick={() =>
              setOpenMenu((prev) => (prev === "year" ? null : "year"))
            }
            className="inline-flex items-center gap-3 pl-4 pr-3 py-2.5 rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_4px_20px_rgba(0,0,0,0.25)] cursor-pointer transition-colors duration-300"
            style={{ backgroundColor: SURFACE, color: TEXT }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: ACCENT }}
            />
            <span className="text-sm font-black uppercase tracking-[0.14em] tabular-nums">
              {seasonYear} Season
            </span>
            <span
              className="inline-flex w-7 h-7 items-center justify-center rounded-lg border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_BG, color: ACCENT }}
            >
              <ChevronIcon open={openMenu === "year"} />
            </span>
          </button>

          {openMenu === "year" && (
            <ul
              role="listbox"
              aria-label="Select Season Year"
              className="z-40 absolute left-0 top-full mt-2 min-w-[170px] max-h-72 overflow-y-auto rounded-xl border border-[var(--vfsn-border)] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col gap-0.5"
              style={{ backgroundColor: SURFACE, color: TEXT }}
            >
              {years.map((yr) => {
                const isSelected = yr === seasonYear;
                return (
                  <li key={yr} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelectYear(yr)}
                      className="vfsn-ta-option w-full text-left px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-[0.14em] tabular-nums transition-colors cursor-pointer"
                      style={
                        isSelected
                          ? { backgroundColor: ACCENT, color: SURFACE }
                          : { color: TEXT }
                      }
                    >
                      {yr} Season
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight m-0">
          Team Analysis
        </h1>
      </div>

      {/* Right: Two-Column Manager | Team Dropdown */}
      <div className="relative">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={openMenu === "team"}
          onClick={() =>
            setOpenMenu((prev) => (prev === "team" ? null : "team"))
          }
          className="inline-flex items-center gap-4 pl-4 pr-3 py-2.5 rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_4px_20px_rgba(0,0,0,0.25)] cursor-pointer min-w-[320px] sm:min-w-[380px] justify-between transition-colors duration-300"
          style={{ backgroundColor: SURFACE, color: TEXT }}
        >
          <span className="grid grid-cols-[110px_1fr] items-center gap-3 text-left min-w-0 flex-1">
            <span className="text-xs font-extrabold uppercase tracking-wider opacity-75 truncate">
              {selectedTeam?.managerName ?? "Manager"}
            </span>
            <span
              className="text-sm font-black uppercase tracking-wide truncate"
              style={{ color: ACCENT }}
            >
              {selectedTeam?.teamName ?? "Select Team"}
            </span>
          </span>
          <span
            className="inline-flex w-8 h-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_BG, color: ACCENT }}
          >
            <ChevronIcon open={openMenu === "team"} />
          </span>
        </button>

        {openMenu === "team" && (
          <div
            role="listbox"
            aria-label="Select Team"
            className="z-40 absolute right-0 top-full mt-2 w-[420px] max-w-[92vw] max-h-[440px] overflow-y-auto rounded-xl border border-[var(--vfsn-border)] p-2 shadow-[0_8px_28px_rgba(0,0,0,0.55)] flex flex-col gap-1"
            style={{ backgroundColor: SURFACE, color: TEXT }}
          >
            {/* Sticky Two-Column Header */}
            <div
              className="sticky top-0 z-10 grid grid-cols-[130px_1fr] items-center gap-3 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-[0.16em] border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
            >
              <span className="opacity-70">Manager</span>
              <span className="opacity-70">Team</span>
            </div>

            {teams.map((opt) => {
              const isSelected =
                opt.managerId === selectedTeam?.managerId &&
                opt.leagueId === selectedTeam?.leagueId;
              return (
                <button
                  key={`${opt.leagueId}-${opt.managerId}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelectTeam(opt)}
                  className="vfsn-ta-option w-full grid grid-cols-[130px_1fr] items-center gap-3 text-left px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-colors cursor-pointer"
                  style={
                    isSelected
                      ? { backgroundColor: ACCENT, color: SURFACE }
                      : { color: TEXT }
                  }
                >
                  <span className="truncate opacity-85">{opt.managerName}</span>
                  <span className="truncate font-black">{opt.teamName}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
