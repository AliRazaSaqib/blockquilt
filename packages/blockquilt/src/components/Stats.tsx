import type { StatsBlock } from "../schema/blocks";
import { cx, surface } from "./styles";
import type { BlockComponentProps } from "./types";

const trendStyles = {
  up: "text-bq-success",
  down: "text-bq-error",
  neutral: "text-bq-fg-muted",
} as const;

const trendArrows = { up: "↑", down: "↓", neutral: "→" } as const;
const trendWords = { up: "Increased", down: "Decreased", neutral: "Unchanged" } as const;

/** Renders a `stats` block as a description list of metrics. */
export function BlockStats({ block, className }: BlockComponentProps<StatsBlock>) {
  return (
    <dl
      data-blockquilt-block="stats"
      data-blockquilt-id={block.id}
      className={cx("grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3", className)}
    >
      {block.items.map((item, index) => {
        const trend = item.trend ?? "neutral";
        return (
          <div key={index} className={cx(surface, "flex flex-col gap-1 p-4")}>
            <dt className="text-sm text-bq-fg-muted">{item.label}</dt>
            <dd className="text-2xl font-semibold tracking-tight">{String(item.value)}</dd>
            {(item.change || item.trend) && (
              <dd className={cx("text-sm font-medium", trendStyles[trend])}>
                <span aria-hidden="true">{trendArrows[trend]} </span>
                <span className="sr-only">{trendWords[trend]}: </span>
                {item.change}
              </dd>
            )}
            {item.description && <dd className="text-xs text-bq-fg-muted">{item.description}</dd>}
          </div>
        );
      })}
    </dl>
  );
}
