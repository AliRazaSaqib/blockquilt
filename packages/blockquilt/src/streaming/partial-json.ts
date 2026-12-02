/**
 * A tolerant parser for incomplete JSON, as produced token by token by an LLM.
 *
 * `parsePartialJson('{"blocks":[{"type":"text","content":"Hel')` returns
 * `{ blocks: [{ type: "text", content: "Hel" }] }` plus completeness info:
 * every object/array that was actually closed is recorded, so callers can
 * render only values that will not change any more.
 *
 * Rules for the cut-off point:
 * - unterminated strings are returned as-is (partial text)
 * - partial numbers that are not yet valid (`-`, `1.`, `1e`) are dropped
 * - partial literals (`tr`, `nul`) are dropped
 * - a key without a value is dropped
 *
 * The parser is linear time, has a nesting limit (no stack overflow on
 * hostile input) and never throws.
 */

export interface PartialJsonResult {
  /** Best-effort value parsed so far (`undefined` if nothing usable yet). */
  value: unknown;
  /** True when the root value is fully closed. */
  complete: boolean;
  /** True if this object/array (from `value`) was closed in the input. */
  isComplete: (node: unknown) => boolean;
  /** Set when the input is not valid JSON (as opposed to merely incomplete). */
  error?: string;
}

export interface PartialJsonOptions {
  /** Maximum nesting depth. Default 64. */
  maxDepth?: number;
}

const INCOMPLETE = Symbol("incomplete");
type Parsed = unknown | typeof INCOMPLETE;

class SyntaxErrorAt extends Error {
  constructor(
    message: string,
    readonly position: number,
  ) {
    super(`${message} at position ${position}`);
  }
}

const NUMBER_PREFIX = /-?\d*(?:\.\d*)?(?:[eE][+-]?\d*)?/y;
const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
};

class Parser {
  private i = 0;
  readonly closed = new WeakSet<object>();

  constructor(
    private readonly s: string,
    private readonly maxDepth: number,
  ) {}

  get atEnd() {
    return this.i >= this.s.length;
  }

  parseRoot(): { value: unknown; complete: boolean } {
    this.skipWhitespace();
    if (this.atEnd) return { value: undefined, complete: false };
    const value = this.parseValue(0);
    if (value === INCOMPLETE) return { value: undefined, complete: false };
    const complete =
      typeof value === "object" && value !== null ? this.closed.has(value) : this.primitiveDone;
    return { value, complete };
  }

  /** Whether the last parsed primitive was definitely complete. */
  private primitiveDone = false;

  private skipWhitespace() {
    const s = this.s;
    while (this.i < s.length) {
      const c = s.charCodeAt(this.i);
      if (c === 32 || c === 9 || c === 10 || c === 13) this.i += 1;
      else break;
    }
  }

  private fail(message: string): never {
    throw new SyntaxErrorAt(message, this.i);
  }

  private parseValue(depth: number): Parsed {
    if (depth > this.maxDepth) this.fail(`Nesting deeper than ${this.maxDepth}`);
    const c = this.s[this.i];
    switch (c) {
      case "{":
        return this.parseObject(depth);
      case "[":
        return this.parseArray(depth);
      case '"': {
        const { value, complete } = this.parseString();
        this.primitiveDone = complete;
        return value;
      }
      case "t":
        return this.parseLiteral("true", true);
      case "f":
        return this.parseLiteral("false", false);
      case "n":
        return this.parseLiteral("null", null);
      default:
        if (c === "-" || (c !== undefined && c >= "0" && c <= "9")) return this.parseNumber();
        return this.fail(`Unexpected character ${JSON.stringify(c)}`);
    }
  }

  private parseObject(depth: number): Parsed {
    const obj: Record<string, unknown> = {};
    this.i += 1; // {
    this.skipWhitespace();
    if (this.s[this.i] === "}") {
      this.i += 1;
      this.closed.add(obj);
      return obj;
    }
    for (;;) {
      this.skipWhitespace();
      if (this.atEnd) return obj;
      if (this.s[this.i] !== '"') this.fail("Expected a string key");
      const key = this.parseString();
      if (!key.complete) return obj;
      this.skipWhitespace();
      if (this.atEnd) return obj;
      if (this.s[this.i] !== ":") this.fail("Expected ':'");
      this.i += 1;
      this.skipWhitespace();
      if (this.atEnd) return obj;
      const value = this.parseValue(depth + 1);
      if (value === INCOMPLETE) return obj;
      // An own "__proto__" key would change the prototype of any object it is
      // later copied into with Object.assign or spread, so it is dropped.
      // defineProperty never invokes the __proto__ setter for other keys.
      if (key.value !== "__proto__") {
        Object.defineProperty(obj, key.value, {
          value,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      this.skipWhitespace();
      if (this.atEnd) return obj;
      const next = this.s[this.i];
      this.i += 1;
      if (next === "}") {
        this.closed.add(obj);
        return obj;
      }
      if (next !== ",") {
        this.i -= 1;
        this.fail("Expected ',' or '}'");
      }
    }
  }

  private parseArray(depth: number): Parsed {
    const arr: unknown[] = [];
    this.i += 1; // [
    this.skipWhitespace();
    if (this.s[this.i] === "]") {
      this.i += 1;
      this.closed.add(arr);
      return arr;
    }
    for (;;) {
      this.skipWhitespace();
      if (this.atEnd) return arr;
      const value = this.parseValue(depth + 1);
      if (value === INCOMPLETE) return arr;
      arr.push(value);
      this.skipWhitespace();
      if (this.atEnd) return arr;
      const next = this.s[this.i];
      this.i += 1;
      if (next === "]") {
        this.closed.add(arr);
        return arr;
      }
      if (next !== ",") {
        this.i -= 1;
        this.fail("Expected ',' or ']'");
      }
    }
  }

  private parseString(): { value: string; complete: boolean } {
    const s = this.s;
    this.i += 1; // opening quote
    let out = "";
    let start = this.i;
    while (this.i < s.length) {
      const c = s[this.i] as string;
      if (c === '"') {
        out += s.slice(start, this.i);
        this.i += 1;
        return { value: out, complete: true };
      }
      if (c === "\\") {
        out += s.slice(start, this.i);
        const esc = s[this.i + 1];
        if (esc === undefined) {
          this.i = s.length;
          return { value: out, complete: false };
        }
        if (esc === "u") {
          const hex = s.slice(this.i + 2, this.i + 6);
          if (hex.length < 4) {
            this.i = s.length;
            return { value: out, complete: false };
          }
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) this.fail("Invalid unicode escape");
          out += String.fromCharCode(parseInt(hex, 16));
          this.i += 6;
        } else {
          const mapped = ESCAPES[esc];
          if (mapped === undefined) this.fail("Invalid escape");
          out += mapped;
          this.i += 2;
        }
        start = this.i;
        continue;
      }
      this.i += 1;
    }
    out += s.slice(start);
    return { value: out, complete: false };
  }

  private parseNumber(): Parsed {
    NUMBER_PREFIX.lastIndex = this.i;
    const match = NUMBER_PREFIX.exec(this.s);
    const raw = match?.[0] ?? "";
    this.i += raw.length;
    // Like JSON.parse, out-of-range numbers such as 1e400 become ±Infinity;
    // the input guard later removes them with a warning.
    const value = Number(raw);
    const valid = JSON_NUMBER.test(raw);
    if (this.atEnd) {
      // Could still grow ("12" -> "123"); usable but not final.
      this.primitiveDone = false;
      return valid ? value : INCOMPLETE;
    }
    if (!valid) this.fail("Invalid number");
    this.primitiveDone = true;
    return value;
  }

  private parseLiteral(word: string, value: unknown): Parsed {
    const rest = this.s.slice(this.i, this.i + word.length);
    if (rest === word) {
      this.i += word.length;
      this.primitiveDone = true;
      return value;
    }
    if (this.i + rest.length >= this.s.length && word.startsWith(rest)) {
      this.i = this.s.length;
      return INCOMPLETE;
    }
    return this.fail(`Invalid literal`);
  }
}

/** Parses possibly-incomplete JSON. Never throws. */
export function parsePartialJson(
  text: string,
  options: PartialJsonOptions = {},
): PartialJsonResult {
  const parser = new Parser(text, options.maxDepth ?? 64);
  const isComplete = (node: unknown) =>
    typeof node === "object" && node !== null && parser.closed.has(node);
  try {
    const { value, complete } = parser.parseRoot();
    return { value, complete, isComplete };
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : "Invalid JSON";
    // Keep everything parsed before the syntax error, so values that were
    // already closed (e.g. finished blocks) survive a later mistake.
    const position = cause instanceof SyntaxErrorAt ? cause.position : 0;
    const prefix = position > 0 ? parsePartialJson(text.slice(0, position), options) : undefined;
    return {
      value: prefix?.value,
      complete: false,
      isComplete: prefix?.isComplete ?? isComplete,
      error,
    };
  }
}

/**
 * Finds where the JSON starts in model output, skipping prose and Markdown
 * code fences such as "Sure! ```json\n{...". Returns -1 if no JSON yet.
 *
 * Brackets in prose ("see [1]", "{curly}") are skipped: a candidate only
 * counts when it is followed by what a JSON object or array of blocks
 * starts with (`{"`, `{}`, `[{`, `["`, `[]`), or by nothing yet while streaming.
 * Pass `from` to look for the next candidate after a failed one.
 */
export function findJsonStart(text: string, from = 0): number {
  for (let i = from; i < text.length; i += 1) {
    const c = text[i];
    if (c !== "{" && c !== "[") continue;
    let j = i + 1;
    while (j < text.length && /\s/.test(text[j] as string)) j += 1;
    if (j === text.length) return i;
    const next = text[j];
    if (c === "{" ? next === '"' || next === "}" : next === "{" || next === "]" || next === '"')
      return i;
  }
  return -1;
}
