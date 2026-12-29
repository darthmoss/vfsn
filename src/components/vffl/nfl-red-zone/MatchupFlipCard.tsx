"use client";

import type {
  NflMatchupCardData,
  NflTeamMeta,
} from "@/app/vffl/nfl-red-zone/mockData";

export interface MatchupFlipCardProps {
  matchup: NflMatchupCardData;
  isFlipped: boolean;
  onToggleFlip: () => void;
  onOpenBackup: (matchup: NflMatchupCardData) => void;
}

export function isMatchupOutcomeFlipped(matchup: NflMatchupCardData): boolean {
  const hasFantasyData =
    matchup.awayFantasy.total > 0 || matchup.homeFantasy.total > 0;
  if (!hasFantasyData) return false;

  const realOutcome =
    matchup.awayReal.final > matchup.homeReal.final
      ? "away"
      : matchup.homeReal.final > matchup.awayReal.final
        ? "home"
        : "tie";
  const fantasyOutcome =
    matchup.awayFantasy.total > matchup.homeFantasy.total
      ? "away"
      : matchup.homeFantasy.total > matchup.awayFantasy.total
        ? "home"
        : "tie";

  return realOutcome !== fantasyOutcome;
}

function FlipIcon() {
  return (
    <svg
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function TeamIdentityCell({
  team,
  record,
  isLeading,
}: {
  team: NflTeamMeta;
  record?: string | null;
  isLeading: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2.5 min-w-0 pr-2 h-9">
      <div className="flex flex-col min-w-0">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span
            className="text-sm font-black uppercase tracking-tight truncate leading-tight"
            style={{
              color: isLeading
                ? "var(--nav-highlight, var(--vfsn-accent-1))"
                : "var(--nav-text, var(--vfsn-text))",
            }}
          >
            {team.shortDisplayName}
          </span>
          {record && (
            <span className="text-[11px] font-bold tabular-nums opacity-60 shrink-0 leading-tight">
              ({record})
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold opacity-65 truncate leading-tight">
          {team.location}
        </span>
      </div>
      {team.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={team.logoUrl}
          alt={team.displayName}
          className="w-11 h-11 object-contain shrink-0"
        />
      )}
    </div>
  );
}

function WinnerFlippedBadge() {
  return (
    <span
      title="Fantasy winner differs from the real-world NFL winner"
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-[0.1em] whitespace-nowrap"
      style={{
        borderColor: "var(--nav-highlight, var(--vfsn-accent-1))",
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        color: "var(--nav-highlight, var(--vfsn-accent-1))",
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{
          backgroundColor: "var(--nav-highlight, var(--vfsn-accent-1))",
        }}
      />
      <span>Fantasy Flip</span>
    </span>
  );
}

function CardFooter({ matchup }: { matchup: NflMatchupCardData }) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.1em] opacity-70">
      <span className="tabular-nums">{matchup.kickoffDisplay}</span>
      <span className="truncate">{matchup.venue}</span>
      <span
        className="px-2 py-0.5 rounded border border-[var(--vfsn-border)] text-[10px] font-extrabold"
        style={{ backgroundColor: "rgba(0, 0, 0, 0.2)" }}
      >
        {matchup.network}
      </span>
    </footer>
  );
}

export default function MatchupFlipCard({
  matchup,
  isFlipped,
  onToggleFlip,
  onOpenBackup,
}: MatchupFlipCardProps) {
  const awayLeadsReal = matchup.awayReal.final > matchup.homeReal.final;
  const homeLeadsReal = matchup.homeReal.final > matchup.awayReal.final;

  const awayLeadsFantasy =
    matchup.awayFantasy.total > matchup.homeFantasy.total;
  const homeLeadsFantasy =
    matchup.homeFantasy.total > matchup.awayFantasy.total;

  const isOutcomeFlipped = isMatchupOutcomeFlipped(matchup);

  return (
    <div style={{ perspective: "1400px" }} className="w-full">
      <div
        className="grid w-full transition-transform duration-500 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* FRONT FACE: REAL SCORES */}
        <article
          aria-hidden={isFlipped}
          className={`col-start-1 row-start-1 w-full rounded-[12px] border border-[var(--vfsn-border)] p-4 flex flex-col justify-between gap-3 ${
            isFlipped ? "pointer-events-none" : ""
          }`}
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            backgroundColor: "rgba(0, 0, 0, 0.2)",
            color: "var(--nav-text, var(--vfsn-text))",
          }}
        >
          {/* Card Top Bar */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.14em]"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.25)",
                  color: "var(--nav-highlight, var(--vfsn-accent-1))",
                }}
              >
                Real Box
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-70 truncate">
                {matchup.statusLabel}
              </span>
            </div>

            <div className="justify-self-center">
              {isOutcomeFlipped && <WinnerFlippedBadge />}
            </div>

            <button
              type="button"
              onClick={onToggleFlip}
              title="Flip to Fantasy Points"
              aria-label={`Flip ${matchup.awayTeam.shortDisplayName} at ${matchup.homeTeam.shortDisplayName} to Fantasy view`}
              className="justify-self-end inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-wider hover:opacity-80 transition-opacity cursor-pointer"
              style={{
                backgroundColor: "rgba(0, 0, 0, 0.25)",
                color: "var(--nav-text, var(--vfsn-text))",
              }}
            >
              <FlipIcon />
              <span>Fantasy</span>
            </button>
          </div>

          {/* Real Score Table: Q1, Q2, Q3, Q4, OT, Final */}
          <div className="w-full overflow-x-auto">
            <table
              className="border-collapse"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <colgroup>
                <col style={{ width: "40%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "15%" }} />
              </colgroup>
              <thead>
                <tr className="border-b border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.12em] opacity-65">
                  <th className="py-1.5 text-left font-extrabold">Team</th>
                  <th className="py-1.5 text-right font-extrabold">Q1</th>
                  <th className="py-1.5 text-right font-extrabold">Q2</th>
                  <th className="py-1.5 text-right font-extrabold">Q3</th>
                  <th className="py-1.5 text-right font-extrabold">Q4</th>
                  <th className="py-1.5 text-right font-extrabold">OT</th>
                  <th className="py-1.5 text-right font-extrabold">Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vfsn-border)] border-b border-[var(--vfsn-border)]">
                {/* Away Team Row (Top) */}
                <tr className="h-[56px]">
                  <td className="py-2.5">
                    <TeamIdentityCell
                      team={matchup.awayTeam}
                      record={matchup.awayTeam.realRecord}
                      isLeading={awayLeadsReal}
                    />
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayReal.q1}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayReal.q2}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayReal.q3}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayReal.q4}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-70">
                    {matchup.awayReal.ot ?? "-"}
                  </td>
                  <td
                    className="py-2.5 text-right text-base font-black tabular-nums"
                    style={{
                      color: awayLeadsReal
                        ? "var(--nav-highlight, var(--vfsn-accent-1))"
                        : "var(--nav-text, var(--vfsn-text))",
                    }}
                  >
                    {matchup.awayReal.final}
                  </td>
                </tr>

                {/* Home Team Row (Bottom) */}
                <tr className="h-[56px]">
                  <td className="py-2.5">
                    <TeamIdentityCell
                      team={matchup.homeTeam}
                      record={matchup.homeTeam.realRecord}
                      isLeading={homeLeadsReal}
                    />
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeReal.q1}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeReal.q2}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeReal.q3}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeReal.q4}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-70">
                    {matchup.homeReal.ot ?? "-"}
                  </td>
                  <td
                    className="py-2.5 text-right text-base font-black tabular-nums"
                    style={{
                      color: homeLeadsReal
                        ? "var(--nav-highlight, var(--vfsn-accent-1))"
                        : "var(--nav-text, var(--vfsn-text))",
                    }}
                  >
                    {matchup.homeReal.final}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <CardFooter matchup={matchup} />
        </article>

        {/* BACK FACE: FANTASY POINTS */}
        <article
          aria-hidden={!isFlipped}
          className={`col-start-1 row-start-1 w-full rounded-[12px] border border-[var(--vfsn-border)] p-4 flex flex-col justify-between gap-3 ${
            !isFlipped ? "pointer-events-none" : ""
          }`}
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            backgroundColor: "rgba(0, 0, 0, 0.2)",
            color: "var(--nav-text, var(--vfsn-text))",
          }}
        >
          {/* Card Top Bar */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-[0.14em]"
                style={{
                  backgroundColor:
                    "var(--nav-highlight, var(--vfsn-accent-1))",
                  color: "var(--nav-background, var(--vfsn-surface))",
                }}
              >
                Fantasy Box
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-70 truncate">
                {matchup.statusLabel}
              </span>
            </div>

            <div className="justify-self-center">
              {isOutcomeFlipped && <WinnerFlippedBadge />}
            </div>

            <div className="justify-self-end flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenBackup(matchup)}
                title="View Fantasy Positional Backup"
                aria-label={`Open Fantasy Backup details for ${matchup.awayTeam.shortDisplayName} at ${matchup.homeTeam.shortDisplayName}`}
                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[var(--vfsn-border)] hover:opacity-80 transition-opacity cursor-pointer"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.25)",
                  color: "var(--nav-highlight, var(--vfsn-accent-1))",
                }}
              >
                <InfoIcon />
              </button>

              <button
                type="button"
                onClick={onToggleFlip}
                title="Flip to Real Scores"
                aria-label={`Flip ${matchup.awayTeam.shortDisplayName} at ${matchup.homeTeam.shortDisplayName} to Real view`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-wider hover:opacity-80 transition-opacity cursor-pointer"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.25)",
                  color: "var(--nav-text, var(--vfsn-text))",
                }}
              >
                <FlipIcon />
                <span>Real</span>
              </button>
            </div>
          </div>

          {/* Fantasy Score Table: QB, RB, WR, TE, D/ST, K, Total */}
          <div className="w-full overflow-x-auto">
            <table
              className="border-collapse"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <colgroup>
                <col style={{ width: "33%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "14%" }} />
              </colgroup>
              <thead>
                <tr className="border-b border-[var(--vfsn-border)] text-[10px] font-extrabold uppercase tracking-[0.1em] opacity-65">
                  <th className="py-1.5 text-left font-extrabold">Team</th>
                  <th className="py-1.5 text-right font-extrabold">QB</th>
                  <th className="py-1.5 text-right font-extrabold">RB</th>
                  <th className="py-1.5 text-right font-extrabold">WR</th>
                  <th className="py-1.5 text-right font-extrabold">TE</th>
                  <th className="py-1.5 text-right font-extrabold">D/ST</th>
                  <th className="py-1.5 text-right font-extrabold">K</th>
                  <th className="py-1.5 text-right font-extrabold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vfsn-border)] border-b border-[var(--vfsn-border)]">
                {/* Away Team Row (Top) */}
                <tr className="h-[56px]">
                  <td className="py-2.5">
                    <TeamIdentityCell
                      team={matchup.awayTeam}
                      record={
                        matchup.awayTeam.fantasyRecord ??
                        matchup.awayTeam.realRecord
                      }
                      isLeading={awayLeadsFantasy}
                    />
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy.QB.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy.RB.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy.WR.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy.TE.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy["D/ST"].toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.awayFantasy.K.toFixed(1)}
                  </td>
                  <td
                    className="py-2.5 text-right text-sm font-black tabular-nums"
                    style={{
                      color: awayLeadsFantasy
                        ? "var(--nav-highlight, var(--vfsn-accent-1))"
                        : "var(--nav-text, var(--vfsn-text))",
                    }}
                  >
                    {matchup.awayFantasy.total.toFixed(1)}
                  </td>
                </tr>

                {/* Home Team Row (Bottom) */}
                <tr className="h-[56px]">
                  <td className="py-2.5">
                    <TeamIdentityCell
                      team={matchup.homeTeam}
                      record={
                        matchup.homeTeam.fantasyRecord ??
                        matchup.homeTeam.realRecord
                      }
                      isLeading={homeLeadsFantasy}
                    />
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy.QB.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy.RB.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy.WR.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy.TE.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy["D/ST"].toFixed(1)}
                  </td>
                  <td className="py-2.5 text-right text-xs font-semibold tabular-nums opacity-85">
                    {matchup.homeFantasy.K.toFixed(1)}
                  </td>
                  <td
                    className="py-2.5 text-right text-sm font-black tabular-nums"
                    style={{
                      color: homeLeadsFantasy
                        ? "var(--nav-highlight, var(--vfsn-accent-1))"
                        : "var(--nav-text, var(--vfsn-text))",
                    }}
                  >
                    {matchup.homeFantasy.total.toFixed(1)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <CardFooter matchup={matchup} />
        </article>
      </div>
    </div>
  );
}
