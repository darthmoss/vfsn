import type { NonPlayoffWeek } from "@/app/vffl/standings/playoffs";
import PlayoffMatchupCard from "./PlayoffMatchupCard";

interface NonPlayoffGamesProps {
  weeks: NonPlayoffWeek[];
}

/** Pre-2026 seasons: ESPN-default non-playoff schedule, shown by week with no rankings. */
export default function NonPlayoffGames({ weeks }: NonPlayoffGamesProps) {
  if (weeks.length === 0) return null;
  const firstWeek = weeks[0].week;
  const lastWeek = weeks[weeks.length - 1].week;

  return (
    <section
      aria-label="Non-Playoff Games"
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      <header className="w-full flex flex-col gap-0.5 pb-4 border-b border-[var(--vfsn-border)]">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-70">
          ESPN Default Schedule • Weeks {firstWeek}–{lastWeek}
        </span>
        <h2
          className="text-xl font-black uppercase tracking-tight"
          style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
        >
          Non-Playoff Games
        </h2>
      </header>

      <div
        className="w-full grid gap-10 items-start"
        style={{
          gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
        }}
      >
        {weeks.map((wk) => (
          <div key={`non-playoff-week-${wk.week}`} className="flex flex-col gap-4">
            <span
              className="text-sm font-black uppercase tracking-[0.12em]"
              style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
            >
              Week {wk.week}
            </span>
            {wk.games.map((game) => (
              <PlayoffMatchupCard key={game.key} game={game} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
