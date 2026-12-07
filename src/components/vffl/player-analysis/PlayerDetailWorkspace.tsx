"use client";

import { useState } from "react";
import type {
  AnalysisPosition,
  PlayerStatsBundle,
  StatMetricMode,
} from "@/lib/vffl/player-analysis-types";
import { PlayerDetailHeader } from "./PlayerDetail";
import PlayerStatsTable from "./PlayerStatsTable";
import WeeklyImrChartCard from "./WeeklyImrChartCard";

interface PlayerDetailWorkspaceProps {
  pos: AnalysisPosition;
  bundle: PlayerStatsBundle;
}

export default function PlayerDetailWorkspace({ pos, bundle }: PlayerDetailWorkspaceProps) {
  const [statMode, setStatMode] = useState<StatMetricMode>("value");

  return (
    <>
      <PlayerDetailHeader
        profile={bundle.profile}
        statMode={statMode}
        onStatModeChange={setStatMode}
      />
      <PlayerStatsTable
        key={`stats-${pos}-${bundle.profile.playerId}`}
        pos={pos}
        bundle={bundle}
        statMode={statMode}
      />
      <WeeklyImrChartCard
        key={`imr-${pos}-${bundle.profile.playerId}`}
        pos={pos}
        weekly={bundle.weekly}
        statMode={statMode}
      />
    </>
  );
}
