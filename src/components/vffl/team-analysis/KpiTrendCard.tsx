"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  buildRankTicks,
  fmtFpts,
} from "./theme";

export type KpiValueKind = "rank" | "pct" | "score";

export interface KpiSeriesPoint {
  week: string;
  primary: number | null;
  median?: number | null;
}

export interface KpiChartModeConfig {
  key: string;
  label: string;
  valueKind: KpiValueKind;
  primaryLabel: string;
  medianLabel?: string;
  maxRank?: number;
  points: KpiSeriesPoint[];
}

export interface KpiSupportingStat {
  label: string;
  value: string;
}

interface KpiTrendCardProps {
  title: string;
  currentValue: string;
  supportingStats: KpiSupportingStat[];
  compactSupportingGrid?: boolean;
  modes: KpiChartModeConfig[];
}

function formatAxisTick(v: number, kind: KpiValueKind): string {
  if (kind === "rank") return `#${Math.round(v)}`;
  if (kind === "pct") return `${Math.round(v)}%`;
  return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function formatTooltipValue(v: number, kind: KpiValueKind): string {
  if (kind === "rank") return `#${Math.round(v)}`;
  if (kind === "pct") {
    return `${v.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}%`;
  }
  return fmtFpts(v);
}

export default function KpiTrendCard({
  title,
  currentValue,
  supportingStats,
  compactSupportingGrid = false,
  modes,
}: KpiTrendCardProps) {
  const [activeModeKey, setActiveModeKey] = useState<string>(
    modes[0]?.key ?? "default"
  );

  const activeMode =
    modes.find((m) => m.key === activeModeKey) ?? modes[0];

  const isRank = activeMode.valueKind === "rank";
  const maxRank = activeMode.maxRank ?? 10;
  const rankTicks = isRank ? buildRankTicks(maxRank) : undefined;
  const hasMedian = activeMode.points.some(
    (p) => p.median !== null && p.median !== undefined
  );

  return (
    <article
      aria-label={title}
      className={`${CARD_CLASS} h-full flex flex-col justify-between gap-4`}
      style={CARD_STYLE}
    >
      <div className="flex flex-col gap-3">
        {/* Top Row: KPI Name + Optional Median Info Tooltip (left) + Current Value (right) */}
        <div className="flex items-baseline justify-between gap-4">
          <div className="inline-flex items-center gap-2 min-w-0">
            <h2 className="text-base font-black uppercase tracking-[0.12em] m-0">
              {title}
            </h2>
            {hasMedian && (
              <div
                tabIndex={0}
                aria-label={`Dashed line represents ${activeMode.medianLabel ?? "VFFL Median"}`}
                className="group relative inline-flex items-center cursor-help focus:outline-none"
              >
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border border-[var(--vfsn-border)] inline-flex items-center justify-center text-[10px] font-black leading-none opacity-65 group-hover:opacity-100 group-focus:opacity-100 transition-opacity"
                  style={{
                    backgroundColor: INSET_BG,
                    color: ACCENT,
                  }}
                >
                  i
                </span>
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-150 z-40 absolute top-full left-0 mt-2 w-max max-w-[220px] px-3 py-2 rounded-xl border border-[var(--vfsn-border)] shadow-[0_8px_28px_rgba(0,0,0,0.65)] flex items-center gap-2 text-[11px] font-bold tracking-normal normal-case"
                  style={{
                    backgroundColor: SURFACE,
                    color: TEXT,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="w-3.5 h-0 border-t-2 border-dashed shrink-0"
                    style={{ borderColor: MEDIAN_STROKE }}
                  />
                  <span>vs {activeMode.medianLabel ?? "VFFL Median"}</span>
                </div>
              </div>
            )}
          </div>
          <span
            className="text-2xl font-black tabular-nums leading-none tracking-tight"
            style={{ color: ACCENT }}
          >
            {currentValue}
          </span>
        </div>

        {/* Sub-Header Row: Supporting Stats (left) + Optional Chart Mode Toggle (right) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[var(--vfsn-border)]">
          {compactSupportingGrid ? (
            <dl className="w-full flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-2.5 gap-y-1">
              {supportingStats.map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-baseline gap-1 whitespace-nowrap"
                >
                  <dt className="text-[9px] font-bold uppercase tracking-[0.08em] opacity-65">
                    {stat.label}
                  </dt>
                  <dd className="text-[11px] font-black tabular-nums">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <dl className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {supportingStats.map((stat) => (
                <div key={stat.label} className="flex items-baseline gap-1.5">
                  <dt className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65">
                    {stat.label}
                  </dt>
                  <dd className="text-xs font-black tabular-nums">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {modes.length > 1 && (
            <div
              role="group"
              aria-label={`${title} chart mode`}
              className="inline-flex items-center rounded-lg border border-[var(--vfsn-border)] p-0.5 shrink-0"
              style={{ backgroundColor: INSET_BG }}
            >
              {modes.map((m) => {
                const isActive = m.key === activeMode.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveModeKey(m.key)}
                    className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
                    style={
                      isActive
                        ? { backgroundColor: ACCENT, color: SURFACE }
                        : { color: TEXT, opacity: 0.78 }
                    }
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Weekly LineChart */}
      <div className="w-full h-[175px] min-w-0">
        {activeMode.points.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-bold uppercase tracking-[0.14em] opacity-60">
            No completed weeks yet
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 460, height: 175 }}
          >
            <LineChart
              data={activeMode.points}
              margin={{ top: 8, right: 10, bottom: 0, left: -12 }}
            >
              <CartesianGrid
                stroke={BORDER}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="week"
                tick={CHART_TICK}
                stroke={BORDER}
                tickLine={false}
                minTickGap={10}
              />
              <YAxis
                reversed={isRank}
                domain={
                  isRank
                    ? [1, maxRank]
                    : activeMode.valueKind === "score"
                      ? ["auto", "auto"]
                      : ["auto", "auto"]
                }
                ticks={rankTicks}
                allowDecimals={!isRank}
                tick={CHART_TICK}
                stroke={BORDER}
                tickLine={false}
                width={44}
                tickFormatter={(v) =>
                  formatAxisTick(Number(v), activeMode.valueKind)
                }
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                labelStyle={{ color: TEXT, fontWeight: 900, marginBottom: 2 }}
                itemStyle={{ color: TEXT }}
                cursor={{ stroke: BORDER }}
                formatter={(value, name) => [
                  typeof value === "number"
                    ? formatTooltipValue(value, activeMode.valueKind)
                    : "—",
                  String(name ?? ""),
                ]}
              />
              {hasMedian && (
                <Line
                  type="monotone"
                  dataKey="median"
                  name={activeMode.medianLabel ?? "Median"}
                  stroke={MEDIAN_STROKE}
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              <Line
                type="monotone"
                dataKey="primary"
                name={activeMode.primaryLabel}
                stroke={SERIES_PRIMARY}
                strokeWidth={2.5}
                dot={{ r: 2.75, fill: SERIES_PRIMARY, stroke: SERIES_PRIMARY }}
                activeDot={{ r: 4.5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </article>
  );
}
