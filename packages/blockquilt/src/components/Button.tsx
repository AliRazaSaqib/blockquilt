import type { ButtonBlock } from "../schema/blocks";
import { cx, focusRing } from "./styles";
import type { BlockComponentProps } from "./types";

export type ButtonVariant = NonNullable<ButtonBlock["variant"]>;

const variants: Record<ButtonVariant, string> = {
  primary: "bg-bq-primary text-bq-primary-fg hover:bg-bq-primary-hover",
  secondary: "border border-bq-border bg-bq-surface text-bq-fg hover:bg-bq-surface-muted",
  ghost: "text-bq-fg hover:bg-bq-surface-muted",
  danger: "bg-bq-danger text-bq-danger-fg hover:bg-bq-danger-hover",
};

/** Shared button classes (also used for form submit buttons). */
export function buttonClasses(variant: ButtonVariant = "primary"): string {
  return cx(
    "inline-flex min-h-9 items-center justify-center gap-2 rounded-bq-sm px-4 py-2 text-sm font-medium transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50",
    focusRing,
    variants[variant],
  );
}

/**
 * Renders a `button` block. Clicking emits `{ actionId, payload }` to the
 * host's `onAction`; the button itself has no behavior.
 */
export function BlockButton({ block, className, emitAction }: BlockComponentProps<ButtonBlock>) {
  return (
    <button
      type="button"
      data-blockquilt-block="button"
      data-blockquilt-id={block.id}
      data-blockquilt-action={block.actionId}
      disabled={block.disabled}
      className={cx(buttonClasses(block.variant), "self-start", className)}
      onClick={() =>
        emitAction?.({
          actionId: block.actionId,
          source: "button",
          payload: block.payload,
          blockId: block.id,
          label: block.label,
        })
      }
    >
      {block.label}
    </button>
  );
}
