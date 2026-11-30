import type { z } from "zod";

/** Machine-readable error categories reported by parseBlocks and the renderer. */
export type BlockQuiltErrorCode =
  /** The input string was not valid JSON. */
  | "INVALID_JSON"
  /** The input exceeded a structural limit (size, nesting, cycles). */
  | "INPUT_LIMIT"
  /** The top-level value was not a document, block array or block. */
  | "INVALID_INPUT"
  /** The document declares a schema version this release does not support. */
  | "UNSUPPORTED_VERSION"
  /** A block's `type` is not registered. */
  | "UNKNOWN_BLOCK"
  /** A block failed schema validation. */
  | "INVALID_BLOCK"
  /** A block is nested deeper than `maxDepth`. */
  | "MAX_DEPTH"
  /** The document has more blocks than `maxBlocks`. */
  | "MAX_BLOCKS"
  /** A block component threw while rendering. */
  | "RENDER_ERROR";

export interface BlockQuiltIssue {
  /** Location in the document, e.g. `blocks[0].children[2].title`. */
  path: string;
  message: string;
}

export interface BlockQuiltError {
  code: BlockQuiltErrorCode;
  /** Human-readable summary, safe to log or show to developers. */
  message: string;
  /** Location of the failing block or value. `$` is the document root. */
  path: string;
  /** The offending block's `type`, when known. */
  blockType?: string;
  /** Individual validation problems, when there are several. */
  issues: BlockQuiltIssue[];
  /** Original exception for RENDER_ERROR. */
  cause?: unknown;
}

/** Formats a path array as `blocks[0].children[1].title`. */
export function formatPath(base: string, path: ReadonlyArray<PropertyKey>): string {
  let out = base;
  for (const segment of path) {
    if (typeof segment === "number") out += `[${segment}]`;
    else out += out === "" ? String(segment) : `.${String(segment)}`;
  }
  return out === "" ? "$" : out;
}

/** Converts Zod issues to readable blockquilt issues rooted at `basePath`. */
export function toIssues(error: z.ZodError, basePath: string): BlockQuiltIssue[] {
  return error.issues.map((issue) => ({
    path: formatPath(basePath, issue.path),
    message: issue.message,
  }));
}

/** Joins issues into a single readable message. */
export function summarizeIssues(issues: BlockQuiltIssue[], max = 5): string {
  const lines = issues.slice(0, max).map((issue) => `${issue.path}: ${issue.message}`);
  if (issues.length > max) lines.push(`…and ${issues.length - max} more`);
  return lines.join("; ");
}

export function createError(
  code: BlockQuiltErrorCode,
  message: string,
  extra: Partial<Omit<BlockQuiltError, "code" | "message">> = {},
): BlockQuiltError {
  return { code, message, path: extra.path ?? "$", issues: extra.issues ?? [], ...extra };
}
