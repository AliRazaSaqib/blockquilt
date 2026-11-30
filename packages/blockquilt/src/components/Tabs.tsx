import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { TabsBlock } from "../schema/blocks";
import { cx, focusRing } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders a `tabs` block following the WAI-ARIA Tabs pattern: roving
 * tabindex, Arrow/Home/End keys and automatic activation. Inactive panels
 * stay mounted (hidden) so form state inside them is preserved.
 */
export function BlockTabs({ block, className, renderBlocks }: BlockComponentProps<TabsBlock>) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const count = block.tabs.length;
  const current = Math.min(active, count - 1);

  const select = (index: number) => {
    const next = (index + count) % count;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => select(current + 1),
      ArrowLeft: () => select(current - 1),
      Home: () => select(0),
      End: () => select(count - 1),
    };
    const handler = keys[event.key];
    if (handler) {
      event.preventDefault();
      handler();
    }
  };

  return (
    <div
      data-blockquilt-block="tabs"
      data-blockquilt-id={block.id}
      className={cx("text-bq-fg", className)}
    >
      <div
        role="tablist"
        aria-label={block.label ?? "Tabs"}
        className="flex gap-1 overflow-x-auto border-b border-bq-border"
      >
        {block.tabs.map((tab, index) => {
          const selected = index === current;
          return (
            <button
              key={tab.id ?? index}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${index}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              onKeyDown={onKeyDown}
              className={cx(
                "-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors",
                selected
                  ? "border-bq-primary text-bq-fg"
                  : "border-transparent text-bq-fg-muted hover:text-bq-fg",
                focusRing,
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {block.tabs.map((tab, index) => (
        <div
          key={tab.id ?? index}
          role="tabpanel"
          id={`${baseId}-panel-${index}`}
          aria-labelledby={`${baseId}-tab-${index}`}
          hidden={index !== current}
          // WAI-ARIA APG: panels are focusable so keyboard users can reach
          // panel content that has no focusable elements of its own.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={cx("flex flex-col gap-4 pt-4", focusRing)}
        >
          {renderBlocks?.(tab.children, `tabs[${index}].children`)}
        </div>
      ))}
    </div>
  );
}
