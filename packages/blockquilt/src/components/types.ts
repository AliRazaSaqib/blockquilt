import type { ReactNode } from "react";

/**
 * An event emitted by a button click or a form submit. blockquilt never runs
 * code on its own: the host app receives this event and decides what to do.
 */
export interface BlockQuiltAction {
  /** The `actionId` from the block (or the form id for forms). */
  actionId: string;
  /** What produced the action. */
  source: "button" | "form";
  /** Button payload, or the validated form values. */
  payload?: Record<string, unknown>;
  /** The emitting block's `id`, if it has one. */
  blockId?: string;
  /** The form id, for form submits. */
  formId?: string;
  /**
   * What the user saw: the button's label, or the form's title. Lets
   * `toModelMessage` describe the action to a model in plain words.
   */
  label?: string;
}

/** Props received by every block component, built-in or custom. */
export interface BlockComponentProps<B> {
  /** The validated block. */
  block: B;
  /** Extra classes from the host app (never from the model). */
  className?: string;
  /**
   * Renders nested raw blocks through the validating renderer. `pathSuffix`
   * is used in error paths, e.g. `"children"` or `"tabs[0].children"`.
   */
  renderBlocks?: (blocks: readonly unknown[] | undefined, pathSuffix: string) => ReactNode;
  /** Sends an action to the host app's `onAction` / `onSubmit` handlers. */
  emitAction?: (action: BlockQuiltAction) => void;
}
