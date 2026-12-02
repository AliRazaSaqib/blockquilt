import { useId } from "react";
import type { ProgressBlock } from "../schema/blocks";
import { cx, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders a `progress` block as labelled progress bars. Each bar is a
 * `role="progressbar"` with its value, range and a readable `aria-valuetext`,
 * so screen readers announce "Q4 sales target, $7.2k of $10k" rather than a
 * bare number.
 */
export function BlockProgress({ block, className }: BlockComponentProps<ProgressBlock>) {
  const baseId = useId();
  return (
    <div
      data-blockquilt-block="progress"
      data-blockquilt-id={block.id}
      className={cx(surface, "flex flex-col gap-4 p-4", className)}
    >
      {block.title && <p className="text-base font-semibold">{block.title}</p>}
      {block.items.map((item, index) => {
        const max = item.max ?? 100;
        const value = Math.min(item.value, max);
        const percent = Math.round((value / max) * 100);
        const text = item.valueLabel ?? `${percent}%`;
        const labelId = `${baseId}-${index}`;
        return (
          <div key={index} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span id={labelId} className="text-bq-fg">
                {item.label}
              </span>
              <span aria-hidden="true" className="font-medium tabular-nums text-bq-fg-muted">
                {text}
              </span>
            </div>
            <div
              role="progressbar"
              aria-labelledby={labelId}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={value}
              aria-valuetext={text}
              className="h-2 overflow-hidden rounded-full bg-bq-surface-muted"
            >
              <div
                className={cx(
                  "h-full rounded-full",
                  percent >= 100 ? "bg-bq-success" : "bg-bq-primary",
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
