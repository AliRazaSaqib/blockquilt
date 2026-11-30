/**
 * Returns the nested child block arrays of a raw (unvalidated) block, paired
 * with their path suffix. Knows about containers (card, tabs, accordion).
 */
export function childBlockArrays(block: unknown): Array<{ path: string; blocks: unknown[] }> {
  if (typeof block !== "object" || block === null) return [];
  const record = block as Record<string, unknown>;
  const out: Array<{ path: string; blocks: unknown[] }> = [];

  if (Array.isArray(record.children)) {
    out.push({ path: ".children", blocks: record.children });
  }
  if (record.type === "tabs" && Array.isArray(record.tabs)) {
    record.tabs.forEach((tab, index) => {
      if (typeof tab === "object" && tab !== null) {
        const children = (tab as Record<string, unknown>).children;
        if (Array.isArray(children))
          out.push({ path: `.tabs[${index}].children`, blocks: children });
      }
    });
  }
  if (record.type === "accordion" && Array.isArray(record.items)) {
    record.items.forEach((item, index) => {
      if (typeof item === "object" && item !== null) {
        const children = (item as Record<string, unknown>).children;
        if (Array.isArray(children))
          out.push({ path: `.items[${index}].children`, blocks: children });
      }
    });
  }
  return out;
}

export interface BlockStats {
  /** Total number of blocks at every depth. */
  count: number;
  /** Deepest nesting level found (top level is 1). */
  depth: number;
  /** Path of the first block deeper than `maxDepth`, if any. */
  tooDeepPath?: string;
}

/** Iteratively counts blocks and measures nesting depth. */
export function measureBlocks(
  blocks: readonly unknown[],
  maxDepth: number,
  basePath = "blocks",
): BlockStats {
  const stats: BlockStats = { count: 0, depth: 0 };
  const stack: Array<{ block: unknown; depth: number; path: string }> = [];
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    stack.push({ block: blocks[i], depth: 1, path: `${basePath}[${i}]` });
  }

  while (stack.length > 0) {
    const { block, depth, path } = stack.pop() as (typeof stack)[number];
    stats.count += 1;
    if (depth > stats.depth) stats.depth = depth;
    if (depth > maxDepth && stats.tooDeepPath === undefined) stats.tooDeepPath = path;

    const nested = childBlockArrays(block);
    for (let n = nested.length - 1; n >= 0; n -= 1) {
      const group = nested[n] as { path: string; blocks: unknown[] };
      for (let i = group.blocks.length - 1; i >= 0; i -= 1) {
        stack.push({
          block: group.blocks[i],
          depth: depth + 1,
          path: `${path}${group.path}[${i}]`,
        });
      }
    }
  }
  return stats;
}
