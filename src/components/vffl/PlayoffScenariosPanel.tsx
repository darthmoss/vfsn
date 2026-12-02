"use client";

import { useState, type CSSProperties } from "react";
import type {
  PlayoffScenarioSummary,
  ScenarioStatusTag,
  TeamPlayoffScenario,
} from "@/app/vffl/standings/playoffScenarios";

interface PlayoffScenariosPanelProps {
  scenarios: PlayoffScenarioSummary;
}

function formatScore(val: number): string {
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSignedDiff(val: number): string {
  const prefix = val > 0 ? "+" : val < 0 ? "-" : "";
  return `${prefix}${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStatusPillStyle(statusTag: ScenarioStatusTag): {
  style: CSSProperties;
  extraClass: string;
} {
  switch (statusTag) {
    case "Win & Bye":
    case "Win & In":
      return {
        style: {
          backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
          color: "var(--nav-background, var(--vfsn-surface))",
          borderColor: "var(--nav-highlight, var(--vfsn-accent-1))",
        },
        extraClass: "",
      };
    case "Controls Destiny":
      return {
        style: {
          backgroundColor: "rgba(0, 0, 0, 0.35)",
          color: "var(--nav-highlight, var(--vfsn-accent-1))",
          borderColor: "var(--nav-highlight, var(--vfsn-accent-1))",
        },
        extraClass: "",
      };
    case "Needs Help":
      return {
        style: {
          backgroundColor: "rgba(0, 0, 0, 0.35)",
          color: "var(--nav-text, var(--vfsn-text))",
          borderColor: "var(--vfsn-border)",
        },
        extraClass: "",
      };
    case "Longshot":
      return {
        style: {
          backgroundColor: "rgba(0, 0, 0, 0.35)",
          color: "var(--nav-text, var(--vfsn-text))",
          borderColor: "var(--vfsn-border)",
        },
        extraClass: "opacity-65",
      };
  }
}

function ScenarioTeamCard({ team }: { team: TeamPlayoffScenario }) {
  const pill = getStatusPillStyle(team.statusTag);
  const showTiebreakers =
    team.raceType === "PLAYOFFS" && team.tiebreakers.length > 0;

  return (
    <article
      className="rounded-lg border border-[var(--vfsn-border)] p-4 flex flex-col gap-2.5"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.2)",
      }}
    >
      {/* Row 1: Standing + Team Name + Record + PF (Left) | Status Pill (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <h4 className="text-sm font-black tracking-tight flex items-baseline">
            <span className="opacity-75 font-extrabold mr-1.5 tabular-nums">
              #{team.standing}
            </span>
            <span
              style={{
                color: "var(--nav-highlight, var(--vfsn-accent-1))",
              }}
            >
              {team.teamName}
            </span>
          </h4>
          <span className="text-xs font-extrabold tabular-nums opacity-85">
            {team.record}
          </span>
          <span className="text-xs opacity-40" aria-hidden="true">
            •
          </span>
          <span className="text-xs font-bold tabular-nums opacity-80">
            {formatScore(team.pointsFor)}
          </span>
        </div>

        <span
          className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap ${pill.extraClass}`}
          style={pill.style}
        >
          {team.statusTag}
        </span>
      </div>

      {/* Row 2: Upcoming Opponent Pill(s) */}
      {team.upcomingMatchups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {team.upcomingMatchups.map((m) => (
            <span
              key={`${team.managerId}-wk-${m.week}-${m.opponentManagerId}`}
              className="inline-flex items-center px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold tracking-tight"
              style={{
                backgroundColor: "rgba(0, 0, 0, 0.35)",
              }}
            >
              <span className="opacity-70 mr-1.5">Wk {m.week} vs.</span>
              <span className="opacity-75 font-extrabold mr-1.5 tabular-nums">
                #{m.opponentStanding}
              </span>
              <span>{m.opponentTeamName}</span>
              <span className="opacity-70 ml-1.5 tabular-nums">
                ({m.opponentRecord})
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Row 3: Primary & Secondary Paths */}
      <div className="flex flex-col gap-1">
        <p className="text-[13px] font-semibold leading-snug">
          {team.primaryPath}
        </p>
        {team.secondaryPath && (
          <p className="text-xs font-medium leading-snug opacity-70">
            {team.secondaryPath}
          </p>
        )}
      </div>

      {/* Row 4: PF Tiebreaker Chips (Playoff Bubble) */}
      {showTiebreakers && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {team.tiebreakers.map((tb) => {
            const isAhead = tb.pfDiff >= 0;
            return (
              <span
                key={`${team.managerId}-tb-${tb.rivalManagerId}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold tabular-nums"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.35)",
                }}
              >
                <span className="opacity-65">vs.</span>
                <span className="opacity-75 font-extrabold">
                  #{tb.rivalStanding}
                </span>
                <span className="opacity-90">{tb.rivalTeamName}</span>
                <span
                  className="font-black ml-0.5"
                  style={{
                    color: isAhead
                      ? "var(--nav-highlight, var(--vfsn-accent-1))"
                      : "var(--nav-text, var(--vfsn-text))",
                    opacity: isAhead ? 1 : 0.7,
                  }}
                >
                  {formatSignedDiff(tb.pfDiff)}
                </span>
              </span>
            );
          })}
        </div>
      )}
    </article>
  );
}

type RaceView = "BUBBLE" | "BYE";

const RACE_OPTIONS: { id: RaceView; label: string }[] = [
  { id: "BUBBLE", label: "Playoff Bubble" },
  { id: "BYE", label: "Bye-Week Race" },
];

export default function PlayoffScenariosPanel({
  scenarios,
}: PlayoffScenariosPanelProps) {
  const hasBubble = scenarios.playoffBubble.length > 0;
  const hasBye = scenarios.byeRace.length > 0;
  const [selectedRace, setSelectedRace] = useState<RaceView>(
    hasBubble ? "BUBBLE" : "BYE"
  );

  if (!hasBubble && !hasBye) {
    return null;
  }

  // Fall back to whichever race is still open if the selected one is empty.
  const activeRace: RaceView =
    selectedRace === "BUBBLE" && !hasBubble
      ? "BYE"
      : selectedRace === "BYE" && !hasBye
        ? "BUBBLE"
        : selectedRace;

  const teams =
    activeRace === "BUBBLE" ? scenarios.playoffBubble : scenarios.byeRace;
  const headline =
    activeRace === "BUBBLE" ? scenarios.bubbleHeadline : scenarios.byeHeadline;

  const windowLabel =
    scenarios.weeksRemaining === 1
      ? `Week ${scenarios.lastRegWeek} Finale`
      : `Final ${scenarios.weeksRemaining} Weeks • Wks ${scenarios.completedWeek + 1}–${scenarios.lastRegWeek}`;

  return (
    <div className="w-full pt-5 border-t border-[var(--vfsn-border)] flex flex-col gap-4">
      {/* Header: Title + Window (Left) | Race Toggle (Right) */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h3
            className="text-base font-black uppercase tracking-tight whitespace-nowrap"
            style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
          >
            Playoff Scenarios
          </h3>
          <span
            className="inline-flex items-center px-3 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-85 whitespace-nowrap"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.35)" }}
          >
            {windowLabel}
          </span>
          {headline && (
            <span className="text-xs font-bold opacity-75 truncate">
              {headline}
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Playoff Scenario Race"
          className="inline-flex items-center p-1 rounded-[10px] border border-[var(--vfsn-border)] gap-1 shrink-0"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
        >
          {RACE_OPTIONS.map((option) => {
            const isActive = activeRace === option.id;
            const isEmpty = option.id === "BUBBLE" ? !hasBubble : !hasBye;
            return (
              <button
                key={`race-${option.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={isEmpty}
                onClick={() => setSelectedRace(option.id)}
                className="px-4 py-1.5 rounded-[8px] text-[11px] font-black uppercase tracking-[0.14em] transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: isActive
                    ? "var(--nav-highlight, var(--vfsn-accent-1))"
                    : "transparent",
                  color: isActive
                    ? "var(--nav-background, var(--vfsn-surface))"
                    : "var(--nav-text, var(--vfsn-text))",
                  opacity: isActive ? 1 : isEmpty ? 0.35 : 0.8,
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Team cards: 2-column grid, reading left-to-right then top-down (by standing). */}
      <div className="grid grid-cols-2 gap-4 items-stretch">
        {teams.map((team) => (
          <ScenarioTeamCard
            key={`${team.raceType}-${team.managerId}`}
            team={team}
          />
        ))}
      </div>
    </div>
  );
}
