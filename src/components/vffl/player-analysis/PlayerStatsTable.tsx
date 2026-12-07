"use client";

import { Fragment, useState } from "react";
import { ChevronIcon } from "@/components/vffl/manager-profiles/ui";
import type {
  AnalysisPosition,
  PlayerStatLine,
  PlayerStatsBundle,
  PlayerWeeklyStatRow,
  StatMetricMode,
  StatPointsMap,
} from "@/lib/vffl/player-analysis-types";
import {
  POSITION_COLUMNS,
  buildColWidths,
  columnGroups,
  formatStat,
  hasGroupHeader,
  type StatColumn,
} from "./position-columns";
import {
  ACCENT,
  CARD_CLASS,
  CARD_STYLE,
  FIXED_TABLE_STYLE,
  INSET_BG,
  INSET_DEEP_BG,
  MISSED_WEEK_BG,
  TEXT,
} from "./theme";
import { weekStatusLabel, weekStatusPillStyle } from "./week-status";

interface PlayerStatsTableProps {
  pos: AnalysisPosition;
  bundle: PlayerStatsBundle;
  statMode?: StatMetricMode;
}

function StatCells({
  line,
  points,
  cols,
  emphasize,
  statMode,
}: {
  line: PlayerStatLine;
  points: StatPointsMap;
  cols: StatColumn[];
  emphasize: boolean;
  statMode: StatMetricMode;
}) {
  return (
    <>
      {cols.map((c) => {
        const display =
          statMode === "points"
            ? c.key === "actualFpts"
              ? formatStat(line.actualFpts, "fpts")
              : c.hasPoints
                ? formatStat(points[c.key], "fpts")
                : "—"
            : formatStat(line[c.key], c.format);

        return (
          <td
            key={`cell-${c.key}`}
            className={`px-1.5 py-2.5 text-right truncate ${
              c.key === "actualFpts" ? "font-black" : "font-semibold"
            }`}
            style={c.key === "actualFpts" && emphasize ? { color: ACCENT } : undefined}
          >
            {display}
          </td>
        );
      })}
    </>
  );
}

function ColGroup({ widths }: { widths: string[] }) {
  return (
    <colgroup>
      {widths.map((w, i) => (
        <col key={`col-${i}`} style={{ width: w }} />
      ))}
    </colgroup>
  );
}

function WeeklySubTable({
  rows,
  cols,
  widths,
  statMode,
}: {
  rows: PlayerWeeklyStatRow[];
  cols: StatColumn[];
  widths: string[];
  statMode: StatMetricMode;
}) {
  return (
    <table className="tabular-nums text-xs border-collapse" style={FIXED_TABLE_STYLE}>
      <ColGroup widths={widths} />
      <tbody>
        {rows.map((w) => {
          const missedLabel = weekStatusLabel(w);
          const weekCell = (
            <td className="pl-8 pr-2 py-2 truncate">
              <span className="font-black">W{w.week}</span>
              {w.opponent && (
                <span className="ml-2 text-[10px] font-bold uppercase opacity-60">
                  vs {w.opponent}
                </span>
              )}
            </td>
          );

          if (missedLabel) {
            return (
              <tr
                key={`wk-${w.season}-${w.week}`}
                className="border-t border-[var(--vfsn-border)]"
                style={{ backgroundColor: MISSED_WEEK_BG }}
              >
                <td className="pl-8 pr-2 py-2 truncate opacity-60">
                  <span className="font-black">W{w.week}</span>
                  {w.opponent && (
                    <span className="ml-2 text-[10px] font-bold uppercase">
                      vs {w.opponent}
                    </span>
                  )}
                </td>
                <td colSpan={cols.length} className="px-2 py-1.5 text-center">
                  <span
                    className="inline-flex items-center px-3 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-[0.14em]"
                    style={weekStatusPillStyle(w.status)}
                  >
                    {missedLabel}
                  </span>
                </td>
                <td />
              </tr>
            );
          }

          return (
            <tr
              key={`wk-${w.season}-${w.week}`}
              className="border-t border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_DEEP_BG }}
            >
              {weekCell}
              <StatCells
                line={w}
                points={w.points}
                cols={cols}
                emphasize={false}
                statMode={statMode}
              />
              <td />
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function PlayerStatsTable({
  pos,
  bundle,
  statMode = "value",
}: PlayerStatsTableProps) {
  const cols = POSITION_COLUMNS[pos];
  const widths = buildColWidths(cols.length);
  const totalCols = cols.length + 2;
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

  const weeklyBySeason = new Map<number, PlayerWeeklyStatRow[]>();
  for (const w of bundle.weekly) {
    const list = weeklyBySeason.get(w.season) ?? [];
    list.push(w);
    weeklyBySeason.set(w.season, list);
  }
  for (const list of weeklyBySeason.values()) list.sort((a, b) => a.week - b.week);

  const toggle = (season: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(season)) next.delete(season);
      else next.add(season);
      return next;
    });
  };

  return (
    <section className={`${CARD_CLASS} w-full flex flex-col gap-5`} style={CARD_STYLE}>
      <h3 className="text-lg font-black uppercase tracking-tight m-0">Season Stats</h3>

      <div className="w-full overflow-x-auto rounded-[10px] border border-[var(--vfsn-border)]">
        <table className="tabular-nums text-xs border-collapse" style={FIXED_TABLE_STYLE}>
          <ColGroup widths={widths} />
          <thead style={{ backgroundColor: INSET_DEEP_BG }}>
            {hasGroupHeader(pos) && (
              <tr>
                <th />
                {columnGroups(cols).map((g) => (
                  <th
                    key={`grp-${g.group}`}
                    colSpan={g.span}
                    className="px-2 pt-2.5 pb-1 text-center"
                  >
                    <span
                      className="block text-[10px] font-black uppercase tracking-[0.18em] pb-1 border-b"
                      style={{ color: ACCENT, borderColor: "var(--vfsn-border)" }}
                    >
                      {g.group}
                    </span>
                  </th>
                ))}
                <th />
              </tr>
            )}
            <tr>
              <th className="px-3 py-2.5 text-left">
                <span className="text-[10px] font-black uppercase tracking-[0.14em] opacity-70">
                  Season
                </span>
              </th>
              {cols.map((c) => (
                <th
                  key={`th-${c.key}`}
                  title={c.title}
                  className="px-1.5 py-2.5 text-right align-bottom cursor-help"
                >
                  <span className="block text-[10px] leading-tight font-black uppercase tracking-[0.06em] opacity-70">
                    {c.label}
                  </span>
                </th>
              ))}
              <th aria-label="Expand" />
            </tr>
          </thead>

          <tbody>
            {/* Career rollup */}
            <tr
              className="border-t border-[var(--vfsn-border)]"
              style={{ backgroundColor: INSET_BG }}
            >
              <td className="px-3 py-2.5 truncate">
                <span className="font-black uppercase tracking-wide" style={{ color: ACCENT }}>
                  All Seasons
                </span>
                <span className="ml-2 text-[10px] font-bold opacity-60">
                  {bundle.career.gamesPlayed} GP
                </span>
              </td>
              <StatCells
                line={bundle.career}
                points={bundle.career.points}
                cols={cols}
                emphasize
                statMode={statMode}
              />
              <td />
            </tr>

            {bundle.seasons.map((s) => {
              const isOpen = expanded.has(s.season);
              const weeks = weeklyBySeason.get(s.season) ?? [];
              return (
                <Fragment key={`season-${s.season}`}>
                  <tr
                    className="border-t border-[var(--vfsn-border)] cursor-pointer"
                    onClick={() => weeks.length > 0 && toggle(s.season)}
                  >
                    <td className="px-3 py-2.5 truncate">
                      <span className="font-black tabular-nums">{s.season}</span>
                      <span className="ml-2 text-[10px] font-bold opacity-60">
                        {s.gamesPlayed} GP
                      </span>
                    </td>
                    <StatCells
                      line={s}
                      points={s.points}
                      cols={cols}
                      emphasize
                      statMode={statMode}
                    />
                    <td className="pr-2 py-1.5 text-right">
                      {weeks.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Collapse" : "Expand"} ${s.season} weekly stats`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(s.season);
                          }}
                          className="inline-flex w-7 h-7 items-center justify-center rounded-lg border border-[var(--vfsn-border)] cursor-pointer"
                          style={{
                            backgroundColor: isOpen ? ACCENT : INSET_BG,
                            color: isOpen ? "var(--nav-background, var(--vfsn-surface))" : TEXT,
                          }}
                        >
                          <ChevronIcon open={isOpen} />
                        </button>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={totalCols} className="p-0">
                        <WeeklySubTable
                          rows={weeks}
                          cols={cols}
                          widths={widths}
                          statMode={statMode}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
