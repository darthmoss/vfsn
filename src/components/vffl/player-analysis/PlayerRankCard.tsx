"use client";

import type {
  AnalysisPosition,
  PlayerRankRow,
  PlayerRankingsResult,
} from "@/lib/vffl/player-analysis-types";
import PlayerSearchInput from "./PlayerSearchInput";
import SeasonDropdown from "./SeasonDropdown";
import {
  ACCENT,
  CARD_CLASS,
  CARD_STYLE,
  INSET_BG,
  INSET_DEEP_BG,
  OPTION_HOVER_CSS,
  SURFACE,
  TEXT,
  fmtFpts,
} from "./theme";
import { usePlayerAnalysisNav } from "./usePlayerAnalysisNav";

interface PlayerRankCardProps {
  pos: AnalysisPosition;
  season: number;
  seasons: number[];
  q: string;
  rankings: PlayerRankingsResult;
  selectedPlayerId: string | null;
}

export default function PlayerRankCard({
  pos,
  season,
  seasons,
  q,
  rankings,
  selectedPlayerId,
}: PlayerRankCardProps) {
  const navigate = usePlayerAnalysisNav();
  const totalPages = Math.max(1, Math.ceil(rankings.total / Math.max(1, rankings.pageSize)));
  const page = Math.min(Math.max(1, rankings.page), totalPages);
  const scale = Math.max(rankings.maxFpts, 0.0001);

  const goToPage = (next: number) => {
    navigate((p) => {
      p.set("pos", pos);
      p.set("season", String(season));
      p.set("page", String(next));
    }, `Loading Page ${next}...`);
  };

  const handleSeason = (yr: number) => {
    navigate((p) => {
      p.set("pos", pos);
      p.set("season", String(yr));
      p.set("page", "1");
    }, `Loading ${yr} Season...`);
  };

  const handleSearch = (value: string) => {
    navigate((p) => {
      p.set("pos", pos);
      p.set("season", String(season));
      p.set("page", "1");
      if (value) p.set("q", value);
      else p.delete("q");
    }, value ? `Searching "${value}"...` : "Loading Rankings...");
  };

  const handleSelectPlayer = (row: PlayerRankRow) => {
    if (row.playerId === selectedPlayerId) return;
    navigate((p) => {
      p.set("pos", pos);
      p.set("season", String(season));
      p.set("playerId", row.playerId);
    }, `Loading ${row.playerName}...`);
  };

  return (
    <section className={`${CARD_CLASS} w-full flex flex-col gap-5`} style={CARD_STYLE}>
      <style dangerouslySetInnerHTML={{ __html: OPTION_HOVER_CSS }} />

      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-black uppercase tracking-tight m-0">
          {pos} Rankings
        </h2>
        <p className="text-xs font-semibold opacity-70 m-0">
          Select a player to view their stats
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <SeasonDropdown season={season} seasons={seasons} onSelect={handleSeason} />
        <PlayerSearchInput q={q} onSearch={handleSearch} />
      </div>

      {rankings.rows.length === 0 ? (
        <div
          className="rounded-[10px] px-4 py-8 text-center text-sm font-semibold opacity-75"
          style={{ backgroundColor: INSET_BG }}
        >
          {q ? `No ${pos}s match “${q}”.` : `No ${pos} data for ${season}.`}
        </div>
      ) : (
        <ol className="flex flex-col gap-1 m-0 p-0 list-none">
          {rankings.rows.map((row) => {
            const isSelected = row.playerId === selectedPlayerId;
            const actW = Math.min(100, Math.max(0, (row.actualFpts / scale) * 100));
            return (
              <li key={`rank-${row.playerId}`}>
                <button
                  type="button"
                  onClick={() => handleSelectPlayer(row)}
                  aria-pressed={isSelected}
                  className={`w-full text-left flex flex-col gap-1.5 px-3 py-2 rounded-[10px] border transition-colors cursor-pointer ${
                    isSelected ? "" : "vfsn-pa-row border-transparent"
                  }`}
                  style={
                    isSelected
                      ? { backgroundColor: ACCENT, color: SURFACE, borderColor: ACCENT }
                      : { backgroundColor: INSET_BG, color: TEXT }
                  }
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-9 shrink-0 text-xs font-black tabular-nums opacity-80">
                      #{row.rank}
                    </span>
                    <span
                      className="shrink-0 min-w-[38px] px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-center border"
                      style={
                        isSelected
                          ? { borderColor: SURFACE, color: SURFACE }
                          : { backgroundColor: INSET_DEEP_BG, borderColor: "var(--vfsn-border)", color: TEXT }
                      }
                    >
                      {row.nflTeam ?? "FA"}
                    </span>
                    <span
                      className="text-sm font-extrabold truncate min-w-0"
                      style={isSelected ? undefined : { color: ACCENT }}
                    >
                      {row.playerName}
                    </span>
                  </span>

                  {/* Actual FPTS bar on a muted track, scaled to the #1 player's actual FPTS */}
                  <span className="flex items-center gap-2.5 pl-11">
                    <span
                      className="relative flex-1 h-2 rounded-full overflow-hidden"
                      style={{
                        backgroundColor: isSelected ? "rgba(0, 0, 0, 0.25)" : INSET_DEEP_BG,
                      }}
                      aria-hidden="true"
                    >
                      <span
                        className="absolute left-0 top-0 h-full rounded-full"
                        style={{
                          width: `${actW}%`,
                          backgroundColor: isSelected ? SURFACE : ACCENT,
                        }}
                      />
                    </span>
                    <span className="shrink-0 w-14 text-right text-[11px] font-black tabular-nums whitespace-nowrap">
                      {fmtFpts(row.actualFpts)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      <nav
        aria-label="Player rank pagination"
        className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--vfsn-border)]"
      >
        <PagerButton label="Previous" disabled={page <= 1} onClick={() => goToPage(page - 1)} />
        <span className="text-xs font-black uppercase tracking-[0.14em] tabular-nums opacity-80">
          Page {page} / {totalPages}
        </span>
        <PagerButton label="Next" disabled={page >= totalPages} onClick={() => goToPage(page + 1)} />
      </nav>
    </section>
  );
}

function PagerButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="vfsn-pa-option px-3.5 py-1.5 rounded-lg border border-[var(--vfsn-border)] text-[11px] font-black uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:pointer-events-none"
      style={{ backgroundColor: INSET_BG, color: TEXT }}
    >
      {label}
    </button>
  );
}
