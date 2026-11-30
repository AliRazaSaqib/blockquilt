/** Joins truthy class names. Tiny replacement for clsx. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Visible keyboard focus ring. Uses `outline` (not box-shadow) so it survives
 * Windows High Contrast / forced-colors mode.
 */
export const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bq-ring";

/** Hides content visually while keeping it available to screen readers. */
export const srOnly = "sr-only";

/** Base surface used by card-like blocks. */
export const surface = "rounded-bq border border-bq-border bg-bq-surface text-bq-fg";
