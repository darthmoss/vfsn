import type {
  BracketGame,
  ConsolationEntry,
  ConsolationSeries,
} from "@/app/vffl/standings/playoffs";
import PlayoffMatchupCard, {
  PlayoffStatusPill,
  formatPlayoffScore,
} from "./PlayoffMatchupCard";

interface PlayoffUndercardProps {
  moneyGame: BracketGame;
  consolation: ConsolationSeries;
}

function seriesPill(series: ConsolationSeries) {
  const { game1Status, game2Status, weeks } = series;
  if (game2Status === "final") return <PlayoffStatusPill status="final" week={weeks[1]} />;
  if (game1Status === "live" || game2Status === "live")
    return <PlayoffStatusPill status="live" week={weeks[1]} />;
  if (game1Status === "final")
    return (
      <PlayoffStatusPill
        status="upcoming"
        week={weeks[1]}
        overrideLabel={`Game 2 • Wk ${weeks[1]}`}
      />
    );
  return <PlayoffStatusPill status={game1Status} week={weeks[0]} />;
}

function ConsolationRow({ entry }: { entry: ConsolationEntry }) {
  const isEmphasized = entry.isWinner || entry.isLeader;
  const highlight = "var(--nav-highlight, var(--vfsn-accent-1))";
  const text = "var(--nav-text, var(--vfsn-text))";

  if (!entry.team) {
    return (
      <tr>
        <td colSpan={4} className="py-3 px-4 text-sm font-semibold italic opacity-55">
          {entry.placeholder ?? "TBD"}
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td className="py-3 px-4">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center min-w-0">
            {entry.team.seed !== null && (
              <span className="opacity-75 font-extrabold mr-1.5 text-sm tabular-nums shrink-0">
                #{entry.team.seed}
              </span>
            )}
            <span
              className="text-sm font-black tracking-tight truncate"
              style={{ color: isEmphasized ? highlight : text }}
              title={entry.team.teamName}
            >
              {entry.team.teamName}
            </span>
          </div>
          {entry.team.managerName && (
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60 truncate">
              {entry.team.managerName}
            </span>
          )}
        </div>
      </td>
      <td className="py-3 px-2 text-center text-sm font-bold tabular-nums opacity-85">
        {formatPlayoffScore(entry.game1)}
      </td>
      <td className="py-3 px-2 text-center text-sm font-bold tabular-nums opacity-85">
        {formatPlayoffScore(entry.game2)}
      </td>
      <td
        className="py-3 px-3 text-right text-lg font-black tabular-nums"
        style={{
          color: isEmphasized ? highlight : text,
          opacity: entry.total === null ? 0.4 : 1,
        }}
      >
        {formatPlayoffScore(entry.total)}
      </td>
    </tr>
  );
}

export default function PlayoffUndercard({
  moneyGame,
  consolation,
}: PlayoffUndercardProps) {
  return (
    <section
      aria-label="Playoff Undercard"
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      <header className="w-full flex flex-col gap-0.5 pb-4 border-b border-[var(--vfsn-border)]">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-70">
          Rounds 2–3 • Weeks {consolation.weeks[0]}–{consolation.weeks[1]}
        </span>
        <h2
          className="text-xl font-black uppercase tracking-tight"
          style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
        >
          The Undercard
        </h2>
      </header>

      <div className="w-full grid grid-cols-2 gap-10 items-start">
        {/* Money Game: Semifinal losers */}
        <div className="flex flex-col gap-3">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-60">
            Semifinal Losers • Week {moneyGame.week}
          </span>
          <PlayoffMatchupCard game={moneyGame} />
        </div>

        {/* Consolation Series: Wild Card losers, two-game total */}
        <div className="flex flex-col gap-3">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-60">
            Wild Card Losers • Two-Game Total
          </span>
          <article
            aria-label="Consolation Series"
            className="w-full rounded-[10px] border border-[var(--vfsn-border)] flex flex-col overflow-hidden"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
          >
            <header
              className="flex flex-row items-center justify-between gap-3 px-4 py-2 border-b border-[var(--vfsn-border)]"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
            >
              <span className="text-[10px] font-black uppercase tracking-[0.18em]">
                Consolation Series
              </span>
              {seriesPill(consolation)}
            </header>
            <table
              className="border-collapse"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <colgroup>
                <col style={{ width: "46%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "18%" }} />
              </colgroup>
              <thead>
                <tr
                  className="border-b border-[var(--vfsn-border)] text-[9px] font-extrabold uppercase tracking-[0.16em]"
                  style={{ backgroundColor: "rgba(0, 0, 0, 0.25)" }}
                >
                  <th className="py-2 px-4 text-left">
                    <span className="sr-only">Team</span>
                  </th>
                  <th className="py-2 px-2 text-center">
                    <span className="opacity-70">Gm 1 • Wk {consolation.weeks[0]}</span>
                  </th>
                  <th className="py-2 px-2 text-center">
                    <span className="opacity-70">Gm 2 • Wk {consolation.weeks[1]}</span>
                  </th>
                  <th className="py-2 px-3 text-right">
                    <span className="opacity-70">Agg</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vfsn-border)]">
                {consolation.entries.map((entry, idx) => (
                  <ConsolationRow
                    key={`consolation-${entry.team?.managerId ?? `slot-${idx}`}`}
                    entry={entry}
                  />
                ))}
              </tbody>
            </table>
          </article>
        </div>
      </div>
    </section>
  );
}
