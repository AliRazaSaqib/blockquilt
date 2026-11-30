import { describe, expect, it } from "vitest";
import { getJsonSchema } from "../src/prompt/json-schema";
import { blockquiltSystemPrompt } from "../src/prompt/system-prompt";
import { BUILTIN_BLOCK_TYPES } from "../src/schema";

describe("getJsonSchema", () => {
  it("produces a JSON Schema describing the document", () => {
    const schema = getJsonSchema();
    expect(schema.type).toBe("object");
    const text = JSON.stringify(schema);
    for (const type of BUILTIN_BLOCK_TYPES) expect(text).toContain(`"${type}"`);
    expect(text).toContain("maxLength");
  });

  it("returns a fresh copy each call", () => {
    const a = getJsonSchema();
    a.type = "mutated";
    expect(getJsonSchema().type).toBe("object");
  });

  it("supports draft-7", () => {
    expect(String(getJsonSchema({ target: "draft-7" }).$schema)).toContain("draft-07");
  });

  it("is JSON serialisable", () => {
    expect(() => JSON.parse(JSON.stringify(getJsonSchema()))).not.toThrow();
  });
});

describe("blockquiltSystemPrompt", () => {
  it("mentions every block type", () => {
    for (const type of BUILTIN_BLOCK_TYPES) expect(blockquiltSystemPrompt).toContain(`${type}:`);
  });
});
