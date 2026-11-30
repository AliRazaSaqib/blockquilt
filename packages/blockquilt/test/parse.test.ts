import { describe, expect, it } from "vitest";
import { parseBlocks, prepareInput } from "../src/parse";
import { kitchenSink, nestedAccordions, nestedCards } from "./fixtures";

describe("parseBlocks", () => {
  it("parses a valid document object", () => {
    const result = parseBlocks(kitchenSink);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.blocks).toHaveLength(kitchenSink.blocks.length);
  });

  it("parses a JSON string", () => {
    const result = parseBlocks(JSON.stringify(kitchenSink));
    expect(result.success).toBe(true);
  });

  it("accepts a bare array and a single block", () => {
    expect(parseBlocks([{ type: "text", content: "a" }])).toMatchObject({
      success: true,
      data: { version: "1", blocks: [{ type: "text", content: "a" }] },
    });
    expect(parseBlocks({ type: "alert", message: "hi" })).toMatchObject({ success: true });
  });

  it("accepts a document without a version", () => {
    expect(parseBlocks({ blocks: [] })).toMatchObject({ success: true, data: { version: "1" } });
  });

  it("reports invalid JSON", () => {
    const result = parseBlocks('{"blocks": [');
    expect(result).toMatchObject({ success: false, error: { code: "INVALID_JSON" } });
  });

  it("reports unsupported versions", () => {
    const result = parseBlocks({ version: "2", blocks: [] });
    expect(result).toMatchObject({ success: false, error: { code: "UNSUPPORTED_VERSION" } });
  });

  it("reports unrecognised shapes", () => {
    for (const input of [42, null, '"text"', { foo: 1 }]) {
      expect(parseBlocks(input)).toMatchObject({
        success: false,
        error: { code: "INVALID_INPUT" },
      });
    }
  });

  it("reports oversized string input before parsing", () => {
    const result = parseBlocks("x".repeat(100), { maxInputLength: 10 });
    expect(result).toMatchObject({ success: false, error: { code: "INPUT_LIMIT" } });
  });

  it("gives readable, path-qualified errors", () => {
    const result = parseBlocks({
      blocks: [
        { type: "text", content: "ok" },
        { type: "card", children: [{ type: "text", content: 5 }] },
      ],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.path).toBe("blocks[1].children[0].content");
    expect(result.error.message).toMatch(/blocks\[1\]\.children\[0\]\.content/);
  });

  it("truncates long issue lists in the summary", () => {
    const blocks = Array.from({ length: 8 }, () => ({ type: "text" }));
    const result = parseBlocks(blocks);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.message).toMatch(/and 3 more/);
  });

  it("applies custom depth limits", () => {
    expect(parseBlocks([nestedCards(3)], { maxDepth: 2 }).success).toBe(false);
    expect(parseBlocks([nestedCards(3)], { maxDepth: 3 }).success).toBe(true);
  });

  it("returns guard warnings", () => {
    const result = parseBlocks(JSON.parse('[{"type":"text","content":"a","__proto__":{"x":1}}]'));
    expect(result.success).toBe(true);
    expect(result.warnings[0]).toMatch(/dangerous key/);
  });

  it("parses nested accordions from JSON", () => {
    const block = nestedAccordions(3);
    expect(parseBlocks(JSON.stringify(block))).toMatchObject({
      success: true,
      data: { version: "1", blocks: [block] },
    });
  });

  it("reports invalid accordion children with their full section path", () => {
    const result = parseBlocks({
      type: "accordion",
      items: [{ title: "Shipping", children: [{ type: "text", content: 42 }] }],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.path).toBe("blocks[0].items[0].children[0].content");
  });

  it("enforces default and custom depth limits through accordions", () => {
    expect(parseBlocks(nestedAccordions(5)).success).toBe(true);
    expect(parseBlocks(nestedAccordions(6)).success).toBe(false);
    expect(parseBlocks(nestedAccordions(3), { maxDepth: 2 }).success).toBe(false);
    expect(parseBlocks(nestedAccordions(3), { maxDepth: 3 }).success).toBe(true);
  });

  it("counts children across open and closed accordion sections toward document limits", () => {
    const block = {
      type: "accordion",
      items: [
        { title: "Shipping", open: true, children: [{ type: "text", content: "One" }] },
        { title: "Returns", children: [{ type: "text", content: "Two" }] },
      ],
    };
    expect(parseBlocks(block, { maxBlocks: 3 }).success).toBe(true);
    const result = parseBlocks(block, { maxBlocks: 2 });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.message).toMatch(/found 3/);
  });
});

describe("prepareInput", () => {
  it("does not validate individual blocks", () => {
    expect(prepareInput([{ type: "nope" }])).toMatchObject({
      ok: true,
      blocks: [{ type: "nope" }],
    });
  });
});
