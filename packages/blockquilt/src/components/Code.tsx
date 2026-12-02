import { useEffect, useId, useRef, useState } from "react";
import type { CodeBlock } from "../schema/blocks";
import { buttonClasses } from "./Button";
import { cx, focusRing, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders a `code` block as plain text in a scrollable `<pre>`, with a copy
 * button. Nothing is highlighted, parsed or executed: the code is a React
 * text node like any other model string.
 *
 * Accessibility: the region is named by the title or language, it can be
 * focused to scroll with the keyboard, and copying is announced politely.
 */
export function BlockCode({ block, className }: BlockComponentProps<CodeBlock>) {
  const labelId = useId();
  const [copied, setCopied] = useState<"" | "Copied" | "Copy failed">("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const name = block.title ?? (block.language ? `${block.language} code` : "Code");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(block.code);
      setCopied("Copied");
    } catch {
      setCopied("Copy failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 2_000);
  };

  return (
    <figure
      data-blockquilt-block="code"
      data-blockquilt-id={block.id}
      aria-labelledby={labelId}
      className={cx(surface, "overflow-hidden", className)}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b border-bq-border bg-bq-surface-muted px-4 py-2">
        <span id={labelId} className="truncate font-mono text-xs text-bq-fg-muted">
          {name}
        </span>
        <span className="flex items-center gap-2">
          <span role="status" aria-live="polite" className="text-xs text-bq-fg-muted">
            {copied}
          </span>
          <button
            type="button"
            onClick={copy}
            className={cx(buttonClasses("ghost"), "px-2 py-1 text-xs")}
          >
            Copy<span className="sr-only"> {name}</span>
          </button>
        </span>
      </figcaption>
      {/* Focusable so keyboard users can scroll long lines (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region */}
      <pre tabIndex={0} className={cx("overflow-x-auto p-4", focusRing)}>
        <code className="font-mono text-sm leading-relaxed text-bq-fg">{block.code}</code>
      </pre>
    </figure>
  );
}
