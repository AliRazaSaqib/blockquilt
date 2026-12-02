import { Fragment, type ReactNode } from "react";
import { sanitizeUrl } from "../security/url";
import { cx, focusRing } from "../components/styles";

/**
 * Tokens for the tiny inline-markdown subset blockquilt supports:
 *   **bold**   *italic*   `code`   [label](https://url)
 *
 * The parser produces React elements, never an HTML string, so there is no
 * HTML parsing step and nothing to sanitize. Nesting is intentionally not
 * supported. Each quantifier is bounded and uses negated character classes,
 * so the pattern runs in linear time (no ReDoS).
 */
const INLINE_PATTERN =
  /\*\*([^*\n]{1,500})\*\*|`([^`\n]{1,500})`|\[([^\]\n]{1,300})\]\(((?:[^()\s]|\([^()\s]{0,200}\)){1,2048})\)|\*([^*\s](?:[^*\n]{0,498}[^*\s])?)\*/g;

export type InlineToken =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "code"; value: string }
  | { kind: "link"; value: string; href: string | undefined };

/** Splits text into inline tokens. Unsafe link URLs get `href: undefined`. */
export function tokenizeInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  INLINE_PATTERN.lastIndex = 0;

  for (let match = INLINE_PATTERN.exec(input); match; match = INLINE_PATTERN.exec(input)) {
    if (match.index > last) tokens.push({ kind: "text", value: input.slice(last, match.index) });
    const [, bold, code, linkText, linkUrl, italic] = match;
    if (bold !== undefined) tokens.push({ kind: "bold", value: bold });
    else if (code !== undefined) tokens.push({ kind: "code", value: code });
    else if (linkText !== undefined) {
      tokens.push({
        kind: "link",
        value: linkText,
        href: sanitizeUrl(linkUrl),
      });
    } else if (italic !== undefined) tokens.push({ kind: "italic", value: italic });
    last = match.index + match[0].length;
  }

  if (last < input.length) tokens.push({ kind: "text", value: input.slice(last) });
  return tokens;
}

/**
 * Renders a string as React nodes. With `format: "plain"` (the default) the
 * text is returned untouched; React escapes it.
 */
export function renderInline(input: string, format: "plain" | "markdown" = "plain"): ReactNode {
  if (format !== "markdown") return input;
  return tokenizeInline(input).map((token, index) => {
    switch (token.kind) {
      case "text":
        return <Fragment key={index}>{token.value}</Fragment>;
      case "bold":
        return (
          <strong key={index} className="font-semibold">
            {token.value}
          </strong>
        );
      case "italic":
        return <em key={index}>{token.value}</em>;
      case "code":
        return (
          <code
            key={index}
            className="rounded-bq-sm bg-bq-surface-muted px-1 py-0.5 font-mono text-[0.9em]"
          >
            {token.value}
          </code>
        );
      case "link":
        // Unsafe URLs degrade to their visible text, so the content survives
        // but nothing is clickable.
        if (!token.href) return <Fragment key={index}>{token.value}</Fragment>;
        return (
          <a
            key={index}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className={cx(
              "font-medium text-bq-primary underline underline-offset-2 hover:text-bq-primary-hover",
              focusRing,
            )}
          >
            {token.value}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        );
    }
  });
}
