import type { CSSProperties } from "react";
import type {
  CareerRecordAggregation,
  CareerRecordCategory,
  CareerRecordScope,
  CareerRecordWindow,
} from "@/lib/vffl/career-records-types";

export const SURFACE = "var(--nav-background, var(--vfsn-surface))";
export const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
export const TEXT = "var(--nav-text, var(--vfsn-text))";
export const INSET_BG = "rgba(0, 0, 0, 0.2)";
export const INSET_DEEP_BG = "rgba(0, 0, 0, 0.34)";

export const CONFIG_CARD_CLASS =
  "config-card bg-[var(--vfsn-surface)] border border-[var(--vfsn-border)] rounded-[12px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

export const CONFIG_CARD_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  color: TEXT,
};

export const FIXED_TABLE_STYLE: CSSProperties = {
  tableLayout: "fixed",
  width: "100%",
};

export const TH_CLASS =
  "px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.14em] opacity-70 whitespace-nowrap border-b border-[var(--vfsn-border)]";

export const TD_CLASS =
  "px-3 py-2.5 text-xs font-semibold border-b border-[var(--vfsn-border)] align-middle";

export const SCOPE_OPTIONS: {
  id: CareerRecordScope;
  label: string;
  shortLabel: string;
}[] = [
  { id: "vffl", label: "VFFL", shortLabel: "VFFL" },
  { id: "red", label: "Red Division", shortLabel: "Red Division" },
  { id: "black", label: "Black Division", shortLabel: "Black Division" },
];

export const WINDOW_OPTIONS: {
  id: CareerRecordWindow;
  label: string;
}[] = [
  { id: "regular", label: "Regular Season" },
  { id: "full", label: "Full Season" },
];

export type ManagerStatusFilter = "all" | "active";

export const MANAGER_STATUS_OPTIONS: {
  id: ManagerStatusFilter;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
];

export const AGGREGATION_OPTIONS: {
  id: CareerRecordAggregation;
  label: string;
}[] = [
  { id: "total", label: "Total" },
  { id: "avg", label: "Avg / Season" },
];

export const CATEGORY_META: {
  id: CareerRecordCategory;
  label: string;
}[] = [
  { id: "winning", label: "Winning" },
  { id: "scoring", label: "Scoring" },
  { id: "playoffs", label: "Playoffs" },
  { id: "hardware", label: "Hardware" },
  { id: "luck_schedule", label: "Luck & Schedule" },
];

export function shortDivisionLabel(leagueName: string | null | undefined): string {
  if (!leagueName) return "—";
  if (/red/i.test(leagueName)) return "Red";
  if (/black/i.test(leagueName)) return "Black";
  return leagueName;
}
