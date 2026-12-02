import type { AccordionBlock } from "../schema/blocks";
import { cx, focusRing, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders collapsible sections with native disclosure controls. Children
 * stay mounted when a section closes, preserving form state inside it.
 */
export function BlockAccordion({
  block,
  className,
  renderBlocks,
}: BlockComponentProps<AccordionBlock>) {
  return (
    <div
      data-blockquilt-block="accordion"
      data-blockquilt-id={block.id}
      className={cx("space-y-2 text-bq-fg", className)}
    >
      {block.items.map((item, index) => (
        <details key={index} open={item.open} className={surface}>
          <summary
            className={cx("cursor-pointer break-words rounded-bq px-4 py-3 font-medium", focusRing)}
          >
            {item.title}
          </summary>
          <div className="flex flex-col gap-4 border-t border-bq-border p-4">
            {renderBlocks?.(item.children, `items[${index}].children`)}
          </div>
        </details>
      ))}
    </div>
  );
}
