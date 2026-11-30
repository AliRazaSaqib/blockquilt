import type { ListBlock } from "../schema/blocks";
import { renderInline } from "../markdown/inline";
import { cx } from "./styles";
import type { BlockComponentProps } from "./types";

/** Renders a `list` block as a semantic `<ul>` or `<ol>`. */
export function BlockList({ block, className }: BlockComponentProps<ListBlock>) {
  const Tag = block.ordered ? "ol" : "ul";
  return (
    <Tag
      data-blockquilt-block="list"
      data-blockquilt-id={block.id}
      className={cx(
        "space-y-1 pl-6 text-base leading-7 text-bq-fg",
        block.ordered ? "list-decimal" : "list-disc",
        className,
      )}
    >
      {block.items.map((item, index) => (
        <li key={index}>{renderInline(item, block.format)}</li>
      ))}
    </Tag>
  );
}
