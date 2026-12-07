import type { CSSProperties } from "react";

// -----------------------------------------------------------------------------
// Defense Analysis — Zero-Hex CSS Variable Theme Tokens
// -----------------------------------------------------------------------------

export const SURFACE = "var(--nav-background, var(--vfsn-surface))";
export const TEXT = "var(--nav-text, var(--vfsn-text))";
export const ACCENT = "var(--nav-highlight, var(--vfsn-accent-1))";
export const BORDER = "var(--vfsn-border)";

export const INSET_BG = "rgba(0, 0, 0, 0.2)";
export const INSET_DEEP_BG = "rgba(0, 0, 0, 0.34)";
export const ROW_HOVER_BG =
  "color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 12%, transparent)";

/** `.config-card` broadcast shell (zero-hex, dynamic theme synced). */
export const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-colors duration-300";

export const CARD_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  color: TEXT,
};

export const FIXED_TABLE_STYLE: CSSProperties = {
  tableLayout: "fixed",
  width: "100%",
};

export const OPTION_HOVER_CSS = `
  .vfsn-da-option:hover {
    background-color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
    color: var(--nav-background, var(--vfsn-surface)) !important;
  }
  .vfsn-da-sort-btn:hover {
    color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
  }
`;

/** Signed 2-decimal PVO formatter (e.g., -3.42, +1.85, 0.00). */
export function fmtSignedPvo(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const rounded = Math.abs(val) < 0.005 ? 0 : val;
  const formatted = Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (rounded > 0) return `+${formatted}`;
  if (rounded < 0) return `-${formatted}`;
  return formatted;
}

/** 2-decimal FPTS formatter with comma separators for 1,000+ totals. */
export function fmtFpts(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
