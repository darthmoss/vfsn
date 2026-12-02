import type { ReactNode } from "react";
import type { PlayoffBracketData } from "@/app/vffl/standings/playoffs";
import PlayoffMatchupCard, { TrophyIcon } from "./PlayoffMatchupCard";

interface PlayoffBracketProps {
  data: PlayoffBracketData;
  divisionLabel: string;
  /** Optional control rendered on the right side of the card header (e.g. view toggle). */
  headerAction?: ReactNode;
}

const LINE_COLOR = "var(--vfsn-border)";

function RoundHeader({
  round,
  title,
  week,
}: {
  round: number;
  title: string;
  week: number;
}) {
  return (
    <div className="flex flex-col gap-0.5 pb-3">
      <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-60">
        Round {round} • Week {week}
      </span>
      <span
        className="text-sm font-black uppercase tracking-[0.12em]"
        style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
      >
        {title}
      </span>
    </div>
  );
}

/** Straight horizontal connector between two same-row cards. */
function HorizontalConnector({ row }: { row: number }) {
  return (
    <div className="relative" style={{ gridColumn: 2, gridRow: row }} aria-hidden="true">
      <div
        className="absolute left-0 right-0 top-1/2 border-t-2"
        style={{ borderColor: LINE_COLOR }}
      />
    </div>
  );
}

/** Dashed fork connecting the Bye-Week Exhibition (row 3) into both Semifinal lines. */
function ByeConnector() {
  return (
    <div
      className="relative"
      style={{ gridColumn: 2, gridRow: "2 / 5" }}
      aria-hidden="true"
    >
      <div
        className="absolute left-0 w-1/2 top-1/2 border-t-2 border-dashed opacity-60"
        style={{ borderColor: LINE_COLOR }}
      />
      <div
        className="absolute left-1/2 border-l-2 border-dashed opacity-60"
        style={{
          top: "16.6667%",
          bottom: "16.6667%",
          borderColor: LINE_COLOR,
        }}
      />
    </div>
  );
}

/** Elbow connector merging both Semifinals (rows 2 & 4) into the Championship (row 3). */
function ElbowConnector() {
  return (
    <div
      className="relative"
      style={{ gridColumn: 4, gridRow: "2 / 5" }}
      aria-hidden="true"
    >
      <div
        className="absolute left-0 w-1/2 border-t-2 border-r-2 border-b-2 rounded-r-lg"
        style={{ top: "16.6667%", bottom: "16.6667%", borderColor: LINE_COLOR }}
      />
      <div
        className="absolute left-1/2 right-0 top-1/2 border-t-2"
        style={{ borderColor: LINE_COLOR }}
      />
    </div>
  );
}

export default function PlayoffBracket({
  data,
  divisionLabel,
  headerAction,
}: PlayoffBracketProps) {
  const { roundWeeks, championship } = data;
  const champion =
    championship.status === "final"
      ? championship.top.outcome === "win"
        ? championship.top.team
        : championship.bottom.outcome === "win"
          ? championship.bottom.team
          : null
      : null;

  return (
    <section
      aria-label="Playoff Bracket"
      className="w-full rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] flex flex-col gap-6 transition-colors duration-300"
      style={{
        backgroundColor: "var(--nav-background, var(--vfsn-surface))",
        color: "var(--nav-text, var(--vfsn-text))",
      }}
    >
      {/* Card Header */}
      <header className="w-full flex flex-row items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-70">
            Season {data.seasonYear} • {divisionLabel} • Weeks {roundWeeks[0]}–
            {roundWeeks[2]}
          </span>
          <h2
            className="text-xl font-black uppercase tracking-tight"
            style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
          >
            Road to the Title
          </h2>
        </div>

        <div className="flex flex-row items-center gap-4">
        {champion ? (
          <div
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl"
            style={{
              backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
              color: "var(--nav-background, var(--vfsn-surface))",
            }}
          >
            <TrophyIcon className="w-4 h-4" />
            <span className="text-[10px] font-black uppercase tracking-[0.18em]">
              {data.seasonYear} Champion
            </span>
            <span className="text-sm font-black tracking-tight">
              {champion.teamName}
            </span>
          </div>
        ) : data.isProjected ? (
          <div
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-[var(--vfsn-border)]"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.25)" }}
          >
            <span
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))" }}
            />
            <span
              className="text-[10px] font-black uppercase tracking-[0.18em]"
              style={{ color: "var(--nav-highlight, var(--vfsn-accent-1))" }}
            >
              If the Season Ended Today
            </span>
            <span className="opacity-30">•</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">
              Seeds Through Week {data.seedWeek}
            </span>
          </div>
        ) : null}
        {headerAction}
        </div>
      </header>

      {/* Bracket Grid: R1 | connector | R2 | connector | R3 */}
      <div
        className="w-full grid"
        style={{
          gridTemplateColumns:
            "minmax(0, 1fr) 64px minmax(0, 1fr) 64px minmax(0, 1fr)",
          gridTemplateRows: "auto repeat(3, minmax(0, 1fr))",
        }}
      >
        <div style={{ gridColumn: 1, gridRow: 1 }}>
          <RoundHeader round={1} title="Wild Card" week={roundWeeks[0]} />
        </div>
        <div style={{ gridColumn: 3, gridRow: 1 }}>
          <RoundHeader round={2} title="Semifinals" week={roundWeeks[1]} />
        </div>
        <div style={{ gridColumn: 5, gridRow: 1 }}>
          <RoundHeader round={3} title="Championship" week={roundWeeks[2]} />
        </div>

        {/* Round 1 */}
        <div className="self-center py-3" style={{ gridColumn: 1, gridRow: 2 }}>
          <PlayoffMatchupCard game={data.wildCardA} />
        </div>
        <div className="self-center py-3" style={{ gridColumn: 1, gridRow: 3 }}>
          <PlayoffMatchupCard game={data.exhibition} variant="exhibition" />
        </div>
        <div className="self-center py-3" style={{ gridColumn: 1, gridRow: 4 }}>
          <PlayoffMatchupCard game={data.wildCardB} />
        </div>

        <ByeConnector />
        <HorizontalConnector row={2} />
        <HorizontalConnector row={4} />

        {/* Round 2 */}
        <div className="self-center py-3" style={{ gridColumn: 3, gridRow: 2 }}>
          <PlayoffMatchupCard game={data.semiA} />
        </div>
        <div className="self-center py-3" style={{ gridColumn: 3, gridRow: 4 }}>
          <PlayoffMatchupCard game={data.semiB} />
        </div>

        <ElbowConnector />

        {/* Round 3 */}
        <div className="self-center py-3" style={{ gridColumn: 5, gridRow: 3 }}>
          <PlayoffMatchupCard game={data.championship} variant="feature" />
        </div>
      </div>
    </section>
  );
}
