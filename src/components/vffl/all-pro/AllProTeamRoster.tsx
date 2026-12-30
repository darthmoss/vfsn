import { Fragment } from "react";
import type { AllProAggMode, AllProPlayerRow } from "@/types/hof-all-pro";

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.3)";

type PositionSchemaKey = "QB" | "RB" | "WR_TE" | "FLEX" | "D/ST" | "K";

interface PositionSchema {
  key: PositionSchemaKey;
  headers: [string, string, string, string, string];
  getStats: (
    row: AllProPlayerRow,
    mode: AllProAggMode
  ) => [string, string, string, string, string];
}

function formatFpts(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatStat(value: number, mode: AllProAggMode): string {
  if (mode === "avg") {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return Math.round(value).toLocaleString("en-US");
}

function formatPair(a: number, b: number, mode: AllProAggMode): string {
  return `${formatStat(a, mode)}/${formatStat(b, mode)}`;
}

const POSITION_SCHEMAS: Record<PositionSchemaKey, PositionSchema> = {
  QB: {
    key: "QB",
    headers: ["CMP/ATT", "Pass Yds", "Pass TD", "Rush Yds", "Rush TD"],
    getStats: (row, mode) => [
      formatPair(row.passCmp, row.passAtt, mode),
      formatStat(row.passYds, mode),
      formatStat(row.passTd, mode),
      formatStat(row.rushYds, mode),
      formatStat(row.rushTd, mode),
    ],
  },
  RB: {
    key: "RB",
    headers: ["Rush Yds", "Rush TD", "REC/TAR", "Rec Yds", "Rec TD"],
    getStats: (row, mode) => [
      formatStat(row.rushYds, mode),
      formatStat(row.rushTd, mode),
      formatPair(row.rec, row.targets, mode),
      formatStat(row.recYds, mode),
      formatStat(row.recTd, mode),
    ],
  },
  WR_TE: {
    key: "WR_TE",
    headers: ["REC/TAR", "Rec Yds", "Rec TD", "Rush Yds", "Rush TD"],
    getStats: (row, mode) => [
      formatPair(row.rec, row.targets, mode),
      formatStat(row.recYds, mode),
      formatStat(row.recTd, mode),
      formatStat(row.rushYds, mode),
      formatStat(row.rushTd, mode),
    ],
  },
  FLEX: {
    key: "FLEX",
    headers: ["REC/TAR", "Rec Yds", "Rec TD", "Rush Yds", "Rush TD"],
    getStats: (row, mode) => [
      formatPair(row.rec, row.targets, mode),
      formatStat(row.recYds, mode),
      formatStat(row.recTd, mode),
      formatStat(row.rushYds, mode),
      formatStat(row.rushTd, mode),
    ],
  },
  "D/ST": {
    key: "D/ST",
    headers: ["PA", "YA", "Sacks", "INT", "DF"],
    getStats: (row, mode) => [
      formatStat(row.ptsAgainst, mode),
      formatStat(row.ydsAllowed, mode),
      formatStat(row.defSacks, mode),
      formatStat(row.defInt, mode),
      formatStat(row.fumblesForced, mode),
    ],
  },
  K: {
    key: "K",
    headers: ["FGM/FGA", "FG Yds", "PAT", "", ""],
    getStats: (row, mode) => [
      formatPair(row.fgMade, row.fgAtt, mode),
      formatStat(row.fgYdsMade, mode),
      formatStat(row.patMade, mode),
      "",
      "",
    ],
  },
};

function getSchemaKey(row: AllProPlayerRow): PositionSchemaKey {
  if (row.slotLabel === "FLEX") return "FLEX";
  const normalized = row.position.trim().toUpperCase();
  if (normalized === "QB") return "QB";
  if (normalized === "RB") return "RB";
  if (normalized === "D/ST" || normalized === "DST") return "D/ST";
  if (normalized === "K") return "K";
  return "WR_TE";
}

interface RosterGroup {
  schema: PositionSchema;
  rows: AllProPlayerRow[];
}

function groupConsecutiveBySchema(players: AllProPlayerRow[]): RosterGroup[] {
  const sorted = [...players].sort((a, b) => a.slotOrder - b.slotOrder);
  const groups: RosterGroup[] = [];

  for (const row of sorted) {
    const schema = POSITION_SCHEMAS[getSchemaKey(row)];
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.schema.key === schema.key) {
      lastGroup.rows.push(row);
    } else {
      groups.push({ schema, rows: [row] });
    }
  }

  return groups;
}

export interface AllProTeamRosterProps {
  teamNumber: 1 | 2;
  players: AllProPlayerRow[];
  aggMode: AllProAggMode;
}

export default function AllProTeamRoster({
  teamNumber,
  players,
  aggMode,
}: AllProTeamRosterProps) {
  const isFirstTeam = teamNumber === 1;
  const title = isFirstTeam ? "1st Team All-Pro" : "2nd Team All-Pro";
  const groups = groupConsecutiveBySchema(players);

  const teamTotalActual = players.reduce((sum, p) => sum + p.actualFpts, 0);

  return (
    <section
      aria-label={title}
      className="rounded-[12px] border border-[var(--vfsn-border)] overflow-hidden flex flex-col"
      style={{ backgroundColor: INSET_BG }}
    >
      {/* Team Panel Header */}
      <div
        className="px-4 py-3 border-b border-[var(--vfsn-border)] flex flex-row items-center justify-between gap-4"
        style={{ backgroundColor: INSET_DEEP_BG }}
      >
        <div className="flex flex-row items-center gap-2.5 min-w-0">
          <span
            className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-[0.12em] shrink-0"
            style={{
              backgroundColor: isFirstTeam ? HIGHLIGHT : "transparent",
              color: isFirstTeam ? SURFACE : TEXT,
              border: isFirstTeam ? "none" : "1px solid var(--vfsn-border)",
            }}
          >
            {isFirstTeam ? "1ST" : "2ND"}
          </span>
          <h3
            className="text-base font-black uppercase tracking-[0.06em] truncate"
            style={{ color: isFirstTeam ? HIGHLIGHT : TEXT }}
          >
            {title}
          </h3>
        </div>

        {players.length > 0 && (
          <div className="flex flex-row items-baseline gap-2 shrink-0">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-60">
              {aggMode === "avg" ? "Lineup Avg" : "Lineup"}
            </span>
            <span
              className="text-base font-black tabular-nums leading-none"
              style={{ color: isFirstTeam ? HIGHLIGHT : TEXT }}
            >
              {formatFpts(teamTotalActual)}
            </span>
          </div>
        )}
      </div>

      {/* Position-Aware Roster Table */}
      {players.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs font-semibold opacity-65">
          No qualifying players for {title}.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table
            className="border-collapse text-left"
            style={{ tableLayout: "fixed", width: "100%" }}
          >
            <colgroup>
              <col style={{ width: "35%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "8%" }} />
            </colgroup>

            <tbody>
              {groups.map((group, groupIdx) => (
                <Fragment key={`${group.schema.key}-${groupIdx}`}>
                  {/* Position-Specific Sub-Header Row */}
                  <tr
                    className="border-b border-[var(--vfsn-border)]"
                    style={{
                      backgroundColor: "rgba(0, 0, 0, 0.24)",
                    }}
                  >
                    <th
                      scope="col"
                      className="pl-4 pr-2 py-2 text-[10px] font-black uppercase tracking-[0.14em] opacity-60 text-left"
                    >
                      Player
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-right"
                      style={{ color: HIGHLIGHT }}
                    >
                      Act
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 text-[10px] font-black uppercase tracking-[0.12em] opacity-60 text-right"
                    >
                      Proj
                    </th>
                    {group.schema.headers.map((headerLabel, colIdx) => (
                      <th
                        key={colIdx}
                        scope="col"
                        className={`py-2 text-[10px] font-black uppercase tracking-[0.1em] opacity-60 text-right whitespace-nowrap ${
                          colIdx === 4 ? "pl-1.5 pr-4" : "px-1.5"
                        }`}
                      >
                        {headerLabel}
                      </th>
                    ))}
                  </tr>

                  {/* Player Rows */}
                  {group.rows.map((row) => {
                    const stats = group.schema.getStats(row, aggMode);
                    const posRankLabel = `${row.position}${row.posRank}`;
                    const isFlex = row.slotLabel === "FLEX";

                    return (
                      <tr
                        key={`${row.slotOrder}-${row.playerId}`}
                        className="border-b border-[var(--vfsn-border)] last:border-b-0 transition-colors hover:bg-white/[0.03]"
                      >
                        {/* Player Cell */}
                        <td className="pl-4 pr-2 py-2.5 align-middle">
                          <div className="flex flex-row items-center gap-2.5 min-w-0">
                            {/* Slot Badge */}
                            <span
                              className="w-11 py-1 rounded-md text-[10px] font-black uppercase tracking-[0.08em] text-center shrink-0"
                              style={{
                                backgroundColor: isFlex
                                  ? "rgba(255, 255, 255, 0.07)"
                                  : INSET_DEEP_BG,
                                color: isFlex ? TEXT : HIGHLIGHT,
                                border: "1px solid var(--vfsn-border)",
                              }}
                            >
                              {row.slotLabel}
                            </span>

                            {/* Name + GP + PosRank + NFL Team */}
                            <div className="flex flex-col min-w-0 gap-0.5">
                              <div className="flex flex-row items-center gap-1.5 min-w-0">
                                <span
                                  className="text-xs font-extrabold truncate leading-tight"
                                  style={{ color: TEXT }}
                                  title={row.playerName}
                                >
                                  {row.playerName}
                                </span>
                                <span
                                  className="px-1.5 py-[1px] rounded text-[10px] font-bold tabular-nums shrink-0 opacity-75"
                                  style={{
                                    backgroundColor: INSET_DEEP_BG,
                                    color: TEXT,
                                  }}
                                >
                                  {row.gp} GP
                                </span>
                              </div>

                              <div className="flex flex-row items-center gap-1.5 text-[10px] font-bold leading-none">
                                <span
                                  className="px-1.5 py-[2px] rounded font-black tracking-[0.04em] tabular-nums"
                                  style={{
                                    backgroundColor: isFirstTeam
                                      ? "rgba(255, 255, 255, 0.08)"
                                      : "rgba(255, 255, 255, 0.05)",
                                    color: HIGHLIGHT,
                                  }}
                                >
                                  {posRankLabel}
                                </span>
                                <span className="opacity-45">·</span>
                                <span className="uppercase tracking-[0.08em] opacity-70">
                                  {row.nflAbbrev || "FA"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Act FPTS (Highlighted) */}
                        <td
                          className="px-1.5 py-2.5 text-right text-xs font-black tabular-nums whitespace-nowrap align-middle"
                          style={{ color: HIGHLIGHT }}
                        >
                          {formatFpts(row.actualFpts)}
                        </td>

                        {/* Proj FPTS */}
                        <td className="px-1.5 py-2.5 text-right text-xs font-semibold tabular-nums opacity-75 whitespace-nowrap align-middle">
                          {formatFpts(row.projFpts)}
                        </td>

                        {/* Position-Specific Stats (5 cells) */}
                        {stats.map((statVal, idx) => (
                          <td
                            key={idx}
                            className={`py-2.5 text-right text-xs font-semibold tabular-nums opacity-90 whitespace-nowrap align-middle ${
                              idx === 4 ? "pl-1.5 pr-4" : "px-1.5"
                            }`}
                          >
                            {statVal}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
