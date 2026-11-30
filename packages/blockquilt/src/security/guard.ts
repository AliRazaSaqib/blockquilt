import { LIMITS } from "../schema/limits";

/** Keys that are always dropped because they can alter object prototypes. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

export interface GuardOptions {
  maxJsonDepth?: number;
  maxJsonNodes?: number;
}

export type GuardResult =
  { ok: true; value: unknown; warnings: string[] } | { ok: false; error: string };

interface Frame {
  source: unknown;
  assign: (value: unknown) => void;
  depth: number;
  path: string;
}

/**
 * Structural pre-check that runs before schema validation.
 *
 * Produces a clean deep copy of the input made only of plain objects, arrays,
 * strings, finite numbers, booleans and null. Along the way it:
 * - drops prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * - drops functions, symbols, class instances, `undefined`, NaN and Infinity
 * - rejects cycles, excessive nesting and excessive size
 *
 * The walk is iterative (explicit stack), so hostile 100k-deep payloads cannot
 * overflow the call stack.
 */
export function guardInput(input: unknown, options: GuardOptions = {}): GuardResult {
  const maxDepth = options.maxJsonDepth ?? LIMITS.maxJsonDepth;
  const maxNodes = options.maxJsonNodes ?? LIMITS.maxJsonNodes;
  const warnings: string[] = [];
  const seen = new WeakSet<object>();

  let result: unknown = undefined;
  let nodes = 0;
  const stack: Frame[] = [{ source: input, assign: (v) => (result = v), depth: 0, path: "$" }];

  while (stack.length > 0) {
    const frame = stack.pop() as Frame;
    const { source, depth, path } = frame;

    nodes += 1;
    if (nodes > maxNodes) {
      return { ok: false, error: `Input is too large (more than ${maxNodes} JSON values).` };
    }

    if (source === null || typeof source === "string" || typeof source === "boolean") {
      frame.assign(source);
      continue;
    }
    if (typeof source === "number") {
      if (Number.isFinite(source)) frame.assign(source);
      else warnings.push(`${path}: non-finite number removed`);
      continue;
    }
    if (typeof source !== "object") {
      // undefined, function, symbol, bigint: not representable in JSON.
      if (source !== undefined) warnings.push(`${path}: unsupported ${typeof source} removed`);
      continue;
    }

    if (depth >= maxDepth) {
      return { ok: false, error: `Input is nested too deeply (more than ${maxDepth} levels).` };
    }
    if (seen.has(source)) {
      return { ok: false, error: `Input contains a circular reference at ${path}.` };
    }
    seen.add(source);

    if (Array.isArray(source)) {
      const copy: unknown[] = [];
      frame.assign(copy);
      // Push in reverse so items are processed in order (keeps warnings ordered).
      for (let i = source.length - 1; i >= 0; i -= 1) {
        const index = i;
        stack.push({
          source: source[index],
          assign: (v) => (copy[index] = v),
          depth: depth + 1,
          path: `${path}[${index}]`,
        });
      }
      continue;
    }

    const proto: unknown = Object.getPrototypeOf(source);
    if (proto !== Object.prototype && proto !== null) {
      warnings.push(`${path}: non-plain object removed`);
      continue;
    }

    const copy: Record<string, unknown> = {};
    frame.assign(copy);
    const keys = Object.keys(source);
    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const key = keys[i] as string;
      if (DANGEROUS_KEYS.has(key)) {
        warnings.push(`${path}.${key}: dangerous key removed`);
        continue;
      }
      stack.push({
        source: (source as Record<string, unknown>)[key],
        assign: (v) => {
          // defineProperty never triggers the __proto__ setter, even if a
          // future change lets such a key through.
          Object.defineProperty(copy, key, {
            value: v,
            enumerable: true,
            writable: true,
            configurable: true,
          });
        },
        depth: depth + 1,
        path: `${path}.${key}`,
      });
    }
  }

  // Arrays may have holes where unsupported values were dropped; compact them.
  return { ok: true, value: compactArrays(result), warnings };
}

/** Removes holes left in arrays by dropped values (iteratively). */
function compactArrays(root: unknown): unknown {
  if (typeof root !== "object" || root === null) return root;
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      let write = 0;
      for (let read = 0; read < node.length; read += 1) {
        if (read in node) node[write++] = node[read];
      }
      node.length = write;
      for (const item of node) if (typeof item === "object" && item !== null) stack.push(item);
    } else if (typeof node === "object" && node !== null) {
      for (const value of Object.values(node)) {
        if (typeof value === "object" && value !== null) stack.push(value);
      }
    }
  }
  return root;
}
