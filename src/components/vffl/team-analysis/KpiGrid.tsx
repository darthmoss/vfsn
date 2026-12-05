import type {
  TeamSeasonAnalysisRow,
  TeamWeeklyAnalysisRow,
} from "@/app/vffl/team-analysis/mockData";
import KpiTrendCard from "./KpiTrendCard";
import {
  fmtFpts,
  fmtPct,
  fmtRank,
  fmtRecord,
  ratioToPctNumber,
} from "./theme";

interface KpiGridProps {
  season: TeamSeasonAnalysisRow;
  weekly: TeamWeeklyAnalysisRow[];
  entityKey: string;
}

const pctPoint = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : Number(ratioToPctNumber(v).toFixed(2));

export default function KpiGrid({ season, weekly, entityKey }: KpiGridProps) {
  const divTeamCount = season.divTeamCount ?? 10;
  const ovrTeamCount = season.teamCount ?? 20;

  const sortedWeeks = [...weekly]
    .filter((w) => (w.week ?? 0) > 0)
    .sort((a, b) => (a.week ?? 0) - (b.week ?? 0));

  const h2hPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: w.h2hStanding,
  }));

  const divStandingPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: w.divApStanding,
  }));

  const divWinPctPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: pctPoint(w.wkDivApWinPct),
    median: pctPoint(w.wkDivApMedianWinPct),
  }));

  const ovrStandingPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: w.ovrApStanding,
  }));

  const ovrWinPctPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: pctPoint(w.wkOvrApWinPct),
    median: pctPoint(w.wkOvrApMedianWinPct),
  }));

  const optPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: pctPoint(w.wkOptPct),
    median: pctPoint(w.wkVfflMedianOptPct),
  }));

  const perfPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: pctPoint(w.wkPerfPct),
    median: pctPoint(w.wkVfflMedianPerfPct),
  }));

  const powerPoints = sortedWeeks.map((w) => ({
    week: `W${w.week}`,
    primary: w.stdPowerScore,
    median: w.stdVfflMedianPowerScore,
  }));

  return (
    <section
      aria-label="Team Key Performance Indicators"
      className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-stretch"
    >
      {/* KPI 1: H2H */}
      <KpiTrendCard
        key={`kpi-h2h-${entityKey}`}
        title="H2H"
        currentValue={fmtRank(season.h2hStanding)}
        supportingStats={[
          {
            label: "Record",
            value: fmtRecord(
              season.h2hWins,
              season.h2hLosses,
              season.h2hTies,
              season.h2hRecord
            ),
          },
          { label: "W%", value: fmtPct(season.h2hWinPct) },
        ]}
        modes={[
          {
            key: "standing",
            label: "Standing",
            valueKind: "rank",
            primaryLabel: "H2H Standing",
            maxRank: divTeamCount,
            points: h2hPoints,
          },
        ]}
      />

      {/* KPI 2: DIV */}
      <KpiTrendCard
        key={`kpi-div-${entityKey}`}
        title="DIV"
        currentValue={fmtRank(season.divApStanding)}
        supportingStats={[
          {
            label: "Record",
            value: fmtRecord(
              season.divApWins,
              season.divApLosses,
              season.divApTies,
              season.divApRecord
            ),
          },
          { label: "W%", value: fmtPct(season.divApWinPct) },
        ]}
        modes={[
          {
            key: "standing",
            label: "Standing",
            valueKind: "rank",
            primaryLabel: "DIV Standing",
            maxRank: divTeamCount,
            points: divStandingPoints,
          },
          {
            key: "win-pct",
            label: "Win %",
            valueKind: "pct",
            primaryLabel: "Weekly Win %",
            medianLabel: "Div Median",
            points: divWinPctPoints,
          },
        ]}
      />

      {/* KPI 3: VFFL */}
      <KpiTrendCard
        key={`kpi-vffl-${entityKey}`}
        title="VFFL"
        currentValue={fmtRank(season.ovrApStanding)}
        supportingStats={[
          {
            label: "Record",
            value: fmtRecord(
              season.ovrApWins,
              season.ovrApLosses,
              season.ovrApTies,
              season.ovrApRecord
            ),
          },
          { label: "W%", value: fmtPct(season.ovrApWinPct) },
        ]}
        modes={[
          {
            key: "standing",
            label: "Standing",
            valueKind: "rank",
            primaryLabel: "VFFL Standing",
            maxRank: ovrTeamCount,
            points: ovrStandingPoints,
          },
          {
            key: "win-pct",
            label: "Win %",
            valueKind: "pct",
            primaryLabel: "Weekly Win %",
            medianLabel: "VFFL Median",
            points: ovrWinPctPoints,
          },
        ]}
      />

      {/* KPI 4: Optimization */}
      <KpiTrendCard
        key={`kpi-opt-${entityKey}`}
        title="Optimization"
        currentValue={fmtPct(season.optPct)}
        supportingStats={[
          { label: "Total Actual FPTS", value: fmtFpts(season.totalActualFpts) },
          { label: "Total Optimal FPTS", value: fmtFpts(season.totalOptimalFpts) },
        ]}
        modes={[
          {
            key: "opt-pct",
            label: "Optimization %",
            valueKind: "pct",
            primaryLabel: "Optimization %",
            medianLabel: "VFFL Median",
            points: optPoints,
          },
        ]}
      />

      {/* KPI 5: Performance */}
      <KpiTrendCard
        key={`kpi-perf-${entityKey}`}
        title="Performance"
        currentValue={fmtPct(season.perfPct)}
        supportingStats={[
          { label: "Total Actual FPTS", value: fmtFpts(season.totalActualFpts) },
          { label: "Total Projected FPTS", value: fmtFpts(season.totalProjFpts) },
        ]}
        modes={[
          {
            key: "perf-pct",
            label: "Performance %",
            valueKind: "pct",
            primaryLabel: "Performance %",
            medianLabel: "VFFL Median",
            points: perfPoints,
          },
        ]}
      />

      {/* KPI 6: Power */}
      <KpiTrendCard
        key={`kpi-power-${entityKey}`}
        title="Power"
        currentValue={fmtFpts(season.stdPowerScore)}
        compactSupportingGrid
        supportingStats={[
          { label: "AP W%", value: fmtPct(season.ovrApWinPct) },
          { label: "Actual", value: fmtFpts(season.totalActualFpts) },
          { label: "Opt %", value: fmtPct(season.optPct) },
          { label: "Perf", value: fmtFpts(season.stdPerfVar) },
          { label: "Optimal", value: fmtFpts(season.totalOptimalFpts) },
        ]}
        modes={[
          {
            key: "power-score",
            label: "Power Score",
            valueKind: "score",
            primaryLabel: "Power Score",
            medianLabel: "VFFL Median",
            points: powerPoints,
          },
        ]}
      />
    </section>
  );
}
