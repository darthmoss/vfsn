import BroadcastLoader from "@/components/vffl/BroadcastLoader";
import PlayerDetailWorkspace from "@/components/vffl/player-analysis/PlayerDetailWorkspace";
import PlayerRankCard from "@/components/vffl/player-analysis/PlayerRankCard";
import PositionToggleHeader from "@/components/vffl/player-analysis/PositionToggleHeader";
import { PlayerEmptyState } from "@/components/vffl/player-analysis/PlayerDetail";
import {
  getAnalysisSeasons,
  getPlayerRankings,
  getPlayerStatsBundle,
} from "@/lib/vffl/player-analysis-queries";
import {
  ANALYSIS_POSITIONS,
  type AnalysisPosition,
} from "@/lib/vffl/player-analysis-types";

export const dynamic = "force-dynamic";

type RawParam = string | string[] | undefined;

interface PlayersPageProps {
  searchParams: Promise<{
    pos?: RawParam;
    season?: RawParam;
    page?: RawParam;
    q?: RawParam;
    playerId?: RawParam;
  }>;
}

function first(raw: RawParam): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function parsePosition(raw: RawParam): AnalysisPosition {
  const v = (first(raw) ?? "").toUpperCase();
  // Accept `DST` as an alias for `D/ST`.
  const normalized = v === "DST" ? "D/ST" : v;
  return (ANALYSIS_POSITIONS as readonly string[]).includes(normalized)
    ? (normalized as AnalysisPosition)
    : "QB";
}

function parsePositiveInt(raw: RawParam): number | null {
  const v = first(raw);
  if (!v) return null;
  const n = Number.parseInt(v, 10);
  return Number.isNaN(n) || n <= 0 ? null : n;
}

export default async function PlayersPage({ searchParams }: PlayersPageProps) {
  const resolved = await searchParams;
  const pos = parsePosition(resolved.pos);
  const requestedSeason = parsePositiveInt(resolved.season);
  const page = parsePositiveInt(resolved.page) ?? 1;
  const q = (first(resolved.q) ?? "").trim();
  const playerId = (first(resolved.playerId) ?? "").trim() || null;

  // Kick off the player bundle immediately (independent of season resolution).
  const bundlePromise = playerId
    ? getPlayerStatsBundle(playerId, pos)
    : Promise.resolve(null);

  const seasons = await getAnalysisSeasons();
  const season =
    requestedSeason !== null && seasons.includes(requestedSeason)
      ? requestedSeason
      : seasons[0] ?? new Date().getFullYear();

  const [rankings, bundle] = await Promise.all([
    getPlayerRankings({ pos, season, q: q || undefined, page }),
    bundlePromise,
  ]);

  return (
    <div className="w-full max-w-[1800px] mx-auto pr-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      <PositionToggleHeader activePos={pos} season={season} />

      <BroadcastLoader>
        <div className="flex flex-row gap-8 items-start w-full">
          {/* Left 25%: Player Rank */}
          <div className="flex-[1] min-w-0">
            <PlayerRankCard
              pos={pos}
              season={season}
              seasons={seasons}
              q={q}
              rankings={rankings}
              selectedPlayerId={playerId}
            />
          </div>

          {/* Right 75%: Player detail */}
          <div className="flex-[3] min-w-0 flex flex-col gap-8">
            {!playerId ? (
              <PlayerEmptyState message="Select a player to view their stats" />
            ) : !bundle ? (
              <PlayerEmptyState message="Player not found for this position" />
            ) : (
              <PlayerDetailWorkspace
                key={`detail-${pos}-${bundle.profile.playerId}`}
                pos={pos}
                bundle={bundle}
              />
            )}
          </div>
        </div>
      </BroadcastLoader>
    </div>
  );
}
