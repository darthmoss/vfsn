import type {
  BracketTeam,
  RoundRobinBoardData,
  RoundRobinGame,
} from "@/app/vffl/standings/playoffs";
import { PlayoffStatusPill, formatPlayoffScore } from "./PlayoffMatchupCard";

interface RoundRobinBoardProps {
  data: RoundRobinBoardData;
}

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const TEXT = "var(--nav-text, var(--vfsn-text))";

function formatTotal(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function TeamLabel({ team, emphasized }: { team: BracketTeam; emphasized: boolean }) {
  return (
    <div className="flex items-center min-w-0">
      {team.seed !== null && (
        <span className="opacity-75 font-extrabold mr-1.5 text-sm tabular-nums shrink-0">
          #{team.seed}
        </span>
      )}
      <span
        className="text-sm font-black tracking-tight truncate"
        style={{ color: emphasized ? HIGHLIGHT : TEXT }}
        title={team.teamName}
      >
        {team.teamName}
      </span>
    </div>
  );
}

/** One game line inside a matrix cell, from the row team's perspective. */
function MatrixGameLine({ game, rowId }: { game: RoundRobinGame; rowId: number }) {
  const isA = game.teamAId === rowId;
  const own = isA ? game.scoreA : game.scoreB;
  const opp = isA ? game.scoreB : game.scoreA;
  const hasScores = own !== null && opp !== null;
  const isFinal = game.status === "final" && hasScores;
  const isWin = hasScores && own > opp;
  const isLoss = hasScores && own < opp;

  return (
    <div
      className="flex flex-row items-center justify-between gap-2"
      style={{ opacity: isFinal && isLoss ? 0.6 : 1 }}
    >
      <span className="text-[9px] font-black uppercase tracking-[0.14em] opacity-60 shrink-0">
        R{game.round}
      </span>
      {hasScores ? (
        <span
          className="text-xs font-extrabold tabular-nums truncate"
          style={{ color: isWin ? HIGHLIGHT : TEXT }}
        >
          {formatPlayoffScore(own)}–{formatPlayoffScore(opp)}
        </span>
      ) : (
        <span className="text-xs font-bold opacity-50">Wk {game.week}</span>
      )}
      {isFinal ? (
        <span
          className="text-[10px] font-black w-4 text-right shrink-0"
          style={{ color: isWin ? HIGHLIGHT : TEXT }}
        >
          {isWin ? "W" : isLoss ? "L" : "T"}
        </span>
      ) : game.status === "live" ? (
        <PlayoffStatusPill status="live" week={game.week} />
      ) : (
        <span className="w-4 shrink-0" />
      )}
    </div>
  );
}

export default function RoundRobinBoard({ data }: RoundRobinBoardProps) {
  const { teams, standings, games, weeks, isComplete } = data;
  const lastRank = standings.length;
  const colPct = teams.length > 0 ? `${(80 / teams.length).toFixed(4)}%` : "80%";

  return (
    <section
      aria-label="Round Robin"
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: TEXT,
      }}
    >
      <header className="w-full flex flex-row items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-70">
            Round Robin • Weeks {weeks[0]}–{weeks[2]}
          </span>
          <h2
            className="text-xl font-black uppercase tracking-tight"
            style={{ color: HIGHLIGHT }}
          >
            Basement Brawl
          </h2>
        </div>
        <div
          className="px-3 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.14em]"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.25)" }}
        >
          Bragging Rights • Don&apos;t Finish Dead Last
        </div>
      </header>

      {teams.length === 0 ? (
        <p className="py-6 text-center text-sm font-semibold opacity-70">
          Round Robin field not set yet.
        </p>
      ) : (
        <div className="w-full grid gap-10 items-start" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)" }}>
          {/* Leaderboard */}
          <div className="w-full overflow-x-auto rounded-xl border border-[var(--vfsn-border)]">
            <table
              className="text-left border-collapse"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <colgroup>
                <col style={{ width: "13%" }} />
                <col style={{ width: "45%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr
                  className="border-b border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.15em]"
                  style={{ backgroundColor: "rgba(0, 0, 0, 0.38)" }}
                >
                  <th className="py-3 px-2 text-center">Rank</th>
                  <th className="py-3 px-3 text-left">Team</th>
                  <th className="py-3 px-2 text-center">W</th>
                  <th className="py-3 px-2 text-center">L</th>
                  <th className="py-3 px-3 text-right">PF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vfsn-border)]">
                {standings.map((row) => {
                  const isTop = row.rank === 1 && (row.wins > 0 || row.pointsFor > 0);
                  const isDeadLast = isComplete && row.rank === lastRank;
                  return (
                    <tr
                      key={`rr-standing-${row.team.managerId}`}
                      style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
                    >
                      <td
                        className="py-3 px-2 text-center text-sm font-black tabular-nums"
                        style={{ color: isTop ? HIGHLIGHT : TEXT }}
                      >
                        #{row.rank}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <TeamLabel team={row.team} emphasized={isTop} />
                          {isDeadLast && (
                            <span className="px-1.5 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[8px] font-black uppercase tracking-[0.14em] opacity-75 shrink-0">
                              Dead Last
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center text-sm font-bold tabular-nums">
                        {row.wins}
                      </td>
                      <td className="py-3 px-2 text-center text-sm font-bold tabular-nums">
                        {row.losses}
                      </td>
                      <td className="py-3 px-3 text-right text-sm font-extrabold tabular-nums">
                        {formatTotal(row.pointsFor)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* H2H Matrix */}
          <div className="w-full overflow-x-auto rounded-xl border border-[var(--vfsn-border)]">
            <table
              className="border-collapse"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <colgroup>
                <col style={{ width: "20%" }} />
                {teams.map((t) => (
                  <col key={`rr-col-${t.managerId}`} style={{ width: colPct }} />
                ))}
              </colgroup>
              <thead>
                <tr
                  className="border-b border-[var(--vfsn-border)]"
                  style={{ backgroundColor: "rgba(0, 0, 0, 0.38)" }}
                >
                  <th className="py-3 px-3 text-left text-[10px] font-black uppercase tracking-[0.16em] border-r border-[var(--vfsn-border)]">
                    <span className="opacity-65">Team \ Opp</span>
                  </th>
                  {teams.map((t) => (
                    <th
                      key={`rr-head-${t.managerId}`}
                      className="py-3 px-3 text-left border-r last:border-r-0 border-[var(--vfsn-border)]"
                    >
                      <TeamLabel team={t} emphasized={false} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vfsn-border)]">
                {teams.map((rowTeam) => (
                  <tr key={`rr-row-${rowTeam.managerId}`}>
                    <th
                      scope="row"
                      className="py-3 px-3 text-left border-r border-[var(--vfsn-border)]"
                      style={{ backgroundColor: "rgba(0, 0, 0, 0.3)" }}
                    >
                      <TeamLabel team={rowTeam} emphasized={false} />
                    </th>
                    {teams.map((colTeam) => {
                      if (rowTeam.managerId === colTeam.managerId) {
                        return (
                          <td
                            key={`rr-cell-${rowTeam.managerId}-${colTeam.managerId}`}
                            className="py-3 px-3 text-center text-xs font-bold border-r last:border-r-0 border-[var(--vfsn-border)]"
                            style={{ backgroundColor: "rgba(0, 0, 0, 0.5)", opacity: 0.35 }}
                          >
                            —
                          </td>
                        );
                      }
                      const pairGames = games.filter(
                        (g) =>
                          (g.teamAId === rowTeam.managerId && g.teamBId === colTeam.managerId) ||
                          (g.teamBId === rowTeam.managerId && g.teamAId === colTeam.managerId)
                      );
                      return (
                        <td
                          key={`rr-cell-${rowTeam.managerId}-${colTeam.managerId}`}
                          className="py-3 px-3 align-middle border-r last:border-r-0 border-[var(--vfsn-border)]"
                          style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
                        >
                          {pairGames.length === 0 ? (
                            <span className="block text-center text-xs font-bold opacity-35">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-col gap-1.5">
                              {pairGames.map((g) => (
                                <MatrixGameLine
                                  key={`${g.key}-${rowTeam.managerId}`}
                                  game={g}
                                  rowId={rowTeam.managerId}
                                />
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
