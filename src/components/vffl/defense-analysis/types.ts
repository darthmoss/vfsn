import type { InferSelectModel } from "@/app/vffl/current-week/mockData";
import type { vfflVwDefenseAnalysis } from "@/db/schema";

// -----------------------------------------------------------------------------
// Defense Analysis — Shared Data Contract Types (vffl.vw_defense_analysis)
// -----------------------------------------------------------------------------

export type DefenseAnalysisRow = InferSelectModel<typeof vfflVwDefenseAnalysis>;

export type DefenseMetricKey =
  | "total"
  | "qb"
  | "rb"
  | "wr"
  | "te"
  | "k"
  | "dst";

export type PointsDisplayMode = "total" | "avg";

export interface MetricColumnDef {
  key: DefenseMetricKey;
  label: string;
  pvoField: keyof DefenseAnalysisRow;
  fptsTotalField: keyof DefenseAnalysisRow;
  fptsAvgField: keyof DefenseAnalysisRow;
}

export const DEFENSE_METRIC_COLUMNS: readonly MetricColumnDef[] = [
  {
    key: "total",
    label: "Total",
    pvoField: "pvoTotal",
    fptsTotalField: "fptsTotal",
    fptsAvgField: "fptsAvgTotal",
  },
  {
    key: "qb",
    label: "QB",
    pvoField: "pvoQb",
    fptsTotalField: "fptsTotalQb",
    fptsAvgField: "fptsAvgQb",
  },
  {
    key: "rb",
    label: "RB",
    pvoField: "pvoRb",
    fptsTotalField: "fptsTotalRb",
    fptsAvgField: "fptsAvgRb",
  },
  {
    key: "wr",
    label: "WR",
    pvoField: "pvoWr",
    fptsTotalField: "fptsTotalWr",
    fptsAvgField: "fptsAvgWr",
  },
  {
    key: "te",
    label: "TE",
    pvoField: "pvoTe",
    fptsTotalField: "fptsTotalTe",
    fptsAvgField: "fptsAvgTe",
  },
  {
    key: "k",
    label: "K",
    pvoField: "pvoK",
    fptsTotalField: "fptsTotalK",
    fptsAvgField: "fptsAvgK",
  },
  {
    key: "dst",
    label: "D/ST",
    pvoField: "pvoDst",
    fptsTotalField: "fptsTotalDst",
    fptsAvgField: "fptsAvgDst",
  },
] as const;

export function getRowNumericValue(
  row: DefenseAnalysisRow,
  field: keyof DefenseAnalysisRow
): number | null {
  const raw = row[field];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return raw;
}
