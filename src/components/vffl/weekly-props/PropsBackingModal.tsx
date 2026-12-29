"use client";

import { useEffect } from "react";
import {
  GOAT_DONUT_POSITIONS,
  formatScore,
  type BackingModalPayload,
} from "@/types/hof-weekly-props";

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.32)";

export interface PropsBackingModalProps {
  payload: BackingModalPayload | null;
  onClose: () => void;
}

export default function PropsBackingModal({
  payload,
  onClose,
}: PropsBackingModalProps) {
  useEffect(() => {
    if (!payload) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [payload, onClose]);

  if (!payload) return null;

  const isGoat = payload.mode === "goat";
  const isGoatShare = payload.mode === "goat-share";
  const showPlayerCols = !isGoat && !isGoatShare && payload.isPlayerAward;
  const isAllTime = payload.subtitle.includes("All-Time");

  const colCount = isGoatShare
    ? isAllTime
      ? 5
      : 4
    : isGoat
      ? isAllTime
        ? 5
        : 6
      : isAllTime
        ? showPlayerCols
          ? 6
          : 5
        : showPlayerCols
          ? 7
          : 6;

  const positionGroups = (() => {
    if (!isGoatShare) return [];
    const byPos = new Map<string, typeof payload.receipts>();
    for (const receipt of payload.receipts) {
      const pos = receipt.playerPosition ?? "Other";
      const list = byPos.get(pos);
      if (list) {
        list.push(receipt);
      } else {
        byPos.set(pos, [receipt]);
      }
    }
    const orderedKeys = [
      ...GOAT_DONUT_POSITIONS.filter((p) => byPos.has(p)),
      ...[...byPos.keys()].filter(
        (k) => !(GOAT_DONUT_POSITIONS as readonly string[]).includes(k)
      ),
    ];
    return orderedKeys.map((position) => {
      const receipts = [...(byPos.get(position) ?? [])].sort(
        (a, b) => b.seasonYear - a.seasonYear || b.week - a.week
      );
      const sum = receipts.reduce((acc, r) => acc + r.value, 0);
      const avgFormatted =
        receipts.length > 0 ? formatScore(sum / receipts.length) : "—";
      return {
        position,
        avgFormatted,
        receipts,
      };
    });
  })();

  const seasonGroups = (() => {
    if (!isAllTime || isGoatShare) return [];
    const byYear = new Map<number, typeof payload.receipts>();
    for (const receipt of payload.receipts) {
      const list = byYear.get(receipt.seasonYear);
      if (list) {
        list.push(receipt);
      } else {
        byYear.set(receipt.seasonYear, [receipt]);
      }
    }
    return [...byYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([seasonYear, receipts]) => ({
        seasonYear,
        receipts: [...receipts].sort((a, b) => b.week - a.week),
      }));
  })();

  const renderReceiptRow = (
    receipt: (typeof payload.receipts)[number],
    idx: number,
    includeSeasonCol: boolean
  ) => (
    <tr
      key={`${receipt.seasonYear}-${receipt.week}-${receipt.teamName}-${receipt.playerName ?? "team"}-${idx}`}
      className="border-b border-[var(--vfsn-border)] last:border-b-0 transition-colors"
      style={{
        backgroundColor: idx % 2 === 1 ? "rgba(0, 0, 0, 0.14)" : "transparent",
      }}
    >
      {includeSeasonCol && (
        <td className="py-3 px-4 font-black tabular-nums whitespace-nowrap">
          {receipt.seasonYear}
        </td>
      )}
      <td
        className={`py-3 ${includeSeasonCol ? "px-3" : "px-4"} font-bold tabular-nums whitespace-nowrap opacity-85`}
      >
        Wk {receipt.week}
      </td>

      {isGoatShare ? (
        <>
          <td className="py-3 px-3 font-black whitespace-nowrap">
            {receipt.playerName ?? "—"}
          </td>
          <td
            className="py-3 px-3 text-right font-black tabular-nums whitespace-nowrap"
            style={{ color: HIGHLIGHT }}
          >
            {receipt.valueFormatted}
          </td>
          <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap opacity-80">
            {formatScore(receipt.projFpts)}
          </td>
        </>
      ) : isGoat ? (
        <>
          <td className="py-3 px-3 font-black whitespace-nowrap">
            {receipt.playerName ?? "—"}
          </td>
          <td className="py-3 px-3 whitespace-nowrap">
            <span
              className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              {receipt.playerPosition ?? "—"}
            </span>
          </td>
          <td
            className="py-3 px-3 text-right font-black tabular-nums whitespace-nowrap"
            style={{ color: HIGHLIGHT }}
          >
            {receipt.valueFormatted}
          </td>
          <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap opacity-80">
            {formatScore(receipt.projFpts)}
          </td>
        </>
      ) : (
        <>
          <td className="py-3 px-3 font-semibold whitespace-nowrap opacity-85">
            {receipt.leagueName}
          </td>
          <td className="py-3 px-3 font-bold">{receipt.teamName}</td>
          {showPlayerCols && (
            <td className="py-3 px-3 whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="font-bold">{receipt.playerName ?? "—"}</span>
                {receipt.playerPosition && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.08em] border border-[var(--vfsn-border)]"
                    style={{ backgroundColor: INSET_DEEP_BG }}
                  >
                    {receipt.playerPosition}
                  </span>
                )}
              </div>
            </td>
          )}
          <td
            className="py-3 px-3 text-right font-black tabular-nums whitespace-nowrap"
            style={{ color: HIGHLIGHT }}
          >
            {receipt.valueFormatted}
          </td>
          <td className="py-3 px-4">
            <div className="flex flex-row flex-wrap items-center gap-2">
              <span className="font-semibold opacity-85">
                {receipt.supplemental ?? "—"}
              </span>
              {receipt.isPerfectOpt && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.1em] whitespace-nowrap"
                  style={{
                    backgroundColor: HIGHLIGHT,
                    color: SURFACE,
                  }}
                >
                  100% OPT
                </span>
              )}
            </div>
          </td>
        </>
      )}
    </tr>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={payload.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-sm"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.72)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="config-card w-full max-w-[1060px] max-h-[85vh] rounded-[12px] border border-[var(--vfsn-border)] shadow-[0_16px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
        style={{ backgroundColor: SURFACE, color: TEXT }}
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[var(--vfsn-border)] flex flex-row items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-row flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.14em]"
                style={{
                  backgroundColor: HIGHLIGHT,
                  color: SURFACE,
                }}
              >
                {payload.scopeLabel}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.14em] border border-[var(--vfsn-border)]"
                style={{ backgroundColor: INSET_BG, color: TEXT }}
              >
                {payload.receipts.length}{" "}
                {payload.receipts.length === 1 ? "Receipt" : "Receipts"}
              </span>
            </div>

            <h2
              className="text-xl font-black uppercase tracking-tight leading-tight"
              style={{ color: HIGHLIGHT }}
            >
              {payload.title}
            </h2>

            <p className="text-xs font-semibold opacity-80 flex flex-row flex-wrap items-center gap-2">
              <span>{payload.entityLabel}</span>
              <span
                aria-hidden="true"
                className="w-1 h-1 rounded-full opacity-50"
                style={{ backgroundColor: TEXT }}
              />
              <span className="opacity-80">{payload.subtitle}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipts modal"
            className="w-9 h-9 rounded-[9px] border border-[var(--vfsn-border)] flex items-center justify-center transition-opacity hover:opacity-100 opacity-75 cursor-pointer shrink-0"
            style={{ backgroundColor: INSET_BG, color: TEXT }}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Scrollable Receipts Table */}
        <div className="p-6 overflow-y-auto flex-1">
          {payload.receipts.length === 0 ? (
            <div
              className="rounded-[10px] border border-[var(--vfsn-border)] p-8 text-center text-sm font-semibold opacity-75"
              style={{ backgroundColor: INSET_BG }}
            >
              No weekly receipts recorded for this selection.
            </div>
          ) : (
            <div
              className="w-full overflow-x-auto rounded-[10px] border border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_BG }}
            >
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="border-b border-[var(--vfsn-border)] text-[10px] font-black uppercase tracking-[0.14em]"
                    style={{ backgroundColor: INSET_DEEP_BG }}
                  >
                    {(isGoatShare ? isAllTime : !isAllTime) && (
                      <th className="py-3 px-4 whitespace-nowrap">
                        <span className="opacity-70">Season</span>
                      </th>
                    )}
                    <th
                      className={`py-3 ${(isGoatShare ? !isAllTime : isAllTime) ? "px-4" : "px-3"} whitespace-nowrap`}
                    >
                      <span className="opacity-70">Week</span>
                    </th>

                    {isGoatShare ? (
                      <>
                        <th className="py-3 px-3 whitespace-nowrap">
                          <span className="opacity-70">Player</span>
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          <span className="opacity-70">Actual</span>
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="opacity-70">Projected</span>
                        </th>
                      </>
                    ) : isGoat ? (
                      <>
                        <th className="py-3 px-3 whitespace-nowrap">
                          <span className="opacity-70">Player</span>
                        </th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          <span className="opacity-70">Pos</span>
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          <span className="opacity-70">Actual</span>
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="opacity-70">Projected</span>
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="py-3 px-3 whitespace-nowrap">
                          <span className="opacity-70">Division</span>
                        </th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          <span className="opacity-70">Team</span>
                        </th>
                        {showPlayerCols && (
                          <th className="py-3 px-3 whitespace-nowrap">
                            <span className="opacity-70">Player</span>
                          </th>
                        )}
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          <span className="opacity-70">Prop Value</span>
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          <span className="opacity-70">Context</span>
                        </th>
                      </>
                    )}
                  </tr>
                </thead>

                {isGoatShare ? (
                  positionGroups.map((group) => (
                    <tbody key={group.position}>
                      <tr
                        className="border-b border-[var(--vfsn-border)]"
                        style={{ backgroundColor: INSET_DEEP_BG }}
                      >
                        <td colSpan={colCount} className="py-2 px-4">
                          <div className="flex flex-row items-center justify-between gap-3">
                            <span
                              className="text-[11px] font-black uppercase tracking-[0.14em]"
                              style={{ color: HIGHLIGHT }}
                            >
                              {group.position}
                            </span>
                            <div className="flex flex-row items-center gap-2">
                              <span className="text-[10px] font-bold opacity-75 tabular-nums">
                                {group.avgFormatted} avg
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.1em] border border-[var(--vfsn-border)]"
                                style={{ backgroundColor: INSET_BG, color: TEXT }}
                              >
                                {group.receipts.length}{" "}
                                {group.receipts.length === 1 ? "Win" : "Wins"}
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                      {group.receipts.map((receipt, idx) =>
                        renderReceiptRow(receipt, idx, isAllTime)
                      )}
                    </tbody>
                  ))
                ) : isAllTime ? (
                  seasonGroups.map((group) => (
                    <tbody key={group.seasonYear}>
                      <tr
                        className="border-b border-[var(--vfsn-border)]"
                        style={{ backgroundColor: INSET_DEEP_BG }}
                      >
                        <td colSpan={colCount} className="py-2 px-4">
                          <div className="flex flex-row items-center justify-between gap-3">
                            <span
                              className="text-[11px] font-black uppercase tracking-[0.14em]"
                              style={{ color: HIGHLIGHT }}
                            >
                              {group.seasonYear} Season
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.1em] border border-[var(--vfsn-border)]"
                              style={{ backgroundColor: INSET_BG, color: TEXT }}
                            >
                              {group.receipts.length}{" "}
                              {group.receipts.length === 1 ? "Win" : "Wins"}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.receipts.map((receipt, idx) =>
                        renderReceiptRow(receipt, idx, false)
                      )}
                    </tbody>
                  ))
                ) : (
                  <tbody>
                    {payload.receipts.map((receipt, idx) =>
                      renderReceiptRow(receipt, idx, true)
                    )}
                  </tbody>
                )}
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
