import type {
  BracketGame,
  BracketSide,
  GameStatus,
} from "@/app/vffl/standings/playoffs";

export function formatPlayoffScore(value: number | null): string {
  if (value === null) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TrophyIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
    </svg>
  );
}

export function PlayoffStatusPill({
  status,
  week,
  overrideLabel,
}: {
  status: GameStatus;
  week: number;
  overrideLabel?: string;
}) {
  const isLive = status === "live";
  const isFinal = status === "final";
  const label =
    overrideLabel ??
    (isFinal
      ? "Final"
      : isLive
        ? "Live"
        : status === "projected"
          ? "Projected"
          : `Wk ${week}`);

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[var(--vfsn-border)] text-[9px] font-black uppercase tracking-[0.16em] whitespace-nowrap"
      style={{
        backgroundColor: isLive
          ? "var(--nav-highlight, var(--vfsn-accent-1))"
          : "rgba(0, 0, 0, 0.3)",
        color: isLive
          ? "var(--nav-background, var(--vfsn-surface))"
          : "var(--nav-text, var(--vfsn-text))",
        opacity: isFinal || isLive ? 1 : 0.75,
      }}
    >
      {isLive && (
        <span
          className="w-1.5 h-1.5 rounded-full animate-pulse"
          style={{ backgroundColor: "var(--nav-background, var(--vfsn-surface))" }}
        />
      )}
      {label}
    </span>
  );
}

function SideRow({
  side,
  feature,
  showChampion,
}: {
  side: BracketSide;
  feature: boolean;
  showChampion: boolean;
}) {
  const isEmphasized = side.outcome === "win" || side.isLeader;
  const isDimmed = side.outcome === "loss";

  if (!side.team) {
    return (
      <div className={`flex items-center px-4 ${feature ? "py-4" : "py-3"}`}>
        <span className="text-sm font-semibold italic opacity-55 truncate">
          {side.placeholder ?? "TBD"}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-row items-center justify-between gap-3 px-4 ${
        feature ? "py-4" : "py-3"
      }`}
      style={{ opacity: isDimmed ? 0.55 : 1 }}
    >
      <div className="flex flex-col min-w-0">
        <div className="flex items-center min-w-0">
          {side.team.seed !== null && (
            <span className="opacity-75 font-extrabold mr-1.5 text-sm tabular-nums shrink-0">
              #{side.team.seed}
            </span>
          )}
          <span
            className={`font-black tracking-tight truncate ${
              feature ? "text-lg" : "text-sm"
            }`}
            style={{
              color: isEmphasized
                ? "var(--nav-highlight, var(--vfsn-accent-1))"
                : "var(--nav-text, var(--vfsn-text))",
            }}
            title={side.team.teamName}
          >
            {side.team.teamName}
          </span>
          {showChampion && (
            <span
              className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-[0.16em] shrink-0"
              style={{
                backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
                color: "var(--nav-background, var(--vfsn-surface))",
              }}
            >
              <TrophyIcon className="w-3 h-3" />
              Champ
            </span>
          )}
        </div>
        {side.team.managerName && (
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60 truncate">
            {side.team.managerName}
          </span>
        )}
      </div>
      <span
        className={`font-black tabular-nums shrink-0 ${
          feature ? "text-2xl" : "text-lg"
        }`}
        style={{
          color: isEmphasized
            ? "var(--nav-highlight, var(--vfsn-accent-1))"
            : "var(--nav-text, var(--vfsn-text))",
          opacity: side.score === null ? 0.4 : 1,
        }}
      >
        {formatPlayoffScore(side.score)}
      </span>
    </div>
  );
}

interface PlayoffMatchupCardProps {
  game: BracketGame;
  variant?: "default" | "feature" | "exhibition";
}

export default function PlayoffMatchupCard({
  game,
  variant = "default",
}: PlayoffMatchupCardProps) {
  const feature = variant === "feature";
  const exhibition = variant === "exhibition";
  const isChampionship = game.key === "championship";

  return (
    <article
      aria-label={`${game.label} matchup`}
      className={`w-full rounded-[10px] border flex flex-col overflow-hidden ${
        feature
          ? "border-2 shadow-[0_8px_28px_rgba(0,0,0,0.35)]"
          : exhibition
            ? "border-dashed opacity-85"
            : ""
      }`}
      style={{
        backgroundColor: exhibition
          ? "rgba(0, 0, 0, 0.12)"
          : "rgba(0, 0, 0, 0.24)",
        borderColor: feature
          ? "var(--nav-highlight, var(--vfsn-accent-1))"
          : "var(--vfsn-border)",
      }}
    >
      <header
        className={`flex flex-row items-center justify-between gap-3 px-4 border-b border-[var(--vfsn-border)] ${
          feature ? "py-3" : "py-2"
        }`}
        style={{
          backgroundColor: exhibition
            ? "rgba(0, 0, 0, 0.12)"
            : "rgba(0, 0, 0, 0.24)",
        }}
      >
        <span
          className={`inline-flex items-center gap-1.5 font-black uppercase ${
            feature
              ? "text-xs tracking-[0.2em]"
              : "text-[10px] tracking-[0.18em]"
          }`}
          style={{
            color: feature
              ? "var(--nav-highlight, var(--vfsn-accent-1))"
              : "var(--nav-text, var(--vfsn-text))",
            opacity: exhibition ? 0.7 : 1,
          }}
        >
          {isChampionship && <TrophyIcon className="w-3.5 h-3.5" />}
          {game.label}
        </span>
        <div className="flex items-center gap-1.5">
          {exhibition && (
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] opacity-60">
              Both Advance
            </span>
          )}
          <PlayoffStatusPill status={game.status} week={game.week} />
        </div>
      </header>

      <SideRow
        side={game.top}
        feature={feature}
        showChampion={isChampionship && game.top.outcome === "win"}
      />
      <div className="h-px w-full" style={{ backgroundColor: "var(--vfsn-border)" }} />
      <SideRow
        side={game.bottom}
        feature={feature}
        showChampion={isChampionship && game.bottom.outcome === "win"}
      />
    </article>
  );
}
