import type { BlockQuiltError } from "../errors";

/**
 * Default fallback for blocks that could not be rendered. Only shown when dev
 * warnings are enabled (development by default); in production it renders
 * nothing, so end users never see validation noise.
 */
export function DefaultFallback({ error }: { error: BlockQuiltError }) {
  return (
    <div
      role="note"
      data-blockquilt-fallback={error.code}
      className="rounded-bq border border-dashed border-bq-warning bg-bq-warning-bg px-3 py-2 font-mono text-xs text-bq-warning"
    >
      <strong className="font-semibold">blockquilt dev warning · {error.code}</strong>
      <span className="block break-words">
        {error.path}: {error.message}
      </span>
    </div>
  );
}
