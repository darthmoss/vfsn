"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import type { TeamWeeklyAnalysisRow } from "@/app/vffl/team-analysis/mockData";
import {
  ACCENT,
  BORDER,
  CARD_CLASS,
  CARD_STYLE,
  CHART_TICK,
  CHART_TOOLTIP_STYLE,
  INSET_BG,
  SERIES_NEGATIVE,
  SERIES_PRIMARY,
  SERIES_SECONDARY,
  SURFACE,
  TEXT,
  fmtFpts,
  fmtSignedFpts,
} from "./theme";

type WeeklyColumnMode = "diff" | "perf";

interface WeeklyPerformanceChartCardProps {
  teamName: string;
  weekly: TeamWeeklyAnalysisRow[];
}

interface WeeklyBarDatum {
  weekNum: number;
  weekLabel: string;
  teamName: string;
  opponentTeamName: string;
  wkActualFpts: number;
  opponentActualFpts: number | null;
  h2hDiff: number;
  hasOpponent: boolean;
  h2hResult: string | null;
  wkProjFpts: number;
  wkMaxFpts: number;
  wkPerfDiff: number;
}

function DifferentialBarShape(props: BarShapeProps) {
  const datum = props.payload as WeeklyBarDatum | undefined;
  const diff = datum?.h2hDiff ?? 0;
  const isPositive = diff >= 0;
  return (
    <Rectangle
      x={props.x}
      y={props.y}
      width={props.width}
      height={props.height}
      fill={isPositive ? SERIES_PRIMARY : SERIES_NEGATIVE}
      stroke={isPositive ? SERIES_PRIMARY : BORDER}
      strokeWidth={1}
      radius={isPositive ? [5, 5, 0, 0] : [0, 0, 5, 5]}
    />
  );
}

function OverlayScoreBarShape(props: BarShapeProps) {
  const datum = props.payload as WeeklyBarDatum | undefined;
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const width = Number(props.width ?? 0);
  const height = Number(props.height ?? 0);
  if (!datum || width <= 0 || height <= 0) return null;

  const baselineY = y + height;
  const maxVal = Math.max(datum.wkMaxFpts, 0.0001);
  const projHeight = Math.max(0, (datum.wkProjFpts / maxVal) * height);
  const projY = baselineY - projHeight;

  const actHeight = Math.max(0, (datum.wkActualFpts / maxVal) * height);
  const actY = baselineY - actHeight;

  const innerWidth = Math.max(8, Math.round(width * 0.56));
  const innerX = x + (width - innerWidth) / 2;

  return (
    <g>
      {projHeight > 0 && (
        <Rectangle
          x={x}
          y={projY}
          width={width}
          height={projHeight}
          fill={SERIES_SECONDARY}
          fillOpacity={0.45}
          stroke={BORDER}
          strokeWidth={1}
          radius={[5, 5, 0, 0]}
        />
      )}
      {actHeight > 0 && (
        <Rectangle
          x={innerX}
          y={actY}
          width={innerWidth}
          height={actHeight}
          fill={SERIES_PRIMARY}
          radius={[4, 4, 0, 0]}
        />
      )}
    </g>
  );
}

function MatchupDiffTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: WeeklyBarDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  const isWin = d.h2hDiff > 0;
  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[230px] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4 pb-1.5 border-b border-[var(--vfsn-border)]">
        <span className="text-xs font-black uppercase tracking-[0.14em]">
          Week {d.weekNum}
        </span>
        {d.h2hResult && (
          <span
            className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider"
            style={
              d.h2hResult === "W"
                ? { backgroundColor: ACCENT, color: SURFACE }
                : { backgroundColor: INSET_BG, color: TEXT }
            }
          >
            {d.h2hResult}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span
          className="font-black truncate max-w-[155px]"
          style={isWin ? { color: ACCENT } : { color: TEXT }}
        >
          {d.teamName}
        </span>
        <span
          className="font-black"
          style={isWin ? { color: ACCENT } : { color: TEXT }}
        >
          {fmtFpts(d.wkActualFpts)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-85 truncate max-w-[155px]">
          {d.hasOpponent ? d.opponentTeamName : "Bye Week"}
        </span>
        <span className="font-bold opacity-85">
          {d.hasOpponent && d.opponentActualFpts !== null
            ? fmtFpts(d.opponentActualFpts)
            : "—"}
        </span>
      </div>

      {d.hasOpponent && (
        <div className="flex items-center justify-between gap-4 pt-1.5 border-t border-[var(--vfsn-border)] text-xs tabular-nums">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-70">
            Differential
          </span>
          <span
            className="font-black"
            style={isWin ? { color: ACCENT } : { color: TEXT }}
          >
            {fmtSignedFpts(d.h2hDiff)}
          </span>
        </div>
      )}
    </div>
  );
}

function PerformanceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: WeeklyBarDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  const beatProj = d.wkPerfDiff > 0;
  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[210px] flex flex-col gap-2">
      <div className="pb-1.5 border-b border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.14em]">
        Week {d.weekNum}
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-black" style={{ color: SERIES_PRIMARY }}>
          Actual
        </span>
        <span className="font-black" style={{ color: SERIES_PRIMARY }}>
          {fmtFpts(d.wkActualFpts)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
        <span className="font-bold opacity-85">Projected</span>
        <span className="font-bold opacity-85">{fmtFpts(d.wkProjFpts)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-1.5 border-t border-[var(--vfsn-border)] text-xs tabular-nums">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-70">
          +/- vs Proj
        </span>
        <span
          className="font-black"
          style={beatProj ? { color: ACCENT } : { color: TEXT }}
        >
          {fmtSignedFpts(d.wkPerfDiff)}
        </span>
      </div>
    </div>
  );
}

export default function WeeklyPerformanceChartCard({
  teamName,
  weekly,
}: WeeklyPerformanceChartCardProps) {
  const [mode, setMode] = useState<WeeklyColumnMode>("diff");

  const data: WeeklyBarDatum[] = [...weekly]
    .filter((w) => (w.week ?? 0) > 0)
    .sort((a, b) => (a.week ?? 0) - (b.week ?? 0))
    .map((w) => {
      const wkAct = w.wkActualFpts ?? 0;
      const oppAct = w.opponentActualFpts;
      const hasOpponent =
        w.opponentManagerId !== null ||
        (w.opponentTeamName !== null && w.opponentTeamName.trim().length > 0);
      const diff =
        w.h2hDiff !== null && w.h2hDiff !== undefined
          ? w.h2hDiff
          : hasOpponent && oppAct !== null
            ? Number((wkAct - oppAct).toFixed(2))
            : 0;
      const proj = w.wkProjFpts ?? 0;
      const perfDiff =
        w.wkPerfDiff !== null && w.wkPerfDiff !== undefined
          ? w.wkPerfDiff
          : Number((wkAct - proj).toFixed(2));

      return {
        weekNum: w.week ?? 0,
        weekLabel: `W${w.week}`,
        teamName: w.teamName ?? teamName,
        opponentTeamName: w.opponentTeamName ?? "Opponent",
        wkActualFpts: wkAct,
        opponentActualFpts: oppAct,
        h2hDiff: diff,
        hasOpponent,
        h2hResult: w.h2hResult,
        wkProjFpts: proj,
        wkMaxFpts: Math.max(wkAct, proj),
        wkPerfDiff: perfDiff,
      };
    });

  return (
    <section
      aria-label="Weekly Matchup and Scoring Breakdown"
      className={`${CARD_CLASS} w-full flex flex-col gap-5`}
      style={CARD_STYLE}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <h2
          className="text-lg font-black uppercase tracking-[0.1em] m-0"
          style={{ color: ACCENT }}
        >
          {mode === "diff"
            ? "Weekly H2H Differential"
            : "Weekly Scoring vs. Projection"}
        </h2>

        <div
          role="group"
          aria-label="Weekly column chart mode"
          className="inline-flex items-center rounded-xl border border-[var(--vfsn-border)] p-1 gap-1"
          style={{ backgroundColor: INSET_BG }}
        >
          {(
            [
              { key: "diff", label: "H2H Differential" },
              { key: "perf", label: "Performance" },
            ] as const
          ).map((opt) => {
            const isActive = mode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setMode(opt.key)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
                style={
                  isActive
                    ? { backgroundColor: ACCENT, color: SURFACE }
                    : { color: TEXT, opacity: 0.8 }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full h-[290px] min-w-0">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-bold uppercase tracking-[0.14em] opacity-60">
            No weekly matchup data available
          </div>
        ) : mode === "diff" ? (
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 1200, height: 290 }}
          >
            <BarChart
              data={data}
              margin={{ top: 12, right: 16, bottom: 4, left: -8 }}
            >
              <CartesianGrid
                stroke={BORDER}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="weekLabel"
                tick={CHART_TICK}
                stroke={BORDER}
                tickLine={false}
              />
              <YAxis
                tick={CHART_TICK}
                stroke={BORDER}
                tickLine={false}
                width={52}
                tickFormatter={(v) =>
                  Number(v) > 0
                    ? `+${Math.round(Number(v))}`
                    : `${Math.round(Number(v))}`
                }
              />
              <ReferenceLine y={0} stroke={BORDER} strokeWidth={1.75} />
              <Tooltip
                content={<MatchupDiffTooltip />}
                cursor={{ fill: INSET_BG }}
              />
              <Bar
                dataKey="h2hDiff"
                name="H2H Differential"
                maxBarSize={44}
                shape={DifferentialBarShape}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex flex-col gap-2">
            <div className="w-full flex-1 min-h-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 1200, height: 262 }}
              >
                <BarChart
                  data={data}
                  margin={{ top: 12, right: 16, bottom: 4, left: -8 }}
                >
                  <CartesianGrid
                    stroke={BORDER}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="weekLabel"
                    tick={CHART_TICK}
                    stroke={BORDER}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, "auto"]}
                    tick={CHART_TICK}
                    stroke={BORDER}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    content={<PerformanceTooltip />}
                    cursor={{ fill: INSET_BG }}
                  />
                  <Bar
                    dataKey="wkMaxFpts"
                    name="Score"
                    maxBarSize={44}
                    shape={OverlayScoreBarShape}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-center gap-6 text-[11px] font-extrabold uppercase tracking-[0.12em]">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: SERIES_PRIMARY }}
                />
                <span>Actual</span>
              </span>
              <span className="inline-flex items-center gap-2 opacity-85">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-sm border border-[var(--vfsn-border)]"
                  style={{ backgroundColor: SERIES_SECONDARY, opacity: 0.55 }}
                />
                <span>Projected</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
