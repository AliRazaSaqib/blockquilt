import { useId } from "react";
import { renderInline } from "../markdown/inline";
import type { KeyValueBlock } from "../schema/blocks";
import { cx, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders a `keyvalue` block as a description list (`<dl>`): each label is a
 * `<dt>` and its value a `<dd>`, which screen readers announce as pairs.
 * Booleans are shown as "Yes"/"No".
 */
export function BlockKeyValue({ block, className }: BlockComponentProps<KeyValueBlock>) {
  const titleId = useId();
  return (
    <section
      data-blockquilt-block="keyvalue"
      data-blockquilt-id={block.id}
      aria-labelledby={block.title ? titleId : undefined}
      className={cx(surface, "p-4", className)}
    >
      {block.title && (
        <h3 id={titleId} className="mb-3 text-base font-semibold">
          {block.title}
        </h3>
      )}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[minmax(8rem,max-content)_1fr]">
        {block.items.map((item, index) => (
          <div key={index} className="contents">
            <dt className="text-bq-fg-muted">{item.label}</dt>
            <dd className="mb-2 font-medium text-bq-fg sm:mb-0">
              {typeof item.value === "string"
                ? renderInline(item.value, block.format)
                : typeof item.value === "boolean"
                  ? item.value
                    ? "Yes"
                    : "No"
                  : String(item.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
