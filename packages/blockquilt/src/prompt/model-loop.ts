import type { BlockQuiltAction } from "../components/types";
import type { BlockQuiltError } from "../errors";

export interface ToModelMessageOptions {
  /** Maximum length of the message. Longer data is cut. Default 4,000 characters. */
  maxLength?: number;
}

/**
 * Describes a button click or form submit as a plain-language message you can
 * send back to the model as the next user turn, so the conversation continues
 * from what the user did in the generated UI.
 *
 * ```ts
 * <BlockQuilt
 *   blocks={blocks}
 *   onAction={(action) => sendToModel(toModelMessage(action))}
 * />
 * // "The user clicked "Choose Pro" (action "choose-plan") with data {"plan":"pro"}."
 * ```
 *
 * Only call this for actions you want the model to handle; your app still
 * decides what each `actionId` does. The values come from the UI (form input
 * typed by the user, or button data written by the model), so treat the
 * model's next reply with the same care as any other model output.
 */
export function toModelMessage(
  action: BlockQuiltAction,
  options: ToModelMessageOptions = {},
): string {
  const maxLength = options.maxLength ?? 4_000;
  const name = action.label
    ? `"${action.label}" (action "${action.actionId}")`
    : `"${action.actionId}"`;
  const hasData = action.payload !== undefined && Object.keys(action.payload).length > 0;
  const data = hasData
    ? JSON.stringify(action.payload, null, action.source === "form" ? 2 : 0)
    : "";

  const message =
    action.source === "form"
      ? `The user submitted the form ${name}${hasData ? ` with these values:\n${data}` : " with no values."}`
      : `The user clicked ${name}${hasData ? ` with data ${data}` : ""}.`;

  return message.length > maxLength ? `${message.slice(0, maxLength - 1)}…` : message;
}

export interface FormatIssuesOptions {
  /** Maximum number of problems listed. Default 10. */
  maxIssues?: number;
}

/**
 * Turns blockquilt errors into a short correction request for the model,
 * for a "validate, then ask the model to fix it" retry loop.
 *
 * ```ts
 * const result = parseBlocks(modelOutput);
 * if (!result.success) {
 *   const retry = await model.reply(formatIssuesForModel(result.error));
 * }
 * ```
 *
 * Accepts one error (from `parseBlocks`) or several (collected from
 * `<BlockQuilt onError>`). The message lists each problem with its path and
 * asks for the complete corrected document.
 */
export function formatIssuesForModel(
  errors: BlockQuiltError | readonly BlockQuiltError[],
  options: FormatIssuesOptions = {},
): string {
  const maxIssues = options.maxIssues ?? 10;
  const list = Array.isArray(errors) ? errors : [errors as BlockQuiltError];

  const problems: string[] = [];
  for (const error of list) {
    if (error.issues.length > 0) {
      for (const issue of error.issues) problems.push(`${issue.path}: ${issue.message}`);
    } else {
      problems.push(error.path === "$" ? error.message : `${error.path}: ${error.message}`);
    }
  }
  const unique = [...new Set(problems)];
  const shown = unique.slice(0, maxIssues).map((problem) => `- ${problem}`);
  if (unique.length > maxIssues) shown.push(`- …and ${unique.length - maxIssues} more`);

  return [
    "Your previous answer could not be fully rendered. Problems:",
    ...shown,
    'Reply with the complete corrected JSON document only ({"version":"1","blocks":[...]}), keeping every block that was already valid.',
  ].join("\n");
}
