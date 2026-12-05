"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TeamPlayerSeasonRow } from "@/app/vffl/team-analysis/mockData";
import {
  DEFAULT_METRIC_KEY,
  POSITION_HIGHLIGHT_METRICS,
  computeHighlightSummary,
  formatHighlightStat,
  normalizePosition,
  numVal,
  type HighlightMetricDef,
  type PrunedPlayerWeeklyRow,
} from "@/app/vffl/team-analysis/statConfig";
import {
  ACCENT,
  BORDER,
  CHART_TICK,
  CHART_TOOLTIP_STYLE,
  INSET_BG,
  INSET_DEEP_BG,
  SERIES_PRIMARY,
  SERIES_SECONDARY,
  SURFACE,
  TEXT,
  fmtFpts,
  fmtSignedFpts,
} from "./theme";

interface PlayerHighlightDrawerProps {
  player: TeamPlayerSeasonRow;
  weeklyRows: PrunedPlayerWeeklyRow[];
  allWeeks?: number[];
}

interface WeeklyHighlightPoint {
  weekNum: number;
  weekLabel: string;
  opponent: string | null;
  slot: string | null;
  actualFpts: number | null;
  projFpts: number | null;
  fptsDiff: number | null;
  statValue: number | null;
  secondaryValue: number | null;
  statPoints: number | null;
}

function HighlightTooltip({
  active,
  payload,
  def,
}: {
  active?: boolean;
  payload?: readonly { payload?: WeeklyHighlightPoint }[];
  def: HighlightMetricDef;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload;
  if (!p) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[195px] flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 pb-1 border-b border-[var(--vfsn-border)]">
        <span className="text-xs font-black uppercase tracking-[0.14em]">
          Week {p.weekNum}
          {p.opponent ? ` · vs ${p.opponent}` : ""}
        </span>
        {p.slot && (
          <span
            className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"
            style={{ backgroundColor: INSET_BG, color: TEXT }}
          >
            {p.slot}
          </span>
        )}
      </div>

      {def.kind === "dual-fpts" ? (
        <>
          <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
            <span className="font-black" style={{ color: SERIES_PRIMARY }}>
              Actual
            </span>
            <span className="font-black" style={{ color: SERIES_PRIMARY }}>
              {p.actualFpts !== null ? fmtFpts(p.actualFpts) : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
            <span className="font-bold opacity-85">Projected</span>
            <span className="font-bold opacity-85">
              {p.projFpts !== null ? fmtFpts(p.projFpts) : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[var(--vfsn-border)] text-xs tabular-nums">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-70">
              +/-
            </span>
            <span
              className="font-black"
              style={
                p.fptsDiff !== null && p.fptsDiff > 0
                  ? { color: ACCENT }
                  : { color: TEXT }
              }
            >
              {p.fptsDiff !== null ? fmtSignedFpts(p.fptsDiff) : "—"}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4 text-xs tabular-nums">
            <span className="font-black" style={{ color: SERIES_PRIMARY }}>
              {def.label}
            </span>
            <span className="font-black" style={{ color: SERIES_PRIMARY }}>
              {formatHighlightStat(p.statValue, def.format, { perGame: true })}
            </span>
          </div>
          {def.secondary && p.secondaryValue !== null && (
            <div className="flex items-center justify-between gap-4 text-xs tabular-nums opacity-85">
              <span className="font-bold">{def.secondary.label}</span>
              <span className="font-bold">
                {formatHighlightStat(p.secondaryValue, def.format, { perGame: true })}
              </span>
            </div>
          )}
          {p.statPoints !== null && (
            <div className="flex items-center justify-between gap-4 text-xs tabular-nums opacity-85">
              <span className="font-bold">Category Pts</span>
              <span className="font-bold">{fmtFpts(p.statPoints)}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function PlayerHighlightDrawer({
  player,
  weeklyRows,
  allWeeks = [],
}: PlayerHighlightDrawerProps) {
  const pos = normalizePosition(player.position);
  const metrics = POSITION_HIGHLIGHT_METRICS[pos];

  const [selectedKey, setSelectedKey] = useState<string>(DEFAULT_METRIC_KEY);

  // Sync valid metric key during render (never setState inside useEffect)
  const activeDef =
    metrics.find((m) => m.key === selectedKey) ?? metrics[0];

  const sortedRows = [...weeklyRows]
    .filter((r) => (r.week ?? 0) > 0)
    .sort((a, b) => (a.week ?? 0) - (b.week ?? 0));

  const summary = computeHighlightSummary(sortedRows, activeDef);

  const rowByWeek = new Map<number, PrunedPlayerWeeklyRow>();
  for (const r of sortedRows) {
    if (r.week !== null && r.week > 0) {
      rowByWeek.set(r.week, r);
    }
  }
  const weeks =
    allWeeks.length > 0
      ? allWeeks
      : sortedRows
          .map((r) => r.week)
          .filter((w): w is number => w !== null && w > 0);

  const chartData: WeeklyHighlightPoint[] = weeks.map((w) => {
    const r = rowByWeek.get(w);
    if (!r) {
      return {
        weekNum: w,
        weekLabel: `W${w}`,
        opponent: null,
        slot: null,
        actualFpts: null,
        projFpts: null,
        fptsDiff: null,
        statValue: null,
        secondaryValue: null,
        statPoints: null,
      };
    }

    const actual = numVal(r, "actualFpts");
    const proj = numVal(r, "projFpts");
    const rawStat =
      activeDef.kind === "single" && activeDef.value
        ? r.isActiveGame === false
          ? null
          : activeDef.format === "pct"
            ? Number((numVal(r, activeDef.value) * 100).toFixed(2))
            : numVal(r, activeDef.value)
        : null;
    const rawSecondary =
      activeDef.kind === "single" && activeDef.secondary
        ? r.isActiveGame === false
          ? null
          : activeDef.format === "pct"
            ? Number((numVal(r, activeDef.secondary.key) * 100).toFixed(2))
            : numVal(r, activeDef.secondary.key)
        : null;
    const statPts =
      activeDef.kind === "single" && activeDef.points
        ? r.isActiveGame === false
          ? null
          : numVal(r, activeDef.points)
        : null;

    return {
      weekNum: w,
      weekLabel: `W${w}`,
      opponent: r.opponentAbbrev ?? null,
      slot: r.slotPosition ?? null,
      actualFpts: actual,
      projFpts: proj,
      fptsDiff: Number((actual - proj).toFixed(2)),
      statValue: rawStat,
      secondaryValue: rawSecondary,
      statPoints: statPts,
    };
  });

  const fmtTick = (v: number) => {
    if (activeDef.kind === "single" && activeDef.format === "pct") {
      return `${Math.round(v)}%`;
    }
    return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  };

  return (
    <div
      className="p-5 flex flex-col gap-4 border-t border-[var(--vfsn-border)]"
      style={{ backgroundColor: INSET_BG, color: TEXT }}
    >
      {/* Compact Wrapping Metric Pill Bar */}
      <div
        role="group"
        aria-label={`${player.playerName ?? "Player"} highlight metrics`}
        className="flex flex-wrap items-center gap-1.5"
      >
        {metrics.map((m) => {
          const isActive = m.key === activeDef.key;
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSelectedKey(m.key)}
              className="px-2.5 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap"
              style={
                isActive
                  ? {
                      backgroundColor: ACCENT,
                      borderColor: ACCENT,
                      color: SURFACE,
                    }
                  : {
                      backgroundColor: INSET_DEEP_BG,
                      color: TEXT,
                      opacity: 0.85,
                    }
              }
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* "Who Should I Start?" Paired Summary KPI Card + Weekly Line Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-[270px_1fr] gap-4 items-stretch">
        {/* Left: Summary KPI Stat Card */}
        <div
          className="rounded-xl border border-[var(--vfsn-border)] p-4 flex flex-col justify-between gap-4"
          style={{ backgroundColor: SURFACE, color: TEXT }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-[0.14em] truncate">
              {activeDef.label}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65 shrink-0 tabular-nums">
              {summary.games} G
            </span>
          </div>

          <dl className="w-full grid grid-cols-2 gap-x-4 gap-y-3">
            {summary.cells.map((c) => (
              <div key={c.label} className="flex flex-col gap-0.5 min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65 truncate">
                  {c.label}
                </dt>
                <dd
                  className={`${
                    c.primary ? "text-2xl" : "text-base"
                  } font-black tabular-nums truncate`}
                  style={c.primary ? { color: ACCENT } : undefined}
                >
                  {c.value}
                </dd>
              </div>
            ))}
          </dl>

          {summary.badges.length > 0 && (
            <div className="w-full flex flex-wrap gap-2">
              {summary.badges.map((b) => (
                <span
                  key={b.label}
                  className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-[11px] font-extrabold uppercase tracking-[0.1em] tabular-nums"
                  style={{ backgroundColor: INSET_BG }}
                >
                  {b.display} <span className="opacity-65">{b.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: Weekly Recharts LineChart */}
        <div
          className="rounded-xl border border-[var(--vfsn-border)] p-4 flex flex-col gap-2 min-w-0"
          style={{ backgroundColor: SURFACE, color: TEXT }}
        >
          <div className="w-full h-[210px] min-w-0">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-bold uppercase tracking-[0.14em] opacity-60">
                No weekly stats recorded
              </div>
            ) : (
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 640, height: 210 }}
              >
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 14, bottom: 0, left: -8 }}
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
                    width={46}
                    tickFormatter={(v) => fmtTick(Number(v))}
                  />
                  <Tooltip
                    content={<HighlightTooltip def={activeDef} />}
                    cursor={{ stroke: BORDER }}
                  />
                  {activeDef.kind === "dual-fpts" ? (
                    <>
                      <Legend
                        wrapperStyle={{
                          color: TEXT,
                          fontSize: 11,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="projFpts"
                        name="Projected"
                        stroke={SERIES_SECONDARY}
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{
                          r: 2.5,
                          fill: SERIES_SECONDARY,
                          stroke: SERIES_SECONDARY,
                        }}
                        activeDot={{ r: 4.5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="actualFpts"
                        name="Actual"
                        stroke={SERIES_PRIMARY}
                        strokeWidth={2.5}
                        dot={{
                          r: 3,
                          fill: SERIES_PRIMARY,
                          stroke: SERIES_PRIMARY,
                        }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    </>
                  ) : (
                    <>
                      {activeDef.secondary && (
                        <>
                          <Legend
                            wrapperStyle={{
                              color: TEXT,
                              fontSize: 11,
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.1em",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="secondaryValue"
                            name={activeDef.secondary.label}
                            stroke={SERIES_SECONDARY}
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{
                              r: 2.5,
                              fill: SERIES_SECONDARY,
                              stroke: SERIES_SECONDARY,
                            }}
                            activeDot={{ r: 4.5 }}
                            connectNulls={false}
                            isAnimationActive={false}
                          />
                        </>
                      )}
                      <Line
                        type="monotone"
                        dataKey="statValue"
                        name={activeDef.label}
                        stroke={SERIES_PRIMARY}
                        strokeWidth={2.5}
                        dot={{
                          r: 3,
                          fill: SERIES_PRIMARY,
                          stroke: SERIES_PRIMARY,
                        }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    </>
                  )}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
