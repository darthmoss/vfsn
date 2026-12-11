"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  RECORD_SCOPES,
  SEASON_TYPES,
  getSeasonWeeksLabel,
  type RecordScope,
  type SeasonRecordBackingRow,
  type SeasonTypeParam,
} from "@/app/vffl/records/season/mockData";
import {
  CONFIG_CARD_STYLE,
  FIXED_TABLE_STYLE,
  HIGHLIGHT,
  INSET_BG,
  INSET_DEEP_BG,
  SURFACE,
  TD_CLASS,
  TEXT,
  TH_CLASS,
  fmtLuck,
  fmtPct3,
  fmtPts,
  fmtRecord,
  fmtSignedPts,
  isNum,
  type BackingModalTarget,
  type RecordKey,
} from "@/app/vffl/records/season/recordSpecs";

// -----------------------------------------------------------------------------
// Pure-Percentage <colgroup> Definitions (Every variant sums to exact 100%)
// -----------------------------------------------------------------------------
const COLS_VS_MEDIAN = [7, 27, 11, 11, 11, 9, 13, 11]; // = 100
const COLS_ALL_PLAY = [7, 27, 11, 11, 11, 9, 13, 11]; // = 100
const COLS_HIGH_SCORE = [7, 26, 11, 11, 11, 9, 10, 15]; // = 100
const COLS_CONSISTENT = [7, 27, 11, 11, 11, 9, 10, 14]; // = 100
const COLS_BLOWOUT = [7, 30, 12, 12, 13, 10, 16]; // = 100
const COLS_LUCK = [6, 20, 9, 9, 10, 8, 13, 10, 15]; // = 100
const COLS_SCHEDULE = [7, 24, 10, 11, 10, 8, 14, 16]; // = 100
const COLS_DEFAULT = [7, 29, 11, 11, 11, 9, 10, 12]; // = 100

function getBackingCols(recordKey: RecordKey): number[] {
  switch (recordKey) {
    case "best_vs_median":
      return COLS_VS_MEDIAN;
    case "best_all_play":
    case "most_all_play_wins":
    case "most_all_play_losses":
      return COLS_ALL_PLAY;
    case "most_high_score_weeks":
      return COLS_HIGH_SCORE;
    case "most_consistent":
      return COLS_CONSISTENT;
    case "most_blowout_losses":
      return COLS_BLOWOUT;
    case "luckiest_season":
    case "unluckiest_season":
      return COLS_LUCK;
    case "toughest_schedule":
    case "easiest_schedule":
      return COLS_SCHEDULE;
    default:
      return COLS_DEFAULT;
  }
}

function Colgroup({ cols }: { cols: number[] }) {
  return (
    <colgroup>
      {cols.map((widthPct, idx) => (
        <col key={idx} style={{ width: `${widthPct}%` }} />
      ))}
    </colgroup>
  );
}

function ResultBadge({ result }: { result: string | null }) {
  const isWin = result === "W";
  return (
    <span
      className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md border text-[11px] font-black tracking-wider"
      style={{
        backgroundColor: isWin ? HIGHLIGHT : INSET_BG,
        color: isWin ? SURFACE : TEXT,
        borderColor: isWin ? HIGHLIGHT : "var(--vfsn-border)",
        opacity: result === "T" ? 0.75 : 1,
      }}
    >
      {result ?? "—"}
    </span>
  );
}

const mixHighlight = (pct: number) =>
  `color-mix(in srgb, ${HIGHLIGHT} ${pct}%, transparent)`;

const LUCK_CATEGORY_STYLES: Record<string, CSSProperties> = {
  "Deserved Win": {
    backgroundColor: mixHighlight(22),
    borderColor: HIGHLIGHT,
    color: TEXT,
  },
  "Lucky Win": {
    backgroundColor: "transparent",
    borderColor: HIGHLIGHT,
    borderStyle: "dashed",
    color: HIGHLIGHT,
  },
  "Toss-Up": {
    backgroundColor: INSET_BG,
    borderColor: "var(--vfsn-border)",
    color: TEXT,
    opacity: 0.85,
  },
  "Unlucky Loss": {
    backgroundColor: "transparent",
    borderColor: TEXT,
    borderStyle: "dashed",
    color: TEXT,
    opacity: 0.85,
  },
  "Deserved Loss": {
    backgroundColor: INSET_BG,
    borderColor: "var(--vfsn-border)",
    color: TEXT,
    opacity: 0.6,
  },
};

function LuckCategoryPill({ category }: { category: string | null }) {
  if (!category) return <span className="opacity-50">—</span>;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-[0.11em] whitespace-nowrap"
      style={LUCK_CATEGORY_STYLES[category] ?? LUCK_CATEGORY_STYLES["Toss-Up"]}
    >
      {category}
    </span>
  );
}

function renderRecordSpecificHeaders(recordKey: RecordKey, stickyTh: string) {
  const bgStyle: CSSProperties = { backgroundColor: SURFACE };
  switch (recordKey) {
    case "best_vs_median":
      return (
        <>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Wk Median
          </th>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            vs Med
          </th>
        </>
      );
    case "best_all_play":
    case "most_all_play_wins":
    case "most_all_play_losses":
      return (
        <>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Wk All-Play
          </th>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            AP %
          </th>
        </>
      );
    case "most_high_score_weeks":
      return (
        <>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Wk Rank
          </th>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            High Score
          </th>
        </>
      );
    case "most_consistent":
      return (
        <>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Wk Rank
          </th>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Half
          </th>
        </>
      );
    case "most_blowout_losses":
      return (
        <th className={`${stickyTh} text-center`} style={bgStyle}>
          30+ Blowout
        </th>
      );
    case "luckiest_season":
    case "unluckiest_season":
      return (
        <>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Deserved Win %
          </th>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Game Luck
          </th>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Category
          </th>
        </>
      );
    case "toughest_schedule":
    case "easiest_schedule":
      return (
        <>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Season Avg PPG
          </th>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Opp vs Avg
          </th>
        </>
      );
    default:
      return (
        <>
          <th className={`${stickyTh} text-center`} style={bgStyle}>
            Wk Rank
          </th>
          <th className={`${stickyTh} text-right`} style={bgStyle}>
            Wk Median
          </th>
        </>
      );
  }
}

function renderRecordSpecificCells(
  recordKey: RecordKey,
  row: SeasonRecordBackingRow,
  seasonLeagueAvgPpg: number | null
) {
  switch (recordKey) {
    case "best_vs_median":
      return (
        <>
          <td className={`${TD_CLASS} text-right font-bold tabular-nums opacity-85 whitespace-nowrap`}>
            {fmtPts(row.weeklyMedian)}
          </td>
          <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
            <ResultBadge result={row.vsMedianResult} />
          </td>
        </>
      );

    case "best_all_play":
    case "most_all_play_wins":
    case "most_all_play_losses": {
      const w = row.weeklyAllPlayWins ?? 0;
      const l = row.weeklyAllPlayLosses ?? 0;
      const t = row.weeklyAllPlayTies ?? 0;
      const total = w + l + t;
      const pct = total > 0 ? (w + t * 0.5) / total : null;
      return (
        <>
          <td className={`${TD_CLASS} text-center font-black tabular-nums whitespace-nowrap`}>
            {fmtRecord(row.weeklyAllPlayWins, row.weeklyAllPlayLosses, row.weeklyAllPlayTies)}
          </td>
          <td
            className={`${TD_CLASS} text-right font-black tabular-nums whitespace-nowrap`}
            style={(pct ?? 0) >= 0.5 ? { color: HIGHLIGHT } : { opacity: 0.78 }}
          >
            {fmtPct3(pct)}
          </td>
        </>
      );
    }

    case "most_high_score_weeks":
      return (
        <>
          <td
            className={`${TD_CLASS} text-center font-black tabular-nums whitespace-nowrap`}
            style={row.isHighScoreWeek ? { color: HIGHLIGHT } : { opacity: 0.75 }}
          >
            {isNum(row.weeklyRank) ? `#${row.weeklyRank}` : "—"}
          </td>
          <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
            {row.isHighScoreWeek ? (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
                style={{
                  backgroundColor: HIGHLIGHT,
                  color: SURFACE,
                }}
              >
                #1 High Score
              </span>
            ) : (
              <span className="opacity-45 font-bold">—</span>
            )}
          </td>
        </>
      );

    case "most_consistent":
      return (
        <>
          <td className={`${TD_CLASS} text-center font-black tabular-nums opacity-85 whitespace-nowrap`}>
            {isNum(row.weeklyRank) ? `#${row.weeklyRank}` : "—"}
          </td>
          <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
            {row.isTopHalf === null ? (
              <span className="opacity-45">—</span>
            ) : row.isTopHalf ? (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
                style={{
                  backgroundColor: mixHighlight(20),
                  borderColor: HIGHLIGHT,
                  color: HIGHLIGHT,
                }}
              >
                Top Half
              </span>
            ) : (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] opacity-60 whitespace-nowrap"
                style={{ backgroundColor: INSET_BG }}
              >
                Bottom Half
              </span>
            )}
          </td>
        </>
      );

    case "most_blowout_losses":
      return (
        <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
          {row.isBlowoutLoss30 ? (
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.12em] whitespace-nowrap"
              style={{
                backgroundColor: HIGHLIGHT,
                color: SURFACE,
              }}
            >
              30+ Loss
            </span>
          ) : row.isBlowoutWin30 ? (
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.12em] opacity-80 whitespace-nowrap"
              style={{ backgroundColor: INSET_BG }}
            >
              30+ Win
            </span>
          ) : (
            <span className="opacity-45 font-bold">—</span>
          )}
        </td>
      );

    case "luckiest_season":
    case "unluckiest_season":
      return (
        <>
          <td className={`${TD_CLASS} text-right font-bold tabular-nums opacity-85 whitespace-nowrap`}>
            {fmtPct3(row.deservedWinProb)}
          </td>
          <td
            className={`${TD_CLASS} text-right font-black tabular-nums whitespace-nowrap`}
            style={
              (row.gameLuck ?? 0) > 0
                ? { color: HIGHLIGHT }
                : (row.gameLuck ?? 0) < 0
                  ? { opacity: 0.78 }
                  : undefined
            }
          >
            {fmtLuck(row.gameLuck, 3)}
          </td>
          <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
            <LuckCategoryPill category={row.luckCategory} />
          </td>
        </>
      );

    case "toughest_schedule":
    case "easiest_schedule": {
      const avg = isNum(seasonLeagueAvgPpg) && seasonLeagueAvgPpg > 0
        ? seasonLeagueAvgPpg
        : null;
      const pa = row.pointsAgainst;
      const diff = avg !== null && isNum(pa) ? pa - avg : null;
      const idxVal =
        avg !== null && isNum(pa) ? ((pa / avg) * 100).toFixed(1) : null;

      return (
        <>
          <td className={`${TD_CLASS} text-right font-bold tabular-nums opacity-80 whitespace-nowrap`}>
            {fmtPts(avg)}
          </td>
          <td className={`${TD_CLASS} text-right font-black tabular-nums whitespace-nowrap`}>
            {diff !== null && idxVal !== null ? (
              <span
                style={diff > 0 ? { color: HIGHLIGHT } : { opacity: 0.8 }}
              >
                {fmtSignedPts(diff)}{" "}
                <span className="text-[11px] font-bold opacity-75">
                  ({idxVal})
                </span>
              </span>
            ) : (
              "—"
            )}
          </td>
        </>
      );
    }

    default:
      return (
        <>
          <td className={`${TD_CLASS} text-center font-black tabular-nums opacity-85 whitespace-nowrap`}>
            {isNum(row.weeklyRank) ? `#${row.weeklyRank}` : "—"}
          </td>
          <td className={`${TD_CLASS} text-right font-bold tabular-nums opacity-80 whitespace-nowrap`}>
            {fmtPts(row.weeklyMedian)}
          </td>
        </>
      );
  }
}

interface RecordBackingModalProps {
  target: BackingModalTarget;
  scope: RecordScope;
  seasonType: SeasonTypeParam;
  rows: SeasonRecordBackingRow[];
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  onClose: () => void;
}

export default function RecordBackingModal({
  target,
  scope,
  seasonType,
  rows,
  isLoading,
  hasError,
  onRetry,
  onClose,
}: RecordBackingModalProps) {
  const [highScoreOnly, setHighScoreOnly] = useState(false);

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

  const scopeMeta =
    RECORD_SCOPES.find((s) => s.id === scope) ?? RECORD_SCOPES[0];
  const seasonTypeMeta =
    SEASON_TYPES.find((t) => t.id === seasonType) ?? SEASON_TYPES[0];

  const isHighScoreRecord = target.recordKey === "most_high_score_weeks";
  const highScoreCount = rows.filter((r) => r.isHighScoreWeek).length;
  const visibleRows =
    isHighScoreRecord && highScoreOnly
      ? rows.filter((r) => r.isHighScoreWeek)
      : rows;

  const cols = getBackingCols(target.recordKey);
  const stickyTh = `${TH_CLASS} sticky top-0 z-10 whitespace-nowrap`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-backing-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="config-card max-w-6xl w-full max-h-[88vh] flex flex-col rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_12px_48px_rgba(0,0,0,0.65)] overflow-hidden"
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
                #{target.rank}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-black uppercase tracking-[0.12em]"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                {target.seasonYear} Season
              </span>
              <span
                className="px-2.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[11px] font-bold uppercase tracking-[0.11em] opacity-85"
                style={{ backgroundColor: INSET_DEEP_BG }}
              >
                {scopeMeta.label} • {seasonTypeMeta.label} (
                {getSeasonWeeksLabel(target.seasonYear, seasonType)})
              </span>
            </div>

            <div className="flex flex-col gap-0.5">
              <h2
                id="record-backing-modal-title"
                className="text-2xl font-black uppercase tracking-tight leading-tight"
                style={{ color: HIGHLIGHT }}
              >
                {target.recordTitle}
              </h2>
              <p className="text-sm font-bold">
                <span>{target.managerName}</span>
                <span className="opacity-50 mx-2">•</span>
                <span className="opacity-80">{target.teamName}</span>
              </p>
            </div>
          </div>

          {/* Right: Headline KPI Pill + Close Button */}
          <div className="flex flex-row items-start gap-4 shrink-0">
            <div
              className="px-4 py-2.5 rounded-[10px] border border-[var(--vfsn-border)] flex flex-row items-center gap-4"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-65 whitespace-nowrap">
                {target.valueColumnLabel}
              </span>
              <div className="flex flex-col items-end text-right whitespace-nowrap">
                <span
                  className="text-2xl font-black tabular-nums leading-none"
                  style={{ color: HIGHLIGHT }}
                >
                  {target.formattedValue}
                </span>
                {!isHighScoreRecord && (
                  <span className="text-[11px] font-bold opacity-75 tabular-nums mt-1">
                    {target.formattedSupp}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close backing modal"
              className="w-9 h-9 rounded-lg border border-[var(--vfsn-border)] inline-flex items-center justify-center text-sm font-black transition-opacity opacity-80 hover:opacity-100 cursor-pointer"
              style={{ backgroundColor: INSET_DEEP_BG, color: TEXT }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* High Score Weeks Filter Toolbar (Specifically for `most_high_score_weeks`) */}
        {isHighScoreRecord && !isLoading && !hasError && (
          <div
            className="px-6 py-3 border-b border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-4 shrink-0"
            style={{ backgroundColor: INSET_BG }}
          >
            <span className="text-xs font-bold opacity-80">
              Showing{" "}
              <span className="font-black" style={{ color: HIGHLIGHT }}>
                {visibleRows.length}
              </span>{" "}
              of {rows.length} weeks ({highScoreCount} #1 High Score{" "}
              {highScoreCount === 1 ? "week" : "weeks"})
            </span>

            <div
              role="tablist"
              aria-label="High score week filter"
              className="inline-flex items-center p-1 rounded-[9px] border border-[var(--vfsn-border)] gap-1"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={!highScoreOnly}
                onClick={() => setHighScoreOnly(false)}
                className="px-3 py-1 rounded-[6px] text-[11px] font-black uppercase tracking-[0.12em] cursor-pointer transition-colors"
                style={{
                  backgroundColor: !highScoreOnly ? HIGHLIGHT : "transparent",
                  color: !highScoreOnly ? SURFACE : TEXT,
                }}
              >
                All Weeks ({rows.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={highScoreOnly}
                onClick={() => setHighScoreOnly(true)}
                className="px-3 py-1 rounded-[6px] text-[11px] font-black uppercase tracking-[0.12em] cursor-pointer transition-colors"
                style={{
                  backgroundColor: highScoreOnly ? HIGHLIGHT : "transparent",
                  color: highScoreOnly ? SURFACE : TEXT,
                }}
              >
                #1 High Score Weeks Only ({highScoreCount})
              </button>
            </div>
          </div>
        )}

        {/* Modal Body: Scrollable Weekly Receipts Table */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <span
                className="w-6 h-6 rounded-full border-2 animate-spin"
                style={{
                  borderColor: HIGHLIGHT,
                  borderTopColor: "transparent",
                }}
              />
              <span className="text-xs font-black uppercase tracking-[0.16em] opacity-80">
                Pulling Game Receipts...
              </span>
            </div>
          ) : hasError ? (
            <div className="py-16 flex flex-col items-center justify-center gap-4">
              <p className="text-sm font-bold opacity-80">
                Unable to load weekly backing logs.
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-[0.14em] cursor-pointer"
                style={{ backgroundColor: HIGHLIGHT, color: SURFACE }}
              >
                Retry
              </button>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="py-16 text-center text-sm font-bold opacity-65">
              No weekly games match this filter.
            </div>
          ) : (
            <table style={FIXED_TABLE_STYLE} className="text-xs">
              <Colgroup cols={cols} />
              <thead style={{ backgroundColor: SURFACE }}>
                <tr>
                  <th
                    className={`${stickyTh} text-left pl-6`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    Week
                  </th>
                  <th
                    className={`${stickyTh} text-left`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    Opponent
                  </th>
                  <th
                    className={`${stickyTh} text-right`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    PF
                  </th>
                  <th
                    className={`${stickyTh} text-right`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    PA
                  </th>
                  <th
                    className={`${stickyTh} text-right`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    Margin
                  </th>
                  <th
                    className={`${stickyTh} text-center`}
                    style={{ backgroundColor: SURFACE }}
                  >
                    Result
                  </th>
                  {renderRecordSpecificHeaders(target.recordKey, stickyTh)}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, idx) => {
                  const highlightRow =
                    (isHighScoreRecord && row.isHighScoreWeek) ||
                    (target.recordKey === "most_blowout_losses" &&
                      row.isBlowoutLoss30);

                  return (
                    <tr
                      key={`${row.seasonYear}-${row.week}-${row.opponentManagerId ?? idx}`}
                      className="transition-colors hover:bg-white/[0.04]"
                      style={
                        highlightRow
                          ? { backgroundColor: mixHighlight(9) }
                          : undefined
                      }
                    >
                      <td
                        className={`${TD_CLASS} pl-6 font-black tabular-nums whitespace-nowrap`}
                      >
                        Wk {row.week ?? "—"}
                      </td>
                      <td className={TD_CLASS}>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold truncate">
                            {row.opponentManagerName ?? "Unknown Opponent"}
                          </span>
                          <span className="text-[11px] font-medium opacity-70 truncate">
                            {row.opponentTeamName ?? "—"}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-black tabular-nums whitespace-nowrap`}
                        style={
                          row.result === "W" ? { color: HIGHLIGHT } : undefined
                        }
                      >
                        {fmtPts(row.pointsFor)}
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-bold tabular-nums opacity-85 whitespace-nowrap`}
                      >
                        {fmtPts(row.pointsAgainst)}
                      </td>
                      <td
                        className={`${TD_CLASS} text-right font-black tabular-nums whitespace-nowrap`}
                        style={
                          (row.margin ?? 0) > 0
                            ? { color: HIGHLIGHT }
                            : (row.margin ?? 0) < 0
                              ? { opacity: 0.78 }
                              : undefined
                        }
                      >
                        {fmtSignedPts(row.margin)}
                      </td>
                      <td className={`${TD_CLASS} text-center whitespace-nowrap`}>
                        <ResultBadge result={row.result} />
                      </td>
                      {renderRecordSpecificCells(
                        target.recordKey,
                        row,
                        target.seasonLeagueAvgPpg
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
