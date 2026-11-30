import type { PendingBlock } from "../renderer/BlockQuilt";
import { findJsonStart, parsePartialJson } from "./partial-json";

export interface StreamingBlocksSnapshot {
  /** Blocks whose JSON is fully closed. Safe to validate and render. */
  blocks: unknown[];
  /** The block currently being streamed, if any. */
  pending: PendingBlock | null;
  /** True once the root JSON value is closed. */
  complete: boolean;
  /** Set when the text is not valid JSON (not merely incomplete). */
  error?: string;
}

/**
 * Turns partial model output into the list of *finished* blocks plus info
 * about the block in progress. Works for documents (`{"blocks":[...]}`),
 * bare arrays and single blocks, and tolerates leading prose or code fences.
 *
 * Pure and framework-free, so it also works on the server or outside React.
 */
export function parseStreamingBlocks(text: string): StreamingBlocksSnapshot {
  const start = findJsonStart(text);
  if (start === -1) return { blocks: [], pending: null, complete: false };

  const parsed = parsePartialJson(text.slice(start));
  if (parsed.error) return { blocks: [], pending: null, complete: false, error: parsed.error };

  const root = parsed.value;
  let list: unknown[] | undefined;
  if (Array.isArray(root)) list = root;
  else if (typeof root === "object" && root !== null) {
    const record = root as Record<string, unknown>;
    if (Array.isArray(record.blocks)) list = record.blocks;
    else if (typeof record.type === "string") list = [record]; // a single block
  }

  if (!list) {
    return { blocks: [], pending: parsed.complete ? null : {}, complete: parsed.complete };
  }

  const blocks: unknown[] = [];
  let pending: PendingBlock | null = null;
  const listClosed = parsed.isComplete(list) || (list.length === 1 && list[0] === root);
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index];
    const isObject = typeof item === "object" && item !== null;
    if (isObject && !parsed.isComplete(item)) {
      const type = (item as { type?: unknown }).type;
      pending = typeof type === "string" ? { type } : {};
      break;
    }
    // A trailing primitive in an open array may still be growing ("ab" -> "abc").
    if (!isObject && !listClosed && index === list.length - 1) {
      pending = {};
      break;
    }
    blocks.push(item);
  }

  return { blocks, pending: parsed.complete ? null : pending, complete: parsed.complete };
}
