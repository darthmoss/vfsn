"use client";

import { useState } from "react";
import {
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type {
  TeamAcquisitionBreakdownRow,
  TeamPositionAnalysisRow,
  TeamSeasonAnalysisRow,
} from "@/app/vffl/team-analysis/mockData";
import {
  CANONICAL_POSITIONS,
  normalizePosition,
} from "@/app/vffl/team-analysis/statConfig";
import {
  ACCENT,
  BORDER,
  CARD_CLASS,
  CARD_STYLE,
  CHART_TICK,
  CHART_TOOLTIP_STYLE,
  INSET_BG,
  MEDIAN_STROKE,
  SERIES_PRIMARY,
  SURFACE,
  TEXT,
  fmtFpts,
  fmtPct,
  fmtRank,
  getAcquisitionColor,
} from "./theme";

interface TeamAnalyticalSidebarProps {
  season: TeamSeasonAnalysisRow;
  positions: TeamPositionAnalysisRow[];
  acquisitions: TeamAcquisitionBreakdownRow[];
}

const ACQUISITION_ORDER = [
  "Drafted",
  "Traded",
  "Waivers",
  "Free Agents",
] as const;

interface RankRadarDatum {
  axis: string;
  invScore: number;
  posRank: number | null;
  teamCount: number;
  totalFpts: number;
}

interface DnaRadarDatum {
  axis: string;
  score: number;
  rawDisplay: string;
  description: string;
}

interface AcquisitionSliceDatum {
  acquisitionType: string;
  actualFpts: number;
  pctShare: number;
  playerCount: number;
  fill: string;
}

function RankRadarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: RankRadarDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[175px] flex flex-col gap-1.5">
      <div className="pb-1 border-b border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.14em]">
        {d.axis}
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">Rank</span>
        <span className="font-black" style={{ color: ACCENT }}>
          {fmtRank(d.posRank)}{" "}
          <span className="opacity-70 font-bold">of {d.teamCount}</span>
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">Total</span>
        <span className="font-black">{fmtFpts(d.totalFpts)}</span>
      </div>
    </div>
  );
}

function DnaRadarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: DnaRadarDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[205px] max-w-[240px] flex flex-col gap-1.5">
      <div className="pb-1 border-b border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.14em]">
        {d.axis}
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">DNA Score</span>
        <span className="font-black" style={{ color: ACCENT }}>
          {d.score.toFixed(1)} / 100
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">Season Stat</span>
        <span className="font-bold">{d.rawDisplay}</span>
      </div>
      <p className="pt-1.5 mt-0.5 border-t border-[var(--vfsn-border)] text-[11px] font-semibold leading-snug opacity-80 m-0">
        {d.description}
      </p>
    </div>
  );
}

function AcquisitionTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: AcquisitionSliceDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[185px] flex flex-col gap-1.5">
      <div className="pb-1 border-b border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.14em]">
        {d.acquisitionType}
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">Starter Scoring</span>
        <span className="font-black" style={{ color: ACCENT }}>
          {fmtFpts(d.actualFpts)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-75">Share</span>
        <span className="font-bold">{fmtPct(d.pctShare)}</span>
      </div>
    </div>
  );
}

export default function TeamAnalyticalSidebar({
  season,
  positions,
  acquisitions,
}: TeamAnalyticalSidebarProps) {
  const [posMode, setPosMode] = useState<"total" | "avg">("total");
  const [hoveredDnaAxis, setHoveredDnaAxis] = useState<string | null>(null);

  const posMap = new Map(
    positions.map((p) => [normalizePosition(p.position), p])
  );

  // 1. Position Scoring Radar Data (6 axes)
  const posRadarData = CANONICAL_POSITIONS.map((axis) => {
    const row = posMap.get(axis);
    const teamVal =
      posMode === "total" ? (row?.totalFpts ?? 0) : (row?.avgFpts ?? 0);
    const vfflAvg =
      posMode === "total"
        ? (row?.vfflAvgTotalFpts ?? null)
        : (row?.vfflAvgWkFpts ?? null);
    return {
      axis,
      teamVal: Number(teamVal.toFixed(2)),
      vfflAvg: vfflAvg !== null ? Number(vfflAvg.toFixed(2)) : null,
    };
  });
  const hasVfflPosAvg = posRadarData.some((d) => d.vfflAvg !== null);

  // 2. Position Rank Radar Data (Inverted scale: #1 at outer edge)
  const fallbackTeamCount = season.teamCount ?? 20;
  const rankRadarData: RankRadarDatum[] = CANONICAL_POSITIONS.map((axis) => {
    const row = posMap.get(axis);
    const tc = row?.teamCount ?? fallbackTeamCount;
    const rank = row?.posRank ?? null;
    const inv =
      row?.invRankScore !== null && row?.invRankScore !== undefined
        ? row.invRankScore
        : rank !== null && rank > 0
          ? Math.max(1, tc + 1 - rank)
          : 0;
    return {
      axis,
      invScore: inv,
      posRank: rank,
      teamCount: tc,
      totalFpts: row?.totalFpts ?? 0,
    };
  });
  const maxTeamCount = Math.max(
    fallbackTeamCount,
    ...rankRadarData.map((d) => d.teamCount)
  );

  // 3. Team DNA Radar Data (5 axes on 0–100 scale)
  const luckDiff = season.rawLuckWinPctDiff;
  const luckRawText =
    luckDiff !== null && luckDiff !== undefined
      ? `${luckDiff >= 0 ? "+" : ""}${(luckDiff * 100).toFixed(1)}% W%`
      : "—";

  const dnaRadarData: DnaRadarDatum[] = [
    {
      axis: "Actual FPTS",
      score: Number((season.dnaActualFpts ?? 0).toFixed(1)),
      rawDisplay: fmtFpts(season.totalActualFpts),
      description:
        "Total starter points scored this season, scaled 0–100 across the league.",
    },
    {
      axis: "Optimization %",
      score: Number((season.dnaOptPct ?? 0).toFixed(1)),
      rawDisplay: fmtPct(season.optPct),
      description:
        "Share of optimal lineup points actually started (Actual / Optimal FPTS).",
    },
    {
      axis: "Consistency",
      score: Number((season.dnaConsistency ?? 0).toFixed(1)),
      rawDisplay:
        season.rawWkStddev !== null && season.rawWkStddev !== undefined
          ? `±${fmtFpts(season.rawWkStddev)} / Wk`
          : "—",
      description:
        "Inverse of weekly score standard deviation — higher means steadier week-to-week scoring.",
    },
    {
      axis: "Boom Potential",
      score: Number((season.dnaBoom ?? 0).toFixed(1)),
      rawDisplay:
        season.rawMaxWkFpts !== null && season.rawMaxWkFpts !== undefined
          ? `Max ${fmtFpts(season.rawMaxWkFpts)}`
          : "—",
      description:
        "Ceiling strength based on average VFFL All-Play Win % across the team's top 3 weeks.",
    },
    {
      axis: "Luck",
      score: Number((season.dnaLuck ?? 0).toFixed(1)),
      rawDisplay: luckRawText,
      description:
        "Actual H2H Win % minus Overall All-Play Win % — measures schedule fortune.",
    },
  ];

  // 4. Draft / Acquisition Donut Data (4 CSS-variable slices, zero hex)
  const acqByType = new Map(
    acquisitions.map((a) => [a.acquisitionType ?? "", a])
  );
  const donutSlices: AcquisitionSliceDatum[] = ACQUISITION_ORDER.map(
    (bucket) => {
      const row = acqByType.get(bucket);
      return {
        acquisitionType: bucket,
        actualFpts: Number((row?.actualFpts ?? 0).toFixed(2)),
        pctShare: row?.pctShare ?? 0,
        playerCount: row?.playerCount ?? 0,
        fill: getAcquisitionColor(bucket),
      };
    }
  );
  const totalAcqFpts = donutSlices.reduce((acc, s) => acc + s.actualFpts, 0);
  const nonZeroSlices = donutSlices.filter((s) => s.actualFpts > 0);

  return (
    <aside
      aria-label="Team Analytical Charts"
      className="w-full flex flex-col gap-8"
    >
      {/* 1. Position Radar (Total | Avg Toggle) */}
      <section
        aria-label="Position Radar"
        className={`${CARD_CLASS} flex flex-col gap-4`}
        style={CARD_STYLE}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--vfsn-border)]">
          <h2
            className="text-base font-black uppercase tracking-[0.12em] m-0"
            style={{ color: ACCENT }}
          >
            Position Radar
          </h2>

          <div
            role="group"
            aria-label="Position radar mode"
            className="inline-flex items-center rounded-lg border border-[var(--vfsn-border)] p-0.5"
            style={{ backgroundColor: INSET_BG }}
          >
            {(
              [
                { key: "total", label: "Total" },
                { key: "avg", label: "Avg" },
              ] as const
            ).map((opt) => {
              const isActive = posMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setPosMode(opt.key)}
                  className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
                  style={
                    isActive
                      ? { backgroundColor: ACCENT, color: SURFACE }
                      : { color: TEXT, opacity: 0.78 }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 420, height: 300 }}
          >
            <RadarChart
              data={posRadarData}
              outerRadius="82%"
              margin={{ top: 4, right: 12, bottom: 4, left: 12 }}
            >
              <PolarGrid stroke={BORDER} />
              <PolarAngleAxis
                dataKey="axis"
                tick={{ ...CHART_TICK, fontSize: 11, fontWeight: 900 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, "auto"]}
                tick={false}
                axisLine={false}
              />
              {hasVfflPosAvg && (
                <Radar
                  name="VFFL Avg"
                  dataKey="vfflAvg"
                  stroke={MEDIAN_STROKE}
                  fill={MEDIAN_STROKE}
                  fillOpacity={0.08}
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  isAnimationActive={false}
                />
              )}
              <Radar
                name={posMode === "total" ? "Team Total" : "Team Avg / Wk"}
                dataKey="teamVal"
                stroke={SERIES_PRIMARY}
                fill={SERIES_PRIMARY}
                fillOpacity={0.28}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                labelStyle={{ color: TEXT, fontWeight: 900 }}
                itemStyle={{ color: TEXT }}
                formatter={(value) =>
                  typeof value === "number" ? fmtFpts(value) : "—"
                }
              />
              {hasVfflPosAvg && (
                <Legend
                  wrapperStyle={{
                    color: TEXT,
                    fontSize: 10,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                  }}
                />
              )}
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 2. Position Rank Radar (Inverted Scale: #1 Outer Edge) */}
      <section
        aria-label="Position Rank Radar"
        className={`${CARD_CLASS} flex flex-col gap-4`}
        style={CARD_STYLE}
      >
        <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-[var(--vfsn-border)]">
          <h2
            className="text-base font-black uppercase tracking-[0.12em] m-0"
            style={{ color: ACCENT }}
          >
            Position Rank Radar
          </h2>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65">
            #1 Outer Edge
          </span>
        </div>

        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 420, height: 300 }}
          >
            <RadarChart
              data={rankRadarData}
              outerRadius="82%"
              margin={{ top: 4, right: 12, bottom: 4, left: 12 }}
            >
              <PolarGrid stroke={BORDER} />
              <PolarAngleAxis
                dataKey="axis"
                tick={{ ...CHART_TICK, fontSize: 11, fontWeight: 900 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, maxTeamCount]}
                tick={false}
                axisLine={false}
              />
              <Radar
                name="Position Rank"
                dataKey="invScore"
                stroke={SERIES_PRIMARY}
                fill={SERIES_PRIMARY}
                fillOpacity={0.28}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Tooltip content={<RankRadarTooltip />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 3. Team DNA Radar (5 Axes on 0–100 Scale) */}
      <section
        aria-label="Team DNA Radar"
        className={`${CARD_CLASS} flex flex-col gap-4`}
        style={CARD_STYLE}
      >
        <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-[var(--vfsn-border)]">
          <h2
            className="text-base font-black uppercase tracking-[0.12em] m-0"
            style={{ color: ACCENT }}
          >
            Team DNA
          </h2>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65">
            0 – 100 Index
          </span>
        </div>

        <div className="relative w-full h-[300px] min-w-0">
          {(() => {
            const activeDna = hoveredDnaAxis
              ? dnaRadarData.find((d) => d.axis === hoveredDnaAxis) ?? null
              : null;
            if (!activeDna) return null;
            return (
              <div
                role="tooltip"
                style={CHART_TOOLTIP_STYLE}
                className="pointer-events-none z-30 absolute left-1/2 -translate-x-1/2 bottom-2 w-[250px] p-3 flex flex-col gap-1.5"
              >
                <div className="pb-1 border-b border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.14em]">
                  {activeDna.axis}
                </div>
                <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
                  <span className="font-bold opacity-75">DNA Score</span>
                  <span className="font-black" style={{ color: ACCENT }}>
                    {activeDna.score.toFixed(1)} / 100
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
                  <span className="font-bold opacity-75">Season Stat</span>
                  <span className="font-bold">{activeDna.rawDisplay}</span>
                </div>
                <p className="pt-1.5 mt-0.5 border-t border-[var(--vfsn-border)] text-[11px] font-semibold leading-snug opacity-80 m-0">
                  {activeDna.description}
                </p>
              </div>
            );
          })()}

          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 420, height: 300 }}
          >
            <RadarChart
              data={dnaRadarData}
              outerRadius="76%"
              margin={{ top: 10, right: 24, bottom: 10, left: 24 }}
            >
              <PolarGrid stroke={BORDER} />
              <PolarAngleAxis
                dataKey="axis"
                tick={(tickProps) => {
                  const x = Number(tickProps.x ?? 0);
                  const y = Number(tickProps.y ?? 0);
                  const anchor = tickProps.textAnchor ?? "middle";
                  const label = String(tickProps.payload?.value ?? "");
                  const isLeft = anchor === "end";
                  const isRight = anchor === "start";
                  const textX = isRight ? x + 15 : isLeft ? x - 15 : x - 8;
                  const iconX = isRight ? x + 6 : isLeft ? x - 6 : x + 36;
                  const isHovered = hoveredDnaAxis === label;

                  return (
                    <g
                      className="cursor-help"
                      onMouseEnter={() => setHoveredDnaAxis(label)}
                      onMouseLeave={() =>
                        setHoveredDnaAxis((prev) =>
                          prev === label ? null : prev
                        )
                      }
                    >
                      <text
                        x={textX}
                        y={y}
                        dy={3}
                        textAnchor={anchor}
                        fill={TEXT}
                        fontSize={10}
                        fontWeight={900}
                      >
                        {label}
                      </text>
                      <circle
                        cx={iconX}
                        cy={y}
                        r={6}
                        fill={INSET_BG}
                        stroke={isHovered ? ACCENT : BORDER}
                        strokeWidth={1}
                      />
                      <text
                        x={iconX}
                        y={y}
                        dy={3}
                        textAnchor="middle"
                        fill={ACCENT}
                        fontSize={8.5}
                        fontWeight={900}
                      >
                        i
                      </text>
                    </g>
                  );
                }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tick={false}
                axisLine={false}
              />
              <Radar
                name="Team DNA"
                dataKey="score"
                stroke={SERIES_PRIMARY}
                fill={SERIES_PRIMARY}
                fillOpacity={0.3}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Tooltip content={<DnaRadarTooltip />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 4. Draft / Acquisition Donut Chart */}
      <section
        aria-label="Acquisition Breakdown"
        className={`${CARD_CLASS} flex flex-col gap-5`}
        style={CARD_STYLE}
      >
        <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-[var(--vfsn-border)]">
          <h2
            className="text-base font-black uppercase tracking-[0.12em] m-0"
            style={{ color: ACCENT }}
          >
            Acquisition Breakdown
          </h2>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65">
            Starters
          </span>
        </div>

        <div className="relative w-full h-[225px] min-w-0">
          {nonZeroSlices.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs font-bold uppercase tracking-[0.14em] opacity-60">
              No starter scoring recorded
            </div>
          ) : (
            <>
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 420, height: 225 }}
              >
                <PieChart>
                  <Pie
                    data={nonZeroSlices}
                    dataKey="actualFpts"
                    nameKey="acquisitionType"
                    cx="50%"
                    cy="50%"
                    innerRadius="64%"
                    outerRadius="88%"
                    paddingAngle={nonZeroSlices.length > 1 ? 2 : 0}
                    cornerRadius={4}
                    stroke={SURFACE}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Tooltip
                    content={<AcquisitionTooltip />}
                    wrapperStyle={{ zIndex: 30 }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Total Starter Actual Score */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span
                  className="text-xl font-black tabular-nums leading-none"
                  style={{ color: ACCENT }}
                >
                  {fmtFpts(totalAcqFpts)}
                </span>
                <span className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.16em] opacity-65">
                  Total Actual
                </span>
              </div>
            </>
          )}
        </div>

        {/* Clean 4-Channel Legend */}
        <ul className="w-full flex flex-col gap-2 m-0 p-0 list-none">
          {donutSlices.map((slice) => (
            <li
              key={slice.acquisitionType}
              className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-[var(--vfsn-border)] text-xs tabular-nums"
              style={{ backgroundColor: INSET_BG }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-sm shrink-0 border border-[var(--vfsn-border)]"
                  style={{ backgroundColor: slice.fill }}
                />
                <span className="font-extrabold uppercase tracking-wider truncate">
                  {slice.acquisitionType}
                </span>
              </span>
              <span className="flex items-center gap-3 shrink-0">
                <span className="font-black">{fmtFpts(slice.actualFpts)}</span>
                <span className="w-12 text-right font-bold opacity-75">
                  {fmtPct(slice.pctShare)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
