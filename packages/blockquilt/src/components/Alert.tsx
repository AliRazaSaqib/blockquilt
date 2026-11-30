import type { AlertBlock } from "../schema/blocks";
import { cx } from "./styles";
import type { BlockComponentProps } from "./types";

type Variant = NonNullable<AlertBlock["variant"]>;

const styles: Record<Variant, string> = {
  info: "border-bq-info bg-bq-info-bg text-bq-info",
  success: "border-bq-success bg-bq-success-bg text-bq-success",
  warning: "border-bq-warning bg-bq-warning-bg text-bq-warning",
  error: "border-bq-error bg-bq-error-bg text-bq-error",
};

/** Screen-reader prefix so the meaning never depends on color alone. */
const prefixes: Record<Variant, string> = {
  info: "Info",
  success: "Success",
  warning: "Warning",
  error: "Error",
};

const icons: Record<Variant, string> = {
  info: "M12 8h.01M11 12h1v4h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
  success: "m8.5 12.5 2.5 2.5 4.5-5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
  warning:
    "M12 9v4m0 3h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  error: "M15 9l-6 6m0-6 6 6M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
};

/**
 * Renders an `alert` block. It is a non-live `note`: model output is
 * announced once by the renderer's live region, not by every alert.
 */
export function BlockAlert({ block, className }: BlockComponentProps<AlertBlock>) {
  const variant = block.variant ?? "info";
  return (
    <div
      role="note"
      data-blockquilt-block="alert"
      data-blockquilt-id={block.id}
      data-blockquilt-variant={variant}
      className={cx("flex gap-3 rounded-bq border-l-4 px-4 py-3", styles[variant], className)}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mt-0.5 size-5 shrink-0"
      >
        <path d={icons[variant]} />
      </svg>
      <div className="space-y-1 text-sm">
        {block.title ? (
          <p className="font-semibold">
            <span className="sr-only">{prefixes[variant]}: </span>
            {block.title}
          </p>
        ) : null}
        <p className="whitespace-pre-line">
          {!block.title && <span className="sr-only">{prefixes[variant]}: </span>}
          {block.message}
        </p>
      </div>
    </div>
  );
}
