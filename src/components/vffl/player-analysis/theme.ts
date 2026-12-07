import type { CSSProperties } from "react";

// -----------------------------------------------------------------------------
// Player Analysis — Zero-Hex CSS Variable Theme Tokens
// -----------------------------------------------------------------------------
// Card internals use --nav-* (synced by ThemeSelector to --vfsn-surface /
// --vfsn-accent-1 / --vfsn-accent-2) so NFL team themes repaint every module.

export const SURFACE = "var(--nav-background, var(--vfsn-surface))";
export const TEXT = "var(--nav-text, var(--vfsn-text))";
export const ACCENT = "var(--nav-highlight, var(--vfsn-accent-1))";
export const BORDER = "var(--vfsn-border)";

export const INSET_BG = "rgba(0, 0, 0, 0.2)";
export const INSET_DEEP_BG = "rgba(0, 0, 0, 0.34)";
/** Lighter inset for missed (injured / bye / DNP) weekly rows so played games stand out. */
export const MISSED_WEEK_BG = "rgba(0, 0, 0, 0.12)";

/** Faint text-tinted wash used for alternating season shading. */
export const SEASON_SHADE =
  "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 6%, transparent)";

/** IMR ±2σ control band fill. */
export const CONTROL_BAND =
  "color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 12%, transparent)";

export const BOUND_STROKE =
  "color-mix(in srgb, var(--nav-text, var(--vfsn-text)) 55%, transparent)";

/** `.config-card` equivalent (globals.css intentionally ships no component classes). */
export const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-colors duration-300";

export const CARD_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  color: TEXT,
};

export const CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
  borderRadius: 10,
  color: TEXT,
  fontSize: 12,
  fontWeight: 700,
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
};

export const CHART_TICK = {
  fill: TEXT,
  fontSize: 11,
  fontWeight: 700,
};

export const FIXED_TABLE_STYLE: CSSProperties = {
  tableLayout: "fixed",
  width: "100%",
};

/** Shared hover rule for custom listbox options. */
export const OPTION_HOVER_CSS = `
  .vfsn-pa-option:hover {
    background-color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
    color: var(--nav-background, var(--vfsn-surface)) !important;
  }
  .vfsn-pa-row:hover {
    background-color: rgba(0, 0, 0, 0.38) !important;
    border-color: var(--nav-highlight, var(--vfsn-accent-1)) !important;
  }
  .vfsn-pa-scroll {
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 65%, transparent) rgba(0, 0, 0, 0.25);
  }
  .vfsn-pa-scroll::-webkit-scrollbar {
    height: 8px;
    width: 8px;
  }
  .vfsn-pa-scroll::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.25);
    border-radius: 9999px;
  }
  .vfsn-pa-scroll::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--nav-highlight, var(--vfsn-accent-1)) 55%, transparent);
    border-radius: 9999px;
    border: 1px solid var(--vfsn-border);
  }
  .vfsn-pa-scroll::-webkit-scrollbar-thumb:hover {
    background: var(--nav-highlight, var(--vfsn-accent-1));
  }
`;

export function fmtFpts(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
