"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { triggerVfsnFilterLoading } from "@/components/vffl/BroadcastLoader";

export interface NflRedZoneHeaderProps {
  seasonYear: number;
  week: number;
  seasonOptions: number[];
  weekOptions: number[];
}

export default function NflRedZoneHeader({
  seasonYear,
  week,
  seasonOptions,
  weekOptions,
}: NflRedZoneHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setSeasonMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navigateWithParams = (nextSeason: number, nextWeek: number, label: string) => {
    const currentStr = searchParams.toString();
    const params = new URLSearchParams(currentStr);
    params.set("season", String(nextSeason));
    params.set("week", String(nextWeek));
    const nextStr = params.toString();
    if (nextStr === currentStr) return;

    triggerVfsnFilterLoading(nextStr, currentStr, label);
    router.push(`${pathname}?${nextStr}`, { scroll: false });
  };

  const handleSelectSeason = (nextSeason: number) => {
    setSeasonMenuOpen(false);
    navigateWithParams(nextSeason, week, `Loading ${nextSeason} Season...`);
  };

  const handleSelectWeek = (nextWeek: number) => {
    navigateWithParams(seasonYear, nextWeek, `Loading Week ${nextWeek}...`);
  };

  const resolvedSeasons =
    seasonOptions.length > 0 ? seasonOptions : [seasonYear];
  const resolvedWeeks =
    weekOptions.length > 0
      ? weekOptions
      : Array.from({ length: 18 }, (_, idx) => idx + 1);

  return (
    <header
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-5 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .vfsn-rz-option:hover {
              background-color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
              color: var(--nav-background, var(--vfsn-surface)) !important;
            }
          `,
        }}
      />

      {/* Top Row: Broadcast Title */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex items-center gap-3.5">
          <span
            className="w-3 h-3 rounded-full animate-pulse shrink-0"
            style={{
              backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
            }}
          />
          <div className="flex flex-col">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] opacity-70">
              Victra Fantasy Sports Network
            </span>
            <h1
              className="text-2xl font-black uppercase tracking-tight leading-tight"
              style={{
                color: "var(--nav-highlight, var(--vfsn-accent-1))",
              }}
            >
              NFL Red Zone
            </h1>
          </div>
        </div>
      </div>

      {/* Bottom Row: Season Filter + Week Toggle Buttons */}
      <div className="flex flex-wrap items-center gap-4">
        {/* Custom Season Listbox Dropdown */}
        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={seasonMenuOpen}
            aria-label="Select Season"
            onClick={() => setSeasonMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-xl border border-[var(--vfsn-border)] text-xs font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors"
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.25)",
              color: "var(--nav-highlight, var(--vfsn-accent-1))",
            }}
          >
            <span>Season {seasonYear}</span>
            <svg
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                seasonMenuOpen ? "rotate-180" : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {seasonMenuOpen && (
            <ul
              role="listbox"
              aria-label="Season Options"
              className="z-40 absolute left-0 top-full mt-2 min-w-[156px] max-h-60 overflow-y-auto rounded-xl border border-[var(--vfsn-border)] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col gap-0.5"
              style={{
                backgroundColor: "var(--nav-background, var(--vfsn-surface))",
                color: "var(--nav-text, var(--vfsn-text))",
              }}
            >
              {resolvedSeasons.map((yr) => {
                const isSelected = yr === seasonYear;
                return (
                  <li key={yr} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelectSeason(yr)}
                      className="vfsn-rz-option w-full text-left px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-between"
                      style={
                        isSelected
                          ? {
                              backgroundColor:
                                "var(--nav-highlight, var(--vfsn-accent-1))",
                              color:
                                "var(--nav-background, var(--vfsn-surface))",
                            }
                          : {
                              color: "var(--nav-text, var(--vfsn-text))",
                            }
                      }
                    >
                      <span>Season {yr}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select Week">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] opacity-70 mr-2">
          Week
        </span>
        {resolvedWeeks.map((wk) => {
          const isActive = wk === week;
          return (
            <button
              key={wk}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSelectWeek(wk)}
              className="min-w-[40px] px-3 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-xs font-extrabold tabular-nums transition-all cursor-pointer"
              style={
                isActive
                  ? {
                      backgroundColor:
                        "var(--nav-highlight, var(--vfsn-accent-1))",
                      color: "var(--nav-background, var(--vfsn-surface))",
                      borderColor:
                        "var(--nav-highlight, var(--vfsn-accent-1))",
                    }
                  : {
                      backgroundColor: "rgba(0, 0, 0, 0.2)",
                      color: "var(--nav-text, var(--vfsn-text))",
                    }
              }
            >
              {wk}
            </button>
          );
        })}
        </div>
      </div>
    </header>
  );
}
