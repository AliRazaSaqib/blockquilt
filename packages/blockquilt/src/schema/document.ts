import { z } from "zod";
import { BlockSchema, type Block } from "./blocks";
import { LIMITS } from "./limits";
import { measureBlocks } from "./walk";

/** The schema version understood by this release. */
export const BLOCKQUILT_VERSION = "1" as const;

export interface DocumentLimits {
  /** Maximum nesting depth (top-level blocks are depth 1). Default 5. */
  maxDepth?: number;
  /** Maximum total block count at any depth. Default 200. */
  maxBlocks?: number;
}

/** A complete blockquilt document. */
export interface BlockQuiltDocument {
  version: typeof BLOCKQUILT_VERSION;
  blocks: Block[];
}

/**
 * Builds a strict document schema with the given depth and count limits.
 * Use `BlockQuiltDocumentSchema` for the defaults.
 */
export function createDocumentSchema(limits: DocumentLimits = {}): z.ZodType<BlockQuiltDocument> {
  const maxDepth = limits.maxDepth ?? LIMITS.maxDepth;
  const maxBlocks = limits.maxBlocks ?? LIMITS.maxBlocks;

  return z
    .object({
      version: z
        .literal(BLOCKQUILT_VERSION)
        .describe('Schema version. Always "1" for this release.'),
      blocks: z
        .array(BlockSchema)
        .max(maxBlocks, { error: `A document may have at most ${maxBlocks} blocks.` })
        .describe("Blocks rendered top to bottom."),
    })
    .superRefine((doc, ctx) => {
      const stats = measureBlocks(doc.blocks, maxDepth);
      if (stats.tooDeepPath) {
        ctx.addIssue({
          code: "custom",
          path: [],
          message: `Blocks may be nested at most ${maxDepth} levels deep (first offender: ${stats.tooDeepPath}).`,
        });
      }
      if (stats.count > maxBlocks) {
        ctx.addIssue({
          code: "custom",
          path: [],
          message: `A document may have at most ${maxBlocks} blocks in total (found ${stats.count}).`,
        });
      }
    })
    .describe("A blockquilt document: a versioned list of UI blocks.");
}

/** Strict document schema with default limits. */
export const BlockQuiltDocumentSchema = createDocumentSchema();
