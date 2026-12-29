"use client";

import {
  NFL_DIVISION_ORDER,
  type NflConference,
  type NflDivision,
  type NflStandingsRowData,
} from "@/app/vffl/nfl-red-zone/mockData";
import { useState } from "react";

export interface StandingsSectionProps {
  realStandings: NflStandingsRowData[];
  fantasyStandings: NflStandingsRowData[];
  seasonYear: number;
  week: number;
}

function formatWinPct(winPct: number): string {
  const normalized = winPct > 1 ? winPct / 100 : winPct;
  if (normalized >= 1) return "1.000";
  return normalized.toFixed(3).replace(/^0/, "");
}

function formatPoints(val: number, isFantasy: boolean): string {
  if (isFantasy) {
    return val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return Math.round(val).toLocaleString("en-US");
}

function formatSignedPoints(val: number, isFantasy: boolean): string {
  const prefix = val > 0 ? "+" : val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (isFantasy) {
    return `${prefix}${abs.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${prefix}${Math.round(abs).toLocaleString("en-US")}`;
}

function formatAvg(val: number, isFantasy: boolean): string {
  return isFantasy ? val.toFixed(2) : val.toFixed(1);
}

function RankDiffCell({ diff }: { diff: number }) {
  if (diff > 0) {
    return (
      <span
        className="inline-flex items-center justify-center text-[11px] font-black tabular-nums"
        style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
        title={`Up ${diff} spot${diff > 1 ? "s" : ""} from last week`}
      >
        ▲{diff}
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span
        className="inline-flex items-center justify-center text-[11px] font-bold tabular-nums opacity-60"
        title={`Down ${Math.abs(diff)} spot${Math.abs(diff) > 1 ? "s" : ""} from last week`}
      >
        ▼{Math.abs(diff)}
      </span>
    );
  }
  return <span className="text-[11px] opacity-35 tabular-nums">—</span>;
}

function groupByConferenceAndDivision(
  rows: NflStandingsRowData[]
): Record<NflConference, Record<NflDivision, NflStandingsRowData[]>> {
  const grouped: Record<
    NflConference,
    Record<NflDivision, NflStandingsRowData[]>
  > = {
    AFC: { North: [], South: [], East: [], West: [] },
    NFC: { North: [], South: [], East: [], West: [] },
  };

  for (const row of rows) {
    grouped[row.conference][row.division].push(row);
  }

  for (const conf of ["AFC", "NFC"] as NflConference[]) {
    for (const div of NFL_DIVISION_ORDER) {
      grouped[conf][div].sort((a, b) => a.divRank - b.divRank);
    }
  }

  return grouped;
}

function ConferenceStandingsColumn({
  conference,
  divisions,
  isFantasy,
}: {
  conference: NflConference;
  divisions: Record<NflDivision, NflStandingsRowData[]>;
  isFantasy: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="flex items-center justify-between px-1 pb-2 border-b border-[var(--vfsn-border)]">
        <h3
          className="text-lg font-black uppercase tracking-[0.12em]"
          style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
        >
          {conference}
        </h3>
        <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] opacity-65">
          {isFantasy ? "Fantasy Standings" : "Real-World Standings"}
        </span>
      </div>

      {NFL_DIVISION_ORDER.map((division) => {
        const rows = divisions[division];
        return (
          <div
            key={`${conference}-${division}`}
            className="rounded-xl border border-[var(--vfsn-border)] overflow-hidden"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
          >
            <div
              className="px-3.5 py-2 border-b border-[var(--vfsn-border)] flex items-center justify-between"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
            >
              <span className="text-xs font-black uppercase tracking-[0.14em]">
                {conference} {division}
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table
                className="border-collapse"
                style={{ tableLayout: "fixed", width: "100%" }}
              >
                <colgroup>
                  <col style={{ width: "6%" }} />
                  <col style={{ width: "6%" }} />
                  <col style={{ width: "28%" }} />
                  <col style={{ width: "5%" }} />
                  <col style={{ width: "5%" }} />
                  <col style={{ width: "4%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "7%" }} />
                  <col style={{ width: "6%" }} />
                  <col style={{ width: "5%" }} />
                </colgroup>
                <thead>
                  <tr className="border-b border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.08em] opacity-65">
                    <th className="py-2 px-1.5 text-center font-extrabold">
                      Div
                    </th>
                    <th className="py-2 px-1 text-center font-extrabold">
                      +/-
                    </th>
                    <th className="py-2 px-2 text-left font-extrabold">Team</th>
                    <th className="py-2 px-1 text-right font-extrabold">W</th>
                    <th className="py-2 px-1 text-right font-extrabold">L</th>
                    <th className="py-2 px-1 text-right font-extrabold">T</th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      W%
                    </th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      PF
                    </th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      PA
                    </th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      DIFF
                    </th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      AVG
                    </th>
                    <th className="py-2 px-1.5 text-right font-extrabold">
                      Conf
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--vfsn-border)]">
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="py-4 text-center text-xs opacity-60"
                      >
                        No standings data available.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const isLeader = row.divRank === 1;
                      return (
                        <tr
                          key={`${isFantasy ? "f" : "r"}-${row.teamId}`}
                          className="hover:bg-white/[0.04] transition-colors"
                        >
                          <td
                            className="py-2 px-1.5 text-center text-xs font-black tabular-nums"
                            style={{
                              color: isLeader
                                ? "var(--nav-highlight, var(--vfsn-accent-1))"
                                : "var(--nav-text, var(--vfsn-text))",
                            }}
                          >
                            #{row.divRank}
                          </td>
                          <td className="py-2 px-1 text-center">
                            <RankDiffCell diff={row.rankDiff} />
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {row.logoUrl && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={row.logoUrl}
                                  alt={row.displayName}
                                  className="w-5 h-5 object-contain shrink-0"
                                />
                              )}
                              <span
                                className="text-xs font-bold truncate"
                                style={{
                                  color: isLeader
                                    ? "var(--nav-highlight, var(--vfsn-accent-1))"
                                    : "var(--nav-text, var(--vfsn-text))",
                                }}
                              >
                                {row.displayName}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-1 text-right text-xs font-bold tabular-nums">
                            {row.wins}
                          </td>
                          <td className="py-2 px-1 text-right text-xs font-semibold tabular-nums opacity-85">
                            {row.losses}
                          </td>
                          <td className="py-2 px-1 text-right text-xs font-semibold tabular-nums opacity-70">
                            {row.ties}
                          </td>
                          <td className="py-2 px-1.5 text-right text-xs font-bold tabular-nums">
                            {formatWinPct(row.winPct)}
                          </td>
                          <td className="py-2 px-1.5 text-right text-xs font-semibold tabular-nums opacity-90">
                            {formatPoints(row.pointsFor, isFantasy)}
                          </td>
                          <td className="py-2 px-1.5 text-right text-xs font-semibold tabular-nums opacity-75">
                            {formatPoints(row.pointsAgainst, isFantasy)}
                          </td>
                          <td
                            className="py-2 px-1.5 text-right text-xs font-bold tabular-nums"
                            style={{
                              color:
                                row.pointsDiff > 0
                                  ? "var(--nav-highlight, var(--vfsn-accent-1))"
                                  : "var(--nav-text, var(--vfsn-text))",
                            }}
                          >
                            {formatSignedPoints(row.pointsDiff, isFantasy)}
                          </td>
                          <td className="py-2 px-1.5 text-right text-xs font-semibold tabular-nums opacity-85">
                            {formatAvg(row.avgPoints, isFantasy)}
                          </td>
                          <td className="py-2 px-1.5 text-right text-xs font-extrabold tabular-nums opacity-85">
                            #{row.confRank}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function StandingsSection({
  realStandings,
  fantasyStandings,
  seasonYear,
  week,
}: StandingsSectionProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const realGrouped = groupByConferenceAndDivision(realStandings);
  const fantasyGrouped = groupByConferenceAndDivision(fantasyStandings);

  return (
    <section
      aria-label="NFL Standings"
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      {/* Section Header with 3D Flip Toggle */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-70">
            {seasonYear} Season • Through Week {week}
          </span>
          <h2
            className="text-xl font-black uppercase tracking-tight"
            style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
          >
            {isFlipped ? "NFL Fantasy Standings" : "NFL Real-World Standings"}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          aria-pressed={isFlipped}
          aria-label={
            isFlipped
              ? "Flip to Real-World Standings"
              : "Flip to Fantasy Standings"
          }
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--vfsn-border)] text-xs font-extrabold uppercase tracking-[0.12em] hover:opacity-85 transition-opacity cursor-pointer"
          style={{
            backgroundColor: isFlipped
              ? "var(--nav-highlight, var(--vfsn-accent-1))"
              : "rgba(0, 0, 0, 0.25)",
            color: isFlipped
              ? "var(--nav-background, var(--vfsn-surface))"
              : "var(--nav-text, var(--vfsn-text))",
          }}
        >
          <svg
            className={`w-4 h-4 transition-transform duration-300 ${
              isFlipped ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <span>
            {isFlipped ? "View: Real-World" : "View: Fantasy Standings"}
          </span>
        </button>
      </header>

      {/* 3D Flip Container for Real vs Fantasy Standings */}
      <div style={{ perspective: "1800px" }} className="w-full">
        <div
          className="grid w-full transition-transform duration-700 ease-out"
          style={{
            transformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* FRONT FACE: REAL-WORLD STANDINGS */}
          <div
            aria-hidden={isFlipped}
            className={`col-start-1 row-start-1 w-full grid grid-cols-1 xl:grid-cols-2 gap-8 ${
              isFlipped ? "pointer-events-none" : ""
            }`}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            <ConferenceStandingsColumn
              conference="AFC"
              divisions={realGrouped.AFC}
              isFantasy={false}
            />
            <ConferenceStandingsColumn
              conference="NFC"
              divisions={realGrouped.NFC}
              isFantasy={false}
            />
          </div>

          {/* BACK FACE: FANTASY STANDINGS */}
          <div
            aria-hidden={!isFlipped}
            className={`col-start-1 row-start-1 w-full grid grid-cols-1 xl:grid-cols-2 gap-8 ${
              !isFlipped ? "pointer-events-none" : ""
            }`}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            <ConferenceStandingsColumn
              conference="AFC"
              divisions={fantasyGrouped.AFC}
              isFantasy={true}
            />
            <ConferenceStandingsColumn
              conference="NFC"
              divisions={fantasyGrouped.NFC}
              isFantasy={true}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
