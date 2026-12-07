"use client";

import { useMemo, useState } from "react";
import { computeColumnRange, getHeatmapCellStyle, type ColumnMinMax } from "./heatmap";
import {
  ACCENT,
  CARD_CLASS,
  CARD_STYLE,
  FIXED_TABLE_STYLE,
  fmtFpts,
  fmtSignedPvo,
  INSET_BG,
  INSET_DEEP_BG,
  OPTION_HOVER_CSS,
  ROW_HOVER_BG,
  SURFACE,
  TEXT,
} from "./theme";
import {
  DEFENSE_METRIC_COLUMNS,
  getRowNumericValue,
  type DefenseAnalysisRow,
  type DefenseMetricKey,
  type PointsDisplayMode,
} from "./types";

interface DefenseAnalysisWorkspaceProps {
  rows: DefenseAnalysisRow[];
  season: number;
}

const POINTS_MODE_OPTIONS: readonly {
  id: PointsDisplayMode;
  label: string;
}[] = [
  { id: "total", label: "Total" },
  { id: "avg", label: "Avg" },
];

/**
 * Locked 50/50 split Defense Analysis workspace:
 * - Left `.config-card`: Vs Avg (PVO) matrix (ascending sort by clicked column, Rank #1 = toughest)
 * - Right `.config-card`: Points (FPTS) matrix (Total | Avg toggle, strictly locked to left sort order)
 * - Identical card header heights, table header heights, and row heights for crisp horizontal alignment.
 */
export default function DefenseAnalysisWorkspace({
  rows,
  season,
}: DefenseAnalysisWorkspaceProps) {
  const [sortMetric, setSortMetric] = useState<DefenseMetricKey>("total");
  const [pointsMode, setPointsMode] = useState<PointsDisplayMode>("avg");
  const [hoveredNflId, setHoveredNflId] = useState<number | null>(null);

  const activeMetricDef = useMemo(
    () =>
      DEFENSE_METRIC_COLUMNS.find((c) => c.key === sortMetric) ??
      DEFENSE_METRIC_COLUMNS[0],
    [sortMetric]
  );

  // Sort rows ascending by the active PVO column (lowest PVO = Rank #1 / toughest defense).
  const sortedRows = useMemo(() => {
    const field = activeMetricDef.pvoField;
    return [...rows].sort((a, b) => {
      const av = getRowNumericValue(a, field);
      const bv = getRowNumericValue(b, field);

      if (av === null && bv === null) {
        return (a.nflAbbrev ?? "").localeCompare(b.nflAbbrev ?? "");
      }
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av !== bv) return av - bv;

      // Tie-break by overall pvoTotal ascending, then team abbreviation
      const aTotal = a.pvoTotal ?? Number.POSITIVE_INFINITY;
      const bTotal = b.pvoTotal ?? Number.POSITIVE_INFINITY;
      if (aTotal !== bTotal) return aTotal - bTotal;
      return (a.nflAbbrev ?? "").localeCompare(b.nflAbbrev ?? "");
    });
  }, [rows, activeMetricDef]);

  // Independent min-to-max heatmap range per PVO column (Left matrix).
  const pvoRanges = useMemo(() => {
    const map = {} as Record<DefenseMetricKey, ColumnMinMax | null>;
    for (const col of DEFENSE_METRIC_COLUMNS) {
      map[col.key] = computeColumnRange(
        rows.map((r) => getRowNumericValue(r, col.pvoField))
      );
    }
    return map;
  }, [rows]);

  // Independent min-to-max heatmap range per FPTS column (Right matrix),
  // dynamically recomputed when toggling Total | Avg.
  const fptsRanges = useMemo(() => {
    const map = {} as Record<DefenseMetricKey, ColumnMinMax | null>;
    for (const col of DEFENSE_METRIC_COLUMNS) {
      const field =
        pointsMode === "total" ? col.fptsTotalField : col.fptsAvgField;
      map[col.key] = computeColumnRange(
        rows.map((r) => getRowNumericValue(r, field))
      );
    }
    return map;
  }, [rows, pointsMode]);

  if (rows.length === 0) {
    return (
      <div className={CARD_CLASS} style={CARD_STYLE}>
        <p className="text-sm font-bold uppercase tracking-[0.14em] opacity-75 m-0">
          No defense analysis data available for the {season} season.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Defense Analysis Matrices"
      className="w-full grid grid-cols-2 gap-8 items-start"
    >
      <style dangerouslySetInnerHTML={{ __html: OPTION_HOVER_CSS }} />

      {/* =================================================================== */}
      {/* LEFT COLUMN (50%): Vs Avg (PVO) Matrix                              */}
      {/* =================================================================== */}
      <div className={CARD_CLASS} style={CARD_STYLE}>
        {/* Fixed-height Card Header (matches Right card header exactly) */}
        <div className="h-11 mb-4 pb-3 border-b border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: ACCENT }}
            />
            <h2 className="text-sm font-black uppercase tracking-[0.16em] m-0 whitespace-nowrap">
              Vs Avg (PVO)
            </h2>
          </div>

          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] opacity-70 whitespace-nowrap">
            Sorted by{" "}
            <span style={{ color: ACCENT }}>{activeMetricDef.label}</span> ▲
          </span>
        </div>

        {/* Left Matrix Table */}
        <div
          className="rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
          style={{ backgroundColor: INSET_BG }}
        >
          <table
            style={FIXED_TABLE_STYLE}
            className="border-collapse text-xs"
          >
            <colgroup>
              <col style={{ width: "7%" }} />
              <col style={{ width: "23%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
            </colgroup>

            <thead>
              <tr
                className="h-11 border-b border-[var(--vfsn-border)]"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                <th
                  scope="col"
                  className="px-2 text-center text-[10px] font-black uppercase tracking-[0.14em] opacity-70"
                >
                  Rank
                </th>
                <th
                  scope="col"
                  className="px-2.5 text-left text-[10px] font-black uppercase tracking-[0.14em] opacity-70"
                >
                  Defense
                </th>
                {DEFENSE_METRIC_COLUMNS.map((col) => {
                  const isActive = sortMetric === col.key;
                  return (
                    <th
                      key={`pvo-th-${col.key}`}
                      scope="col"
                      aria-sort={isActive ? "ascending" : "none"}
                      className="p-0 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => setSortMetric(col.key)}
                        className="vfsn-da-sort-btn w-full h-11 px-2 inline-flex items-center justify-end gap-1 text-[10px] font-black uppercase tracking-[0.12em] cursor-pointer transition-colors"
                        style={{
                          color: isActive ? ACCENT : TEXT,
                          opacity: isActive ? 1 : 0.72,
                        }}
                      >
                        <span>{col.label}</span>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="text-[8px] leading-none"
                          >
                            ▲
                          </span>
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {sortedRows.map((row, idx) => {
                const rowKey = row.nflId ?? idx;
                const isHovered = hoveredNflId === rowKey;
                return (
                  <tr
                    key={`pvo-row-${rowKey}`}
                    onMouseEnter={() => setHoveredNflId(rowKey)}
                    onMouseLeave={() => setHoveredNflId(null)}
                    className="h-10 border-b border-[var(--vfsn-border)] last:border-b-0 transition-colors duration-100"
                    style={{
                      backgroundColor: isHovered ? ROW_HOVER_BG : "transparent",
                    }}
                  >
                    <td className="px-2 text-center text-xs font-black tabular-nums opacity-75">
                      #{idx + 1}
                    </td>
                    <td className="px-2.5 text-left whitespace-nowrap overflow-hidden text-ellipsis">
                      <span
                        className="font-black tracking-wide mr-1.5"
                        style={{ color: isHovered ? ACCENT : TEXT }}
                      >
                        {row.nflAbbrev ?? "—"}
                      </span>
                      <span className="text-[11px] font-semibold opacity-65">
                        {row.nflName ?? ""}
                      </span>
                    </td>
                    {DEFENSE_METRIC_COLUMNS.map((col) => {
                      const val = getRowNumericValue(row, col.pvoField);
                      const cellStyle = getHeatmapCellStyle(val, pvoRanges[col.key]);
                      const isSortedCol = sortMetric === col.key;
                      return (
                        <td
                          key={`pvo-${rowKey}-${col.key}`}
                          className="px-2 text-right tabular-nums text-xs border-l border-[var(--vfsn-border)]"
                          style={{
                            ...cellStyle,
                            color: TEXT,
                            fontWeight: isSortedCol ? 800 : 600,
                          }}
                        >
                          {fmtSignedPvo(val)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================== */}
      {/* RIGHT COLUMN (50%): Points (FPTS) Matrix                            */}
      {/* =================================================================== */}
      <div className={CARD_CLASS} style={CARD_STYLE}>
        {/* Fixed-height Card Header (matches Left card header exactly) */}
        <div className="h-11 mb-4 pb-3 border-b border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: ACCENT }}
            />
            <h2 className="text-sm font-black uppercase tracking-[0.16em] m-0 whitespace-nowrap">
              Points (FPTS)
            </h2>
          </div>

          {/* Total | Avg Segmented Toggle */}
          <div
            role="tablist"
            aria-label="Points Display Mode"
            className="inline-flex items-center p-1 rounded-[9px] border border-[var(--vfsn-border)] gap-1 shrink-0"
            style={{ backgroundColor: INSET_BG }}
          >
            {POINTS_MODE_OPTIONS.map((opt) => {
              const isActive = pointsMode === opt.id;
              return (
                <button
                  key={`pts-mode-${opt.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPointsMode(opt.id)}
                  className="px-3.5 py-1 rounded-[6px] text-[10px] font-black uppercase tracking-[0.14em] transition-all duration-150 cursor-pointer"
                  style={{
                    backgroundColor: isActive ? ACCENT : "transparent",
                    color: isActive ? SURFACE : TEXT,
                    opacity: isActive ? 1 : 0.75,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Matrix Table (Row order strictly locked to Left sort) */}
        <div
          className="rounded-[10px] border border-[var(--vfsn-border)] overflow-hidden"
          style={{ backgroundColor: INSET_BG }}
        >
          <table
            style={FIXED_TABLE_STYLE}
            className="border-collapse text-xs"
          >
            <colgroup>
              <col style={{ width: "23%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
            </colgroup>

            <thead>
              <tr
                className="h-11 border-b border-[var(--vfsn-border)]"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                <th
                  scope="col"
                  className="px-2.5 text-left text-[10px] font-black uppercase tracking-[0.14em] opacity-70"
                >
                  Defense
                </th>
                {DEFENSE_METRIC_COLUMNS.map((col) => {
                  const isSyncedSortCol = sortMetric === col.key;
                  return (
                    <th
                      key={`fpts-th-${col.key}`}
                      scope="col"
                      className="px-2 text-right text-[10px] font-black uppercase tracking-[0.12em]"
                      style={{
                        color: isSyncedSortCol ? ACCENT : TEXT,
                        opacity: isSyncedSortCol ? 1 : 0.72,
                      }}
                    >
                      {col.label}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {sortedRows.map((row, idx) => {
                const rowKey = row.nflId ?? idx;
                const isHovered = hoveredNflId === rowKey;
                return (
                  <tr
                    key={`fpts-row-${rowKey}`}
                    onMouseEnter={() => setHoveredNflId(rowKey)}
                    onMouseLeave={() => setHoveredNflId(null)}
                    className="h-10 border-b border-[var(--vfsn-border)] last:border-b-0 transition-colors duration-100"
                    style={{
                      backgroundColor: isHovered ? ROW_HOVER_BG : "transparent",
                    }}
                  >
                    <td className="px-2.5 text-left whitespace-nowrap overflow-hidden text-ellipsis">
                      <span
                        className="font-black tracking-wide mr-1.5"
                        style={{ color: isHovered ? ACCENT : TEXT }}
                      >
                        {row.nflAbbrev ?? "—"}
                      </span>
                      <span className="text-[11px] font-semibold opacity-65">
                        {row.nflName ?? ""}
                      </span>
                    </td>
                    {DEFENSE_METRIC_COLUMNS.map((col) => {
                      const field =
                        pointsMode === "total"
                          ? col.fptsTotalField
                          : col.fptsAvgField;
                      const val = getRowNumericValue(row, field);
                      const cellStyle = getHeatmapCellStyle(val, fptsRanges[col.key]);
                      const isSyncedSortCol = sortMetric === col.key;
                      return (
                        <td
                          key={`fpts-${rowKey}-${col.key}`}
                          className="px-2 text-right tabular-nums text-xs border-l border-[var(--vfsn-border)]"
                          style={{
                            ...cellStyle,
                            color: TEXT,
                            fontWeight: isSyncedSortCol ? 800 : 600,
                          }}
                        >
                          {fmtFpts(val)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
