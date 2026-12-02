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
  | {
      ok: true;
      value: unknown;
      warnings: string[];
      /** Number of JSON values visited (counts toward `maxJsonNodes`). */
      nodes: number;
    }
  | { ok: false; error: string };

/** The chain of objects from the root to the current value, used for cycle detection. */
interface Ancestor {
  node: object;
  parent: Ancestor | null;
}

interface Frame {
  source: unknown;
  assign: (value: unknown) => void;
  depth: number;
  path: string;
  ancestors: Ancestor | null;
}

function isAncestor(chain: Ancestor | null, node: object): boolean {
  for (let link = chain; link !== null; link = link.parent) if (link.node === node) return true;
  return false;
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
 * The same object may appear several times (for example one chart point reused
 * in two series); only true cycles, where an object contains itself, are
 * rejected. Repeated objects still count toward `maxJsonNodes` every time.
 *
 * The walk is iterative (explicit stack), so hostile 100k-deep payloads cannot
 * overflow the call stack.
 */
export function guardInput(input: unknown, options: GuardOptions = {}): GuardResult {
  const maxDepth = options.maxJsonDepth ?? LIMITS.maxJsonDepth;
  const maxNodes = options.maxJsonNodes ?? LIMITS.maxJsonNodes;
  const warnings: string[] = [];
  const tooLarge = {
    ok: false,
    error: `Input is too large (more than ${maxNodes} JSON values).`,
  } as const;

  let result: unknown = undefined;
  let nodes = 0;
  // Values queued but not yet visited, so oversized arrays/objects are rejected
  // before their children are queued (a sparse `new Array(1e9)` must not hang).
  let queued = 1;
  const stack: Frame[] = [
    { source: input, assign: (v) => (result = v), depth: 0, path: "$", ancestors: null },
  ];

  while (stack.length > 0) {
    const frame = stack.pop() as Frame;
    const { source, depth, path } = frame;

    nodes += 1;
    queued -= 1;
    if (nodes > maxNodes) return tooLarge;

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
    if (isAncestor(frame.ancestors, source)) {
      return { ok: false, error: `Input contains a circular reference at ${path}.` };
    }
    const ancestors: Ancestor = { node: source, parent: frame.ancestors };

    if (Array.isArray(source)) {
      queued += source.length;
      if (nodes + queued > maxNodes) return tooLarge;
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
          ancestors,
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
    queued += keys.length;
    if (nodes + queued > maxNodes) return tooLarge;
    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const key = keys[i] as string;
      if (DANGEROUS_KEYS.has(key)) {
        warnings.push(`${path}.${key}: dangerous key removed`);
        queued -= 1;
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
        ancestors,
      });
    }
  }

  // Arrays may have holes where unsupported values were dropped; compact them.
  return { ok: true, value: compactArrays(result), warnings, nodes };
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
