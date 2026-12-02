import { createError, summarizeIssues, toIssues, type BlockQuiltError } from "./errors";
import {
  BLOCKQUILT_VERSION,
  createDocumentSchema,
  type BlockQuiltDocument,
  type DocumentLimits,
} from "./schema/document";
import { LIMITS } from "./schema/limits";
import { guardInput, type GuardResult } from "./security/guard";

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

  if (Array.isArray(value)) return prepareBlocks(value, "$");

  const proto: unknown = typeof value === "object" && value ? Object.getPrototypeOf(value) : 0;
  if (proto === Object.prototype || proto === null) {
    const record = value as Record<string, unknown>;
    if (Object.hasOwn(record, "blocks") && Array.isArray(record.blocks)) {
      const { version } = record;
      if (version !== undefined && version !== BLOCKQUILT_VERSION) {
        const shown = typeof version === "string" ? JSON.stringify(version) : typeof version;
        return fail(
          createError(
            "UNSUPPORTED_VERSION",
            `Unsupported schema version ${shown}. This release supports version "${BLOCKQUILT_VERSION}".`,
            { path: "version" },
          ),
        );
      }
      return prepareBlocks(record.blocks, "$.blocks");
    }
    if (typeof record.type === "string") return prepareBlocks([record]);
  }

  return fail(
    createError(
      "INVALID_INPUT",
      'Expected a document ({ "version": "1", "blocks": [...] }), an array of blocks, or a single block.',
    ),
  );
}

/** Guarded copies of block objects, keyed by the caller's object. */
const blockCache = new WeakMap<object, GuardResult>();

// A block sits two levels below the root of a document (document > blocks > block).
const BLOCK_GUARD = { maxJsonDepth: LIMITS.maxJsonDepth - 2 } as const;

/**
 * Guards each block on its own and caches the clean copy by identity. Blocks
 * that did not change since the last call (e.g. while the streaming hook adds
 * new ones) come back as the same object, so React skips re-validating and
 * re-rendering them.
 */
function prepareBlocks(source: readonly unknown[], base?: string): PreparedInput {
  const maxNodes = LIMITS.maxJsonNodes;
  const blocks: unknown[] = [];
  const warnings: string[] = [];
  // The document object and its array, plus one per block until it is visited.
  let nodes = 2 + source.length;
  for (let index = 0; index < source.length && nodes <= maxNodes; index += 1) {
    const path = base === undefined ? "$" : `${base}[${index}]`;
    const block = source[index];
    let result = typeof block === "object" && block ? blockCache.get(block) : undefined;
    if (!result) {
      result = guardInput(block, BLOCK_GUARD);
      if (typeof block === "object" && block) blockCache.set(block, result);
    }
    // Rewrite the guard's root path ("$") to the block's position.
    const relocate = (message: string) => message.replace("$", () => path);
    if (!result.ok) return fail(createError("INPUT_LIMIT", relocate(result.error)));
    nodes += result.nodes - 1;
    for (const warning of result.warnings) warnings.push(relocate(warning));
    // Values the guard removes (functions, undefined, ...) leave no hole.
    if (result.value !== undefined) blocks.push(result.value);
  }
  if (nodes > maxNodes) {
    return fail(
      createError("INPUT_LIMIT", `Input is too large (more than ${maxNodes} JSON values).`),
    );
  }
  return { ok: true, blocks, warnings };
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
