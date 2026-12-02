import { ownValue } from "../own";
import { cx } from "./styles";

/** Approximate heights per block type, to reduce layout shift while streaming. */
const heights: Record<string, string> = {
  text: "h-6",
  alert: "h-16",
  button: "h-9 w-32",
  list: "h-20",
  stats: "h-24",
  table: "h-40",
  chart: "h-64",
  form: "h-64",
  card: "h-40",
  tabs: "h-40",
};

/**
 * Placeholder for a block that is still streaming. Hidden from assistive
 * tech (the container is `aria-busy`), and the pulse animation only runs
 * when the user has not asked for reduced motion.
 */
export function BlockSkeleton({ type, className }: { type?: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-blockquilt-skeleton={type ?? "unknown"}
      className={cx(
        "w-full rounded-bq bg-bq-surface-muted motion-safe:animate-pulse",
        (type && ownValue(heights, type)) || "h-12",
        className,
      )}
    />
  );
}
