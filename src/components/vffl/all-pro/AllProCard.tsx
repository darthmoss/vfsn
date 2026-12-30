import type { ReactNode } from "react";
import AllProTeamRoster from "@/components/vffl/all-pro/AllProTeamRoster";
import type { AllProAggMode, AllProPlayerRow } from "@/types/hof-all-pro";

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";

export interface AllProCardProps {
  title: string;
  subtitle: string;
  aggMode: AllProAggMode;
  firstTeam: AllProPlayerRow[];
  secondTeam: AllProPlayerRow[];
  headerRight?: ReactNode;
  emptyMessage?: string;
}

export default function AllProCard({
  title,
  subtitle,
  aggMode,
  firstTeam,
  secondTeam,
  headerRight,
  emptyMessage = "No qualifying All-Pro roster data is available for this selection yet.",
}: AllProCardProps) {
  const isEmpty = firstTeam.length === 0 && secondTeam.length === 0;

  return (
    <section
      className={`${CARD_CLASS} w-full flex flex-col gap-6`}
      style={CARD_STYLE}
    >
      {/* Card Header */}
      <div className="flex flex-row flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)]">
        <div className="flex flex-col gap-1 min-w-0">
          <h2
            className="text-xl font-black uppercase tracking-tight leading-none"
            style={{ color: HIGHLIGHT }}
          >
            {title}
          </h2>
          <p className="text-xs font-semibold opacity-75">{subtitle}</p>
        </div>

        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      {/* Card Body */}
      {isEmpty ? (
        <div
          className="rounded-[12px] border border-[var(--vfsn-border)] px-6 py-12 text-center flex flex-col items-center justify-center gap-2"
          style={{ backgroundColor: INSET_BG }}
        >
          <span
            className="text-xs font-black uppercase tracking-[0.14em]"
            style={{ color: HIGHLIGHT }}
          >
            No Data Available
          </span>
          <p className="text-xs font-semibold opacity-70 max-w-md">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
          <AllProTeamRoster
            teamNumber={1}
            players={firstTeam}
            aggMode={aggMode}
          />
          <AllProTeamRoster
            teamNumber={2}
            players={secondTeam}
            aggMode={aggMode}
          />
        </div>
      )}
    </section>
  );
}
