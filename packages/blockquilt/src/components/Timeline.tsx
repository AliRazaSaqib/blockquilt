import { useId } from "react";
import type { TimelineBlock, TimelineEvent } from "../schema/blocks";
import { renderInline } from "../markdown/inline";
import { cx } from "./styles";
import type { BlockComponentProps } from "./types";

/** YYYY, YYYY-MM or YYYY-MM-DD: valid `<time datetime>` values. */
const ISO_DATE = /^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/;

type Status = NonNullable<TimelineEvent["status"]>;

const markerStyles: Record<Status | "none", string> = {
  done: "border-bq-primary bg-bq-primary",
  current: "border-bq-primary bg-bq-surface ring-4 ring-bq-ring/25",
  upcoming: "border-bq-border bg-bq-surface",
  none: "border-bq-fg-muted bg-bq-surface",
};

/** Status is also spelled out, so it never relies on the marker color alone. */
const statusWords: Record<Status, string> = {
  done: "Completed",
  current: "Current",
  upcoming: "Upcoming",
};

/**
 * Renders a `timeline` block as an ordered list of dated events. ISO dates are
 * wrapped in `<time>`, and the current event is marked with `aria-current`.
 */
export function BlockTimeline({ block, className }: BlockComponentProps<TimelineBlock>) {
  const titleId = useId();
  return (
    <div
      data-blockquilt-block="timeline"
      data-blockquilt-id={block.id}
      className={cx("flex flex-col gap-3", className)}
    >
      {block.title && (
        <p id={titleId} className="text-base font-semibold text-bq-fg">
          {block.title}
        </p>
      )}
      <ol
        aria-labelledby={block.title ? titleId : undefined}
        className="ml-1.5 border-l-2 border-bq-border"
      >
        {block.events.map((event, index) => (
          <li
            key={index}
            aria-current={event.status === "current" ? "step" : undefined}
            className="relative pb-6 pl-6 last:pb-0"
          >
            <span
              aria-hidden="true"
              className={cx(
                "absolute -left-[0.4375rem] top-1.5 size-3 rounded-full border-2",
                markerStyles[event.status ?? "none"],
              )}
            />
            <p className="text-sm text-bq-fg-muted">
              {ISO_DATE.test(event.date) ? (
                <time dateTime={event.date}>{event.date}</time>
              ) : (
                event.date
              )}
              {event.status && (
                <span
                  className={cx(
                    "ml-2 text-xs font-medium",
                    event.status === "current" ? "text-bq-fg" : "text-bq-fg-muted",
                  )}
                >
                  · {statusWords[event.status]}
                </span>
              )}
            </p>
            <p className="font-semibold text-bq-fg">{event.title}</p>
            {event.description && (
              <p className="mt-1 text-sm leading-6 text-bq-fg-muted">
                {renderInline(event.description, block.format)}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
