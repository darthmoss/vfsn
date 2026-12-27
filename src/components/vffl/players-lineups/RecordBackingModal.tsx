"use client";

import { useEffect } from "react";
import type {
  HofRowEntry,
  RecordBackingColumn,
  RecordBackingPayload,
} from "@/types/hof-players-lineups";
import {
  CONFIG_CARD_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TD_CLASS,
  TEXT,
  TH_CLASS,
  grainLabel,
} from "./styles";

export interface RecordBackingModalProps {
  entry: HofRowEntry;
  cardTitle: string;
  loading: boolean;
  payload: RecordBackingPayload | null;
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
}

function alignClass(align?: RecordBackingColumn["align"]): string {
  if (align === "right") return "text-right tabular-nums";
  if (align === "center") return "text-center tabular-nums";
  return "text-left";
}

function isYearColumn(colKey: string, colLabel: string): boolean {
  const k = colKey.toLowerCase();
  const l = colLabel.toLowerCase();
  return k === "season" || k === "seasonyear" || k === "season_year" || k === "year" || l === "season" || l === "year";
}

function formatCellValue(
  value: string | number | null | undefined,
  colKey: string,
  colLabel: string
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    if (isYearColumn(colKey, colLabel)) {
      return String(value);
    }
    return Number.isInteger(value)
      ? value.toLocaleString("en-US")
      : value.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  }
  return value;
}

export default function RecordBackingModal({
  entry,
  cardTitle,
  loading,
  payload,
  error,
  onRetry,
  onClose,
}: RecordBackingModalProps) {
  // Escape-key close + body scroll lock
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const fallbackSubject =
    entry.entityType === "player"
      ? `${entry.playerName ?? "Player"} · ${entry.teamName} (${entry.managerName})`
      : `${entry.teamName} · ${entry.managerName}`;

  const modalTitle = payload?.title ?? cardTitle;
  const modalSubtitle = payload?.subtitle ?? fallbackSubject;
  const stickyTh = `${TH_CLASS} sticky top-0 z-10 whitespace-nowrap`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hof-backing-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="config-card max-w-5xl w-full max-h-[88vh] flex flex-col rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_12px_48px_rgba(0,0,0,0.65)] overflow-hidden"
        style={CONFIG_CARD_STYLE}
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[var(--vfsn-border)] flex flex-row items-start justify-between gap-6 shrink-0">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-row items-center flex-wrap gap-2">
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-black tabular-nums"
                style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
              >
                #{entry.rank}
              </span>
              {payload && (
                <span
                  className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em]"
                  style={{ backgroundColor: INSET_DEEP_BG }}
                >
                  {grainLabel(payload.grain)}
                </span>
              )}
              {entry.position && (
                <span
                  className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.1em]"
                  style={{ backgroundColor: INSET_DEEP_BG, color: HIGHLIGHT }}
                >
                  {entry.position}
                </span>
              )}
              {entry.nflTeam && (
                <span
                  className="px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[10px] font-bold uppercase tracking-[0.1em] opacity-85"
                  style={{ backgroundColor: INSET_DEEP_BG }}
                >
                  {entry.nflTeam}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <h2
                id="hof-backing-modal-title"
                className="text-2xl font-black uppercase tracking-tight leading-tight truncate"
                style={{ color: HIGHLIGHT }}
              >
                {modalTitle}
              </h2>
              <p className="text-sm font-bold opacity-80 truncate">
                {modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close backing modal"
            className="w-9 h-9 rounded-lg border border-[var(--vfsn-border)] inline-flex items-center justify-center text-sm font-black transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
          >
            ✕
          </button>
        </div>

        {/* Summary KPI Strip */}
        {!loading && !error && payload && payload.summaryStats.length > 0 && (
          <div
            className="px-6 py-4 border-b border-[var(--vfsn-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0"
            style={{ backgroundColor: INSET_BG }}
          >
            {payload.summaryStats.map((stat, idx) => (
              <div
                key={`${stat.label}-${idx}`}
                className="px-3.5 py-2.5 rounded-[9px] border border-[var(--vfsn-border)] flex flex-col gap-1"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-60 truncate">
                  {stat.label}
                </span>
                <span
                  className="text-lg font-black tabular-nums leading-none truncate"
                  style={{ color: HIGHLIGHT }}
                >
                  {stat.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Modal Body: Loading / Error / Scrollable Table */}
        <div className="flex-1 overflow-auto min-h-0">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <span
                className="w-6 h-6 rounded-full border-2 animate-spin"
                style={{
                  borderColor: HIGHLIGHT,
                  borderTopColor: "transparent",
                }}
              />
              <span className="text-xs font-black uppercase tracking-[0.16em] opacity-80">
                Loading Record Receipts...
              </span>
            </div>
          ) : error ? (
            <div className="py-16 px-6 flex flex-col items-center justify-center gap-4 text-center">
              <p className="text-sm font-bold opacity-85">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-[0.14em] cursor-pointer"
                style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
              >
                Retry
              </button>
            </div>
          ) : !payload || payload.rows.length === 0 ? (
            <div className="py-16 text-center text-sm font-bold opacity-65">
              No backing rows available for this record.
            </div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead style={{ backgroundColor: SURFACE }}>
                <tr>
                  {payload.columns.map((col, idx) => (
                    <th
                      key={col.key}
                      className={`${stickyTh} ${alignClass(col.align)} ${
                        idx === 0 ? "pl-6" : ""
                      } ${idx === payload.columns.length - 1 ? "pr-6" : ""}`}
                      style={{ backgroundColor: SURFACE }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payload.rows.map((row, rowIdx) => (
                  <tr
                    key={`backing-row-${rowIdx}`}
                    className="transition-colors hover:bg-white/[0.04]"
                  >
                    {payload.columns.map((col, colIdx) => {
                      const isRight = col.align === "right";
                      return (
                        <td
                          key={`${rowIdx}-${col.key}`}
                          className={`${TD_CLASS} ${alignClass(col.align)} ${
                            colIdx === 0 ? "pl-6 font-bold" : ""
                          } ${colIdx === payload.columns.length - 1 ? "pr-6" : ""} ${
                            isRight ? "font-black whitespace-nowrap" : "font-semibold"
                          }`}
                          style={
                            colIdx === payload.columns.length - 1 && isRight
                              ? { color: HIGHLIGHT }
                              : undefined
                          }
                        >
                          {formatCellValue(row[col.key], col.key, col.label)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Optional Footnote */}
        {!loading && !error && payload?.footnote && (
          <div
            className="px-6 py-3 border-t border-[var(--vfsn-border)] text-[11px] font-semibold opacity-70 shrink-0"
            style={{ backgroundColor: INSET_BG }}
          >
            {payload.footnote}
          </div>
        )}
      </div>
    </div>
  );
}
