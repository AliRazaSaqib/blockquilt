import { useId } from "react";
import type { CardBlock } from "../schema/blocks";
import { BlockButton } from "./Button";
import { cx, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders a `card` block: a titled region with nested blocks and footer
 * actions. Titled cards are exposed as landmarks-free `<section>`s named by
 * their heading; untitled cards are plain containers.
 */
export function BlockCard({
  block,
  className,
  renderBlocks,
  emitAction,
}: BlockComponentProps<CardBlock>) {
  const titleId = useId();
  const Tag = block.title ? "section" : "div";
  const hasChildren = Boolean(block.children?.length);
  const hasActions = Boolean(block.actions?.length);

  return (
    <Tag
      data-blockquilt-block="card"
      data-blockquilt-id={block.id}
      aria-labelledby={block.title ? titleId : undefined}
      className={cx(surface, "shadow-sm dark:shadow-none", className)}
    >
      <div className="flex flex-col gap-4 p-5">
        {(block.title || block.description) && (
          <header className="space-y-1">
            {block.title && (
              <h3 id={titleId} className="text-lg font-semibold text-bq-fg">
                {block.title}
              </h3>
            )}
            {block.description && <p className="text-sm text-bq-fg-muted">{block.description}</p>}
          </header>
        )}
        {hasChildren && renderBlocks?.(block.children, "children")}
      </div>
      {hasActions && (
        <footer className="flex flex-wrap gap-2 border-t border-bq-border px-5 py-4">
          {block.actions?.map((action, index) => (
            <BlockButton
              key={action.id ?? `${action.actionId}-${index}`}
              block={{ ...action, type: "button" }}
              emitAction={emitAction}
            />
          ))}
        </footer>
      )}
    </Tag>
  );
}
