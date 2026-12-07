"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AnalysisPosition,
  PlayerWeeklyStatRow,
  StatKey,
  StatMetricMode,
  WeekPlayStatus,
} from "@/lib/vffl/player-analysis-types";
import {
  IMR_SIGMA_OPTIONS,
  computeImr,
  type ImrSigmaMultiplier,
  type ImrStats,
} from "./imr";
import { weekStatusLabel, weekStatusPillStyle } from "./week-status";
import {
  POSITION_COLUMNS,
  formatStat,
  pillLabel,
  type StatColumn,
  type StatFormat,
} from "./position-columns";
import {
  ACCENT,
  BORDER,
  BOUND_STROKE,
  CARD_CLASS,
  CARD_STYLE,
  CHART_TICK,
  CHART_TOOLTIP_STYLE,
  CONTROL_BAND,
  INSET_BG,
  SEASON_SHADE,
  SURFACE,
  TEXT,
} from "./theme";

interface WeeklyImrChartCardProps {
  pos: AnalysisPosition;
  weekly: PlayerWeeklyStatRow[];
  statMode?: StatMetricMode;
}

interface ImrDatum {
  x: number;
  season: number;
  week: number;
  opponent: string | null;
  value: number | null;
  /** `Injured (OUT)` / `Bye Week` / `Did Not Play` for missed weeks, else null. */
  statusLabel: string | null;
  status: WeekPlayStatus;
  mean: number | null;
  ucl: number | null;
  lcl: number | null;
  outOfControl: boolean;
}

interface SeasonSegment {
  season: number;
  start: number; // first x index
  end: number; // last x index
  stats: ImrStats | null;
}

function readWeeklyMetric(
  w: PlayerWeeklyStatRow,
  col: StatColumn,
  statMode: StatMetricMode
): number | null {
  if (statMode === "points") {
    if (w.status !== "played") return null;
    const raw = col.key === "actualFpts" ? w.actualFpts : w.points[col.key] ?? null;
    return raw !== null && Number.isFinite(raw) ? raw : null;
  }
  const raw = w[col.key];
  return raw !== null && Number.isFinite(raw) ? raw : null;
}

function buildSeries(
  weekly: PlayerWeeklyStatRow[],
  col: StatColumn,
  statMode: StatMetricMode,
  sigmaMultiplier: ImrSigmaMultiplier
) {
  const sorted = [...weekly].sort((a, b) => a.season - b.season || a.week - b.week);
  const segments: SeasonSegment[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const last = segments[segments.length - 1];
    if (last && last.season === sorted[i].season) last.end = i;
    else segments.push({ season: sorted[i].season, start: i, end: i, stats: null });
  }
  const nonNegative = statMode === "points" ? false : col.nonNegative;
  for (const seg of segments) {
    seg.stats = computeImr(
      sorted.slice(seg.start, seg.end + 1).map((w) => readWeeklyMetric(w, col, statMode)),
      nonNegative,
      sigmaMultiplier
    );
  }
  const segBySeason = new Map(segments.map((s) => [s.season, s]));
  const data: ImrDatum[] = sorted.map((w, x) => {
    const st = segBySeason.get(w.season)?.stats ?? null;
    const value = readWeeklyMetric(w, col, statMode);
    return {
      x,
      season: w.season,
      week: w.week,
      opponent: w.opponent,
      value,
      statusLabel: weekStatusLabel(w),
      status: w.status,
      mean: st?.mean ?? null,
      ucl: st?.ucl ?? null,
      lcl: st?.lcl ?? null,
      outOfControl:
        value !== null && st !== null && st.sigma > 0 && (value > st.ucl || value < st.lcl),
    };
  });
  return { data, segments };
}

function ImrTooltip({
  active,
  payload,
  col,
  format,
  statMode,
  sigmaMultiplier,
}: {
  active?: boolean;
  payload?: readonly { payload?: ImrDatum }[];
  col: StatColumn;
  format: StatFormat;
  statMode: StatMetricMode;
  sigmaMultiplier: ImrSigmaMultiplier;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const metricLabel =
    statMode === "points" && col.key !== "actualFpts" ? `${col.label} Pts` : col.label;
  return (
    <div style={CHART_TOOLTIP_STYLE} className="p-3 min-w-[210px] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4 pb-1.5 border-b border-[var(--vfsn-border)]">
        <span className="text-xs font-black uppercase tracking-[0.14em] tabular-nums">
          {d.season} · Week {d.week}
        </span>
        {d.opponent && (
          <span className="text-[10px] font-bold uppercase opacity-70">vs {d.opponent}</span>
        )}
      </div>
      {d.statusLabel ? (
        <div className="flex items-center justify-center">
          <span
            className="inline-flex items-center px-3 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-[0.14em]"
            style={weekStatusPillStyle(d.status)}
          >
            {d.statusLabel}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-bold uppercase opacity-75">{metricLabel}</span>
          <span className="text-sm font-black tabular-nums" style={{ color: ACCENT }}>
            {formatStat(d.value, format)}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold uppercase opacity-75">Season Mean</span>
        <span className="text-xs font-black tabular-nums">{formatStat(d.mean, format)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold opacity-75">+{sigmaMultiplier}σ</span>
        <span className="text-xs font-bold tabular-nums">{formatStat(d.ucl, format)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold opacity-75">−{sigmaMultiplier}σ</span>
        <span className="text-xs font-bold tabular-nums">{formatStat(d.lcl, format)}</span>
      </div>
    </div>
  );
}

/** Small hollow marker at the axis floor flagging a missed week. */
function MissedWeekDot(props: { cx?: number; cy?: number; payload?: ImrDatum }) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload?.statusLabel) return <g />;
  const isInjured = payload.status === "injured";
  return (
    <rect
      x={cx - 3}
      y={cy - 9}
      width={6}
      height={6}
      rx={1}
      transform={`rotate(45 ${cx} ${cy - 6})`}
      fill={isInjured ? ACCENT : "none"}
      fillOpacity={isInjured ? 0.55 : 1}
      stroke={isInjured ? ACCENT : BOUND_STROKE}
      strokeWidth={1.25}
    />
  );
}

function ImrDot(props: { cx?: number; cy?: number; payload?: ImrDatum }) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload || payload.value === null) {
    return <g />;
  }
  if (payload.outOfControl) {
    return (
      <circle cx={cx} cy={cy} r={4.5} fill={ACCENT} stroke={TEXT} strokeWidth={1.5} />
    );
  }
  return <circle cx={cx} cy={cy} r={2.5} fill={ACCENT} stroke="none" />;
}

/** Rounds the Y extent out to a 1/2/2.5/5×10ⁿ step so tick labels land on clean numbers. */
function buildNiceAxis(lo: number, hi: number, isFraction: boolean) {
  const range = Math.max(hi - lo, isFraction ? 0.01 : 1);
  const rough = range / 5;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= rough) ?? 10) * mag;
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil((hi + step * 0.15) / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { domain: [start, end] as [number, number], ticks };
}

/** Thin week ticks by density so `W10`-style labels never collide (~24px each). */
function buildTicks(data: ImrDatum[]): number[] {
  const n = data.length;
  const keep =
    n <= 20
      ? () => true
      : n <= 36
        ? (w: number) => w % 2 === 1
        : n <= 72
          ? (w: number) => w % 4 === 1
          : (w: number) => w === 1 || w % 8 === 0;
  // Drop a season's last tick when the next season's W1 sits right beside it (avoids `W17W1`).
  const seasonEnds = new Set<number>();
  for (let i = 0; i < n - 1; i++) {
    if (data[i].season !== data[i + 1].season) seasonEnds.add(data[i].x);
  }
  return data
    .filter((d) => keep(d.week) && !seasonEnds.has(d.x))
    .map((d) => d.x);
}

export default function WeeklyImrChartCard({
  pos,
  weekly,
  statMode = "value",
}: WeeklyImrChartCardProps) {
  const cols = POSITION_COLUMNS[pos];
  const [activeKey, setActiveKey] = useState<StatKey>("actualFpts");
  const [sigmaMultiplier, setSigmaMultiplier] = useState<ImrSigmaMultiplier>(1);
  const rawCol = cols.find((c) => c.key === activeKey) ?? cols[0];
  const col = statMode === "points" && !rawCol.hasPoints ? cols[0] : rawCol;
  const effectiveFormat: StatFormat = statMode === "points" ? "fpts" : col.format;

  const { data, segments } = buildSeries(weekly, col, statMode, sigmaMultiplier);
  const hasValues = data.some((d) => d.value !== null);

  // Y-domain covers observed values and every season's control limits.
  const extents: number[] = [];
  for (const d of data) if (d.value !== null) extents.push(d.value);
  for (const s of segments) if (s.stats) extents.push(s.stats.ucl, s.stats.lcl);
  const minV = extents.length ? Math.min(...extents) : 0;
  const maxV = extents.length ? Math.max(...extents) : 1;
  const { domain: yDomain, ticks: yTicks } = buildNiceAxis(
    Math.min(0, minV),
    maxV,
    effectiveFormat === "pct"
  );

  const chartData = data.map((d) => ({
    ...d,
    missMarker: d.statusLabel ? yDomain[0] : null,
  }));
  const byX = new Map(data.map((d) => [d.x, d]));
  const xTicks = buildTicks(data);
  const minChartWidth = data.length > 110 ? data.length * 11 : undefined;
  const legendMetricLabel =
    statMode === "points" && col.key !== "actualFpts" ? `${col.label} Pts` : col.label;

  return (
    <section className={`${CARD_CLASS} w-full flex flex-col gap-5`} style={CARD_STYLE}>
      <div className="flex flex-row flex-wrap items-start justify-between gap-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-black uppercase tracking-tight m-0">Weekly Stats</h3>
          <p className="text-xs font-semibold opacity-70 m-0">
            Season mean with ±{sigmaMultiplier}σ control limits
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 shrink-0 pt-0.5">
          <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.14em]">
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-[2px]" style={{ backgroundColor: ACCENT }} />
              {legendMetricLabel}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 h-[2px]" style={{ backgroundColor: TEXT }} />
              Mean
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="w-5 h-2.5 rounded-sm border-y border-dashed"
                style={{ backgroundColor: CONTROL_BAND, borderColor: BOUND_STROKE }}
              />
              <span className="normal-case">±{sigmaMultiplier}σ</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rotate-45 rounded-[1px] border"
                style={{ borderColor: BOUND_STROKE }}
              />
              Missed
            </span>
          </div>

          <div
            role="group"
            aria-label="Standard deviation control bounds"
            className="inline-flex items-center p-0.5 rounded-lg border border-[var(--vfsn-border)]"
            style={{ backgroundColor: INSET_BG }}
          >
            {IMR_SIGMA_OPTIONS.map((opt) => {
              const active = sigmaMultiplier === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSigmaMultiplier(opt)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-black tracking-[0.06em] transition-colors cursor-pointer"
                  style={
                    active
                      ? { backgroundColor: ACCENT, color: SURFACE }
                      : { backgroundColor: "transparent", color: TEXT, opacity: 0.72 }
                  }
                >
                  {opt}σ
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Select stat" className="flex flex-wrap gap-1.5">
        {cols.map((c) => {
          const isActive = c.key === col.key;
          const isDisabled = statMode === "points" && !c.hasPoints;
          return (
            <button
              key={`pill-${c.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={isDisabled}
              title={isDisabled ? "No fantasy points scored for this stat" : c.title}
              onClick={() => setActiveKey(c.key)}
              className={`vfsn-pa-option px-3 py-1.5 rounded-full border border-[var(--vfsn-border)] text-[11px] font-black uppercase tracking-[0.1em] transition-colors ${
                isDisabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
              }`}
              style={
                isActive
                  ? { backgroundColor: ACCENT, color: SURFACE, borderColor: ACCENT }
                  : { backgroundColor: INSET_BG, color: TEXT }
              }
            >
              {pillLabel(c, cols)}
            </button>
          );
        })}
      </div>

      {!hasValues ? (
        <div
          className="rounded-[10px] px-4 py-16 text-center text-sm font-semibold opacity-75"
          style={{ backgroundColor: INSET_BG }}
        >
          No weekly {col.title.toLowerCase()} data recorded.
        </div>
      ) : (
        <div className="vfsn-pa-scroll w-full overflow-x-auto pb-1">
          <div style={{ width: "100%", minWidth: minChartWidth, height: 400 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 30, right: 16, bottom: 8, left: 4 }}>
                <CartesianGrid stroke={BORDER} strokeDasharray="3 4" vertical={false} />

                {/* Alternating season shading + season header labels */}
                {segments.map((seg, i) => (
                  <ReferenceArea
                    key={`shade-${seg.season}`}
                    x1={seg.start - 0.5}
                    x2={seg.end + 0.5}
                    fill={i % 2 === 1 ? SEASON_SHADE : "transparent"}
                    fillOpacity={1}
                    stroke="none"
                    label={{
                      value: String(seg.season),
                      position: "top",
                      fill: TEXT,
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  />
                ))}

                {/* Per-season ±2σ control band */}
                {segments.map((seg) =>
                  seg.stats && seg.stats.sigma > 0 ? (
                    <ReferenceArea
                      key={`band-${seg.season}`}
                      x1={seg.start - 0.5}
                      x2={seg.end + 0.5}
                      y1={seg.stats.lcl}
                      y2={seg.stats.ucl}
                      fill={CONTROL_BAND}
                      fillOpacity={1}
                      stroke="none"
                    />
                  ) : null
                )}

                {/* Season dividers */}
                {segments.slice(1).map((seg) => (
                  <ReferenceLine
                    key={`divider-${seg.season}`}
                    x={seg.start - 0.5}
                    stroke={BOUND_STROKE}
                    strokeWidth={1.5}
                  />
                ))}

                {/* Stepped per-season Mean / UCL / LCL */}
                {segments.flatMap((seg) => {
                  if (!seg.stats) return [];
                  const x1 = seg.start - 0.5;
                  const x2 = seg.end + 0.5;
                  const lines = [
                    <ReferenceLine
                      key={`mean-${seg.season}`}
                      segment={[{ x: x1, y: seg.stats.mean }, { x: x2, y: seg.stats.mean }]}
                      stroke={TEXT}
                      strokeWidth={1.75}
                    />,
                  ];
                  if (seg.stats.sigma > 0) {
                    lines.push(
                      <ReferenceLine
                        key={`ucl-${seg.season}`}
                        segment={[{ x: x1, y: seg.stats.ucl }, { x: x2, y: seg.stats.ucl }]}
                        stroke={BOUND_STROKE}
                        strokeDasharray="5 4"
                        strokeWidth={1}
                      />,
                      <ReferenceLine
                        key={`lcl-${seg.season}`}
                        segment={[{ x: x1, y: seg.stats.lcl }, { x: x2, y: seg.stats.lcl }]}
                        stroke={BOUND_STROKE}
                        strokeDasharray="5 4"
                        strokeWidth={1}
                      />
                    );
                  }
                  return lines;
                })}

                <XAxis
                  type="number"
                  dataKey="x"
                  domain={[-0.5, Math.max(0, data.length - 1) + 0.5]}
                  ticks={xTicks}
                  interval={0}
                  tickFormatter={(x: number) => {
                    const d = byX.get(x);
                    return d ? `W${d.week}` : "";
                  }}
                  tick={CHART_TICK}
                  tickLine={false}
                  axisLine={{ stroke: BORDER }}
                  allowDecimals={false}
                />
                <YAxis
                  domain={yDomain}
                  ticks={yTicks}
                  interval={0}
                  tick={CHART_TICK}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    effectiveFormat === "pct"
                      ? `${Math.round(v * 100)}%`
                      : v.toLocaleString("en-US", { maximumFractionDigits: 1 })
                  }
                />
                <Tooltip
                  filterNull={false}
                  cursor={{ stroke: BOUND_STROKE, strokeWidth: 1 }}
                  content={
                    <ImrTooltip
                      col={col}
                      format={effectiveFormat}
                      statMode={statMode}
                      sigmaMultiplier={sigmaMultiplier}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={ACCENT}
                  strokeWidth={2.25}
                  connectNulls
                  dot={<ImrDot />}
                  activeDot={{ r: 5.5, fill: ACCENT, stroke: TEXT, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {/* Missed-week markers (injured / bye / DNP) pinned to the axis floor */}
                <Line
                  type="linear"
                  dataKey="missMarker"
                  stroke="none"
                  connectNulls={false}
                  dot={<MissedWeekDot />}
                  activeDot={false}
                  legendType="none"
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
