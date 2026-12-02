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
  let start = findJsonStart(text);
  if (start === -1) return { blocks: [], pending: null, complete: false };

  let parsed = parsePartialJson(text.slice(start));
  // Prose can still look like JSON ({"quote"}); if the first candidate is not
  // valid JSON and yielded nothing, try a few later starting points.
  for (let attempt = 0; parsed.error && parsed.value === undefined && attempt < 3; attempt += 1) {
    const next = findJsonStart(text, start + 1);
    if (next === -1) break;
    start = next;
    parsed = parsePartialJson(text.slice(start));
  }

  const root = parsed.value;
  let list: unknown[] | undefined;
  if (Array.isArray(root)) list = root;
  else if (typeof root === "object" && root !== null) {
    const record = root as Record<string, unknown>;
    if (Array.isArray(record.blocks)) list = record.blocks;
    else if (typeof record.type === "string") list = [record]; // a single block
  }

  const { complete, error } = parsed;
  if (!list) {
    return { blocks: [], pending: complete || error ? null : {}, complete, error };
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

  // After a syntax error, blocks finished before it are kept; nothing is pending.
  return { blocks, pending: complete || error ? null : pending, complete, error };
}
