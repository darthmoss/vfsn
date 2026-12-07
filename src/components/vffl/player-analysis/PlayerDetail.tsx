import type { PlayerProfile, StatMetricMode } from "@/lib/vffl/player-analysis-types";
import { ACCENT, CARD_CLASS, CARD_STYLE, INSET_BG, SURFACE, TEXT } from "./theme";

const METRIC_OPTIONS: { value: StatMetricMode; label: string }[] = [
  { value: "value", label: "Stat Value" },
  { value: "points", label: "Stat Points" },
];

/** Concise selected-player header (Name · Position · NFL Team | Stat Value / Stat Points toggle). */
export function PlayerDetailHeader({
  profile,
  statMode,
  onStatModeChange,
}: {
  profile: PlayerProfile;
  statMode?: StatMetricMode;
  onStatModeChange?: (mode: StatMetricMode) => void;
}) {
  return (
    <header
      className={`${CARD_CLASS} w-full flex flex-row flex-wrap items-center gap-5`}
      style={CARD_STYLE}
    >
      <h2 className="text-2xl font-black uppercase tracking-tight m-0 truncate" style={{ color: ACCENT }}>
        {profile.playerName}
      </h2>
      <span className="flex items-center gap-2 shrink-0">
        <Badge label={profile.position} />
        <Badge label={profile.nflTeam ?? "FA"} />
      </span>

      {statMode && onStatModeChange && (
        <div
          role="group"
          aria-label="Metric display mode"
          className="ml-auto inline-flex items-center p-1 rounded-lg border border-[var(--vfsn-border)] shrink-0"
          style={{ backgroundColor: INSET_BG }}
        >
          {METRIC_OPTIONS.map((opt) => {
            const active = statMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onStatModeChange(opt.value)}
                className="px-3 py-1 rounded-md text-[11px] font-black uppercase tracking-[0.12em] transition-colors cursor-pointer"
                style={
                  active
                    ? { backgroundColor: ACCENT, color: SURFACE }
                    : { backgroundColor: "transparent", color: TEXT, opacity: 0.72 }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span
      className="px-2.5 py-1 rounded-md border border-[var(--vfsn-border)] text-xs font-black uppercase tracking-[0.12em]"
      style={{ backgroundColor: INSET_BG, color: TEXT }}
    >
      {label}
    </span>
  );
}

/** Centered empty state for the right column. Server Component. */
export function PlayerEmptyState({ message }: { message: string }) {
  return (
    <div
      className={`${CARD_CLASS} w-full min-h-[420px] flex flex-col items-center justify-center gap-3 text-center`}
      style={CARD_STYLE}
    >
      <span
        className="w-12 h-12 rounded-full flex items-center justify-center border border-[var(--vfsn-border)]"
        style={{ backgroundColor: INSET_BG, color: ACCENT }}
        aria-hidden="true"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </span>
      <p className="text-base font-black uppercase tracking-[0.12em] m-0">{message}</p>
    </div>
  );
}
