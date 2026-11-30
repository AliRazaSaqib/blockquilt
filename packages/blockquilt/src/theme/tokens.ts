/**
 * Design tokens for blockquilt. This file is the single source of truth:
 * `scripts/build-css.ts` turns it into `theme.css` (Tailwind v4) and
 * `tokens.css` (plain CSS variables), and `test/theme.test.ts` verifies every
 * text/background pair meets WCAG AA contrast.
 *
 * Every token becomes a CSS variable named `--bq-<name>`, e.g. `--bq-primary`.
 */

export const colorTokenNames = [
  "surface",
  "surface-muted",
  "border",
  "input",
  "fg",
  "fg-muted",
  "primary",
  "primary-hover",
  "primary-fg",
  "ring",
  "danger",
  "danger-hover",
  "danger-fg",
  "info",
  "info-bg",
  "success",
  "success-bg",
  "warning",
  "warning-bg",
  "error",
  "error-bg",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const;

export type ColorTokenName = (typeof colorTokenNames)[number];
export type ColorTokens = Record<ColorTokenName, string>;

export const lightTokens: ColorTokens = {
  surface: "#ffffff",
  "surface-muted": "#f4f4f5",
  border: "#e4e4e7",
  input: "#71717a",
  fg: "#18181b",
  "fg-muted": "#52525b",
  primary: "#4f46e5",
  "primary-hover": "#4338ca",
  "primary-fg": "#ffffff",
  ring: "#4f46e5",
  danger: "#dc2626",
  "danger-hover": "#b91c1c",
  "danger-fg": "#ffffff",
  info: "#1e40af",
  "info-bg": "#eff6ff",
  success: "#166534",
  "success-bg": "#f0fdf4",
  warning: "#854d0e",
  "warning-bg": "#fefce8",
  error: "#991b1b",
  "error-bg": "#fef2f2",
  "chart-1": "#4f46e5",
  "chart-2": "#0891b2",
  "chart-3": "#d97706",
  "chart-4": "#db2777",
  "chart-5": "#16a34a",
};

export const darkTokens: ColorTokens = {
  surface: "#18181b",
  "surface-muted": "#27272a",
  border: "#3f3f46",
  input: "#a1a1aa",
  fg: "#fafafa",
  "fg-muted": "#a1a1aa",
  primary: "#818cf8",
  "primary-hover": "#a5b4fc",
  "primary-fg": "#1e1b4b",
  ring: "#a5b4fc",
  danger: "#f87171",
  "danger-hover": "#fca5a5",
  "danger-fg": "#450a0a",
  info: "#93c5fd",
  "info-bg": "#172554",
  success: "#86efac",
  "success-bg": "#052e16",
  warning: "#fde047",
  "warning-bg": "#422006",
  error: "#fca5a5",
  "error-bg": "#450a0a",
  "chart-1": "#818cf8",
  "chart-2": "#22d3ee",
  "chart-3": "#fbbf24",
  "chart-4": "#f472b6",
  "chart-5": "#4ade80",
};

/** Non-color tokens. These do not change between light and dark mode. */
export const shapeTokens = {
  radius: "0.75rem",
  "radius-sm": "0.375rem",
} as const;

/** Text/background pairs that must meet WCAG AA for normal text (4.5:1). */
export const textContrastPairs: Array<[ColorTokenName, ColorTokenName]> = [
  ["fg", "surface"],
  ["fg", "surface-muted"],
  ["fg-muted", "surface"],
  ["fg-muted", "surface-muted"],
  ["primary-fg", "primary"],
  ["primary-fg", "primary-hover"],
  ["danger-fg", "danger"],
  ["danger-fg", "danger-hover"],
  ["info", "info-bg"],
  ["success", "success-bg"],
  ["warning", "warning-bg"],
  ["error", "error-bg"],
  ["primary", "surface"],
];

/** Non-text UI pairs that must meet WCAG 1.4.11 (3:1). */
export const uiContrastPairs: Array<[ColorTokenName, ColorTokenName]> = [
  ["input", "surface"],
  ["ring", "surface"],
  ["chart-1", "surface"],
  ["chart-2", "surface"],
  ["chart-3", "surface"],
  ["chart-4", "surface"],
  ["chart-5", "surface"],
];
