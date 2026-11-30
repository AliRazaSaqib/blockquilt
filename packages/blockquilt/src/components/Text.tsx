import type { TextBlock } from "../schema/blocks";
import { renderInline } from "../markdown/inline";
import { cx } from "./styles";
import type { BlockComponentProps } from "./types";

const headingSizes: Record<number, string> = {
  1: "text-3xl font-bold tracking-tight",
  2: "text-2xl font-semibold tracking-tight",
  3: "text-xl font-semibold",
  4: "text-lg font-semibold",
  5: "text-base font-semibold",
  6: "text-sm font-semibold uppercase tracking-wide",
};

/** Renders a `text` block as a paragraph, heading or caption. */
export function BlockText({ block, className }: BlockComponentProps<TextBlock>) {
  const content = renderInline(block.content, block.format);
  const data = { "data-blockquilt-block": "text", "data-blockquilt-id": block.id };

  if (block.variant === "heading") {
    const level = Math.min(6, Math.max(1, block.level ?? 2));
    const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
    return (
      <Tag {...data} className={cx("text-bq-fg", headingSizes[level], className)}>
        {content}
      </Tag>
    );
  }

  return (
    <p
      {...data}
      className={cx(
        "whitespace-pre-line",
        block.variant === "caption" ? "text-sm text-bq-fg-muted" : "text-base leading-7 text-bq-fg",
        className,
      )}
    >
      {content}
    </p>
  );
}
