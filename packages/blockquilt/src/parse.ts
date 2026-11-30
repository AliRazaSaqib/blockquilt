import { createError, summarizeIssues, toIssues, type BlockQuiltError } from "./errors";
import {
  BLOCKQUILT_VERSION,
  createDocumentSchema,
  type BlockQuiltDocument,
  type DocumentLimits,
} from "./schema/document";
import { LIMITS } from "./schema/limits";
import { guardInput } from "./security/guard";

export interface ParseOptions extends DocumentLimits {
  /** Maximum length of a JSON string input. Default 512,000 characters. */
  maxInputLength?: number;
}

export type ParseResult =
  | { success: true; data: BlockQuiltDocument; warnings: string[] }
  | { success: false; error: BlockQuiltError; warnings: string[] };

export type PreparedInput =
  | { ok: true; blocks: unknown[]; warnings: string[] }
  | { ok: false; error: BlockQuiltError; warnings: string[] };

/**
 * Normalizes any accepted input shape into a sanitized raw block array,
 * without validating individual blocks. Accepted shapes:
 *
 * - a JSON string of any shape below
 * - a document: `{ "version": "1", "blocks": [...] }` (version optional)
 * - an array of blocks
 * - a single block object (anything with a string `type`)
 *
 * Shared by `parseBlocks` (strict) and the renderer (per-block tolerant).
 */
export function prepareInput(input: unknown, options: ParseOptions = {}): PreparedInput {
  let value = input;

  if (typeof value === "string") {
    const maxLength = options.maxInputLength ?? LIMITS.maxInputLength;
    if (value.length > maxLength) {
      return fail(
        createError(
          "INPUT_LIMIT",
          `Input is too large (${value.length} > ${maxLength} characters).`,
        ),
      );
    }
    try {
      value = JSON.parse(value);
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "unknown error";
      return fail(createError("INVALID_JSON", `Input is not valid JSON: ${reason}`));
    }
  }

  const guarded = guardInput(value);
  if (!guarded.ok) return fail(createError("INPUT_LIMIT", guarded.error));
  const { warnings } = guarded;
  value = guarded.value;

  if (Array.isArray(value)) return { ok: true, blocks: value, warnings };

  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.blocks)) {
      if (record.version !== undefined && record.version !== BLOCKQUILT_VERSION) {
        return fail(
          createError(
            "UNSUPPORTED_VERSION",
            `Unsupported schema version ${JSON.stringify(record.version)}. This release supports version "${BLOCKQUILT_VERSION}".`,
            { path: "version" },
          ),
          warnings,
        );
      }
      return { ok: true, blocks: record.blocks, warnings };
    }
    if (typeof record.type === "string") return { ok: true, blocks: [record], warnings };
  }

  return fail(
    createError(
      "INVALID_INPUT",
      'Expected a document ({ "version": "1", "blocks": [...] }), an array of blocks, or a single block.',
    ),
    warnings,
  );
}

function fail(error: BlockQuiltError, warnings: string[] = []): PreparedInput {
  return { ok: false, error, warnings };
}

const defaultDocumentSchema = createDocumentSchema();

/**
 * Strictly parses and validates blockquilt input.
 *
 * Never throws. On success, `data` is a fully typed, sanitized document.
 * On failure, `error.issues` lists every problem with a readable path.
 *
 * ```ts
 * const result = parseBlocks(llmOutput);
 * if (result.success) save(result.data);
 * else console.warn(result.error.message);
 * ```
 */
export function parseBlocks(input: unknown, options: ParseOptions = {}): ParseResult {
  const prepared = prepareInput(input, options);
  if (!prepared.ok) return { success: false, error: prepared.error, warnings: prepared.warnings };

  const schema =
    options.maxDepth === undefined && options.maxBlocks === undefined
      ? defaultDocumentSchema
      : createDocumentSchema(options);

  const result = schema.safeParse({ version: BLOCKQUILT_VERSION, blocks: prepared.blocks });
  if (result.success) {
    return { success: true, data: result.data, warnings: prepared.warnings };
  }

  const issues = toIssues(result.error, "");
  return {
    success: false,
    error: createError(
      "INVALID_BLOCK",
      `Invalid blockquilt document. ${issues.length} problem${issues.length === 1 ? "" : "s"}: ${summarizeIssues(issues)}`,
      { issues },
    ),
    warnings: prepared.warnings,
  };
}
