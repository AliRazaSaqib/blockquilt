import { describe, expect, it } from "vitest";
import {
  AccordionBlockSchema,
  AccordionBlockShallowSchema,
  BUILTIN_BLOCK_TYPES,
  BlockQuiltDocumentSchema,
  BlockSchema,
  ChartBlockSchema,
  FormBlockSchema,
  LIMITS,
  TableBlockSchema,
  TextBlockSchema,
  TimelineBlockSchema,
  createDocumentSchema,
  childBlockArrays,
  measureBlocks,
} from "../src/schema";
import { kitchenSink, nestedCards } from "./fixtures";

describe("block schemas", () => {
  it("accepts a document using every built-in block", () => {
    const result = BlockQuiltDocumentSchema.safeParse(kitchenSink);
    expect(result.success).toBe(true);
    const serialized = JSON.stringify(kitchenSink);
    for (const type of BUILTIN_BLOCK_TYPES) expect(serialized).toContain(`"type":"${type}"`);
  });

  it("rejects unknown block types with a readable message", () => {
    const result = BlockSchema.safeParse({ type: "iframe", src: "https://evil.example" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/Unknown block type/);
  });

  it("strips unknown props such as event handlers and className", () => {
    const result = TextBlockSchema.parse({
      type: "text",
      content: "hi",
      onClick: "alert(1)",
      className: "fixed inset-0",
      style: { position: "fixed" },
      dangerouslySetInnerHTML: { __html: "<b>x</b>" },
    });
    expect(Object.keys(result).sort()).toEqual(["content", "type"]);
  });

  it("enforces string length limits", () => {
    const tooLong = "a".repeat(LIMITS.maxTextLength + 1);
    expect(TextBlockSchema.safeParse({ type: "text", content: tooLong }).success).toBe(false);
    const ok = "a".repeat(LIMITS.maxTextLength);
    expect(TextBlockSchema.safeParse({ type: "text", content: ok }).success).toBe(true);
  });

  it("strips bidi override and control characters from strings", () => {
    const parsed = TextBlockSchema.parse({ type: "text", content: "invoice‮fdp.exe\u0000" });
    expect(parsed.content).toBe("invoicefdp.exe");
  });

  it("rejects identifiers with unsafe characters", () => {
    const bad = { type: "button", label: "Go", actionId: "<script>" };
    expect(BlockSchema.safeParse(bad).success).toBe(false);
    expect(BlockSchema.safeParse({ ...bad, actionId: "go-1" }).success).toBe(true);
  });

  it("validates table shape and caps rows", () => {
    const columns = [{ key: "a", label: "A" }];
    expect(TableBlockSchema.safeParse({ type: "table", columns: [], rows: [] }).success).toBe(
      false,
    );
    const rows = Array.from({ length: LIMITS.maxRows + 1 }, (_, i) => ({ a: i }));
    expect(TableBlockSchema.safeParse({ type: "table", columns, rows }).success).toBe(false);
    expect(
      TableBlockSchema.safeParse({ type: "table", columns, rows: [{ a: { nested: true } }] })
        .success,
    ).toBe(false);
  });

  it("requires options for select and radio fields", () => {
    const form = {
      type: "form",
      id: "f",
      fields: [{ type: "select", name: "plan", label: "Plan" }],
    };
    const result = FormBlockSchema.safeParse(form);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/at least one option/);
  });

  it("rejects duplicate field names", () => {
    const form = {
      type: "form",
      id: "f",
      fields: [
        { type: "text", name: "a", label: "A" },
        { type: "text", name: "a", label: "A again" },
      ],
    };
    const result = FormBlockSchema.safeParse(form);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/Duplicate field name/);
  });

  it("validates chart data rules", () => {
    const base = { type: "chart", kind: "bar", title: "T" };
    expect(ChartBlockSchema.safeParse(base).success).toBe(false);
    const data = [{ label: "a", value: 1 }];
    const series = [{ name: "s", data }];
    expect(ChartBlockSchema.safeParse({ ...base, data, series }).success).toBe(false);
    expect(ChartBlockSchema.safeParse({ ...base, kind: "pie", series }).success).toBe(false);
    expect(
      ChartBlockSchema.safeParse({ ...base, kind: "pie", data: [{ label: "a", value: -1 }] })
        .success,
    ).toBe(false);
    expect(
      ChartBlockSchema.safeParse({ ...base, data: [{ label: "a", value: Infinity }] }).success,
    ).toBe(false);
    expect(ChartBlockSchema.safeParse({ ...base, data }).success).toBe(true);
  });

  it("requires a chart title for accessibility", () => {
    expect(
      ChartBlockSchema.safeParse({ type: "chart", kind: "bar", data: [{ label: "a", value: 1 }] })
        .success,
    ).toBe(false);
  });

  it("validates timeline events and caps their number", () => {
    const event = { date: "2025-01-01", title: "Launch" };
    const timeline = (events: unknown[]) =>
      TimelineBlockSchema.safeParse({ type: "timeline", events });
    expect(timeline([event]).success).toBe(true);
    expect(timeline([]).success).toBe(false);
    expect(timeline(Array.from({ length: LIMITS.maxItems + 1 }, () => event)).success).toBe(false);
    expect(timeline([{ title: "No date" }]).success).toBe(false);
    expect(timeline([{ ...event, date: "x".repeat(41) }]).success).toBe(false);
    expect(timeline([{ ...event, status: "blocked" }]).success).toBe(false);
  });

  it("strips unknown timeline event props such as links and icons", () => {
    const parsed = TimelineBlockSchema.parse({
      type: "timeline",
      events: [{ date: "2025", title: "Go", href: "javascript:alert(1)", icon: "<svg/>" }],
    });
    expect(Object.keys(parsed.events[0]!).sort()).toEqual(["date", "title"]);
  });
});

describe("accordion schema", () => {
  const section = { title: "Shipping", children: [{ type: "text", content: "Free delivery." }] };
  const accordion = (items: unknown[]) =>
    AccordionBlockSchema.safeParse({ type: "accordion", items });

  it("accepts sections with optional initial open state and nested containers", () => {
    const block = {
      type: "accordion",
      id: "faq",
      items: [
        section,
        {
          title: "Returns",
          open: true,
          children: [{ type: "card", children: [{ type: "text", content: "Within 30 days." }] }],
        },
        { title: "More", open: false, children: [] },
      ],
    };
    expect(AccordionBlockSchema.parse(block)).toEqual(block);
  });

  it("rejects missing fields, invalid open states and malformed child blocks", () => {
    for (const item of [
      { children: [] },
      { title: "Shipping" },
      { ...section, title: 42 },
      { ...section, open: "true" },
      { ...section, children: [{ type: "text" }] },
      { ...section, children: [{ type: "iframe" }] },
      { ...section, children: [{ type: "card", children: [{ type: "text" }] }] },
    ]) {
      expect(accordion([item]).success).toBe(false);
    }
  });

  it("bounds section counts, child counts and title lengths", () => {
    expect(accordion([]).success).toBe(false);
    expect(accordion(Array.from({ length: LIMITS.maxItems }, () => section)).success).toBe(true);
    expect(accordion(Array.from({ length: LIMITS.maxItems + 1 }, () => section)).success).toBe(
      false,
    );
    const children = Array.from({ length: LIMITS.maxChildren }, () => section.children[0]);
    expect(accordion([{ ...section, children }]).success).toBe(true);
    expect(accordion([{ ...section, children: [...children, section.children[0]] }]).success).toBe(
      false,
    );
    expect(accordion([{ ...section, title: "a".repeat(LIMITS.maxLabelLength) }]).success).toBe(
      true,
    );
    expect(accordion([{ ...section, title: "a".repeat(LIMITS.maxLabelLength + 1) }]).success).toBe(
      false,
    );
  });

  it("sanitizes titles and strips unsupported props at every level", () => {
    const parsed = AccordionBlockSchema.parse({
      type: "accordion",
      className: "fixed inset-0",
      items: [
        {
          title: "Shipping\u0000\u202e",
          onClick: "alert(1)",
          children: [{ type: "text", content: "Delivery", style: { position: "fixed" } }],
        },
      ],
    });
    expect(parsed).toEqual({
      type: "accordion",
      items: [{ title: "Shipping", children: [{ type: "text", content: "Delivery" }] }],
    });
    expect(AccordionBlockSchema.safeParse({ ...parsed, id: "<script>" }).success).toBe(false);
  });

  it("validates section props shallowly so a bad child can be handled separately", () => {
    const block = { type: "accordion", items: [{ ...section, children: [{ type: "unknown" }] }] };
    expect(AccordionBlockShallowSchema.safeParse(block).success).toBe(true);
    expect(AccordionBlockSchema.safeParse(block).success).toBe(false);
    expect(
      AccordionBlockShallowSchema.safeParse({ ...block, items: [{ ...section, open: 1 }] }).success,
    ).toBe(false);
  });
});

describe("document limits", () => {
  it("enforces the default max depth of 5", () => {
    const ok = BlockQuiltDocumentSchema.safeParse({ version: "1", blocks: [nestedCards(5)] });
    expect(ok.success).toBe(true);
    const deep = BlockQuiltDocumentSchema.safeParse({ version: "1", blocks: [nestedCards(6)] });
    expect(deep.success).toBe(false);
    expect(deep.error?.issues[0]?.message).toMatch(/at most 5 levels/);
  });

  it("supports custom depth and block count limits", () => {
    const schema = createDocumentSchema({ maxDepth: 2, maxBlocks: 3 });
    expect(schema.safeParse({ version: "1", blocks: [nestedCards(3)] }).success).toBe(false);
    const four = Array.from({ length: 4 }, () => ({ type: "text", content: "x" }));
    expect(schema.safeParse({ version: "1", blocks: four }).success).toBe(false);
  });

  it("counts nested blocks toward the total", () => {
    const schema = createDocumentSchema({ maxBlocks: 3 });
    const card = {
      type: "card",
      children: [
        { type: "text", content: "a" },
        { type: "text", content: "b" },
        { type: "text", content: "c" },
      ],
    };
    const result = schema.safeParse({ version: "1", blocks: [card] });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => /found 4/.test(i.message))).toBe(true);
  });

  it("rejects the wrong version", () => {
    expect(BlockQuiltDocumentSchema.safeParse({ version: "2", blocks: [] }).success).toBe(false);
  });

  it("measures depth through tabs", () => {
    const tabs = {
      type: "tabs",
      tabs: [
        { label: "a", children: [{ type: "card", children: [{ type: "text", content: "x" }] }] },
      ],
    };
    expect(measureBlocks([tabs], 5)).toMatchObject({ count: 3, depth: 3 });
  });

  it("counts children across accordion sections and reports excessive depth", () => {
    const accordion = {
      type: "accordion",
      items: [
        { title: "Shipping", children: [{ type: "text", content: "Free delivery." }] },
        {
          title: "Returns",
          children: [{ type: "card", children: [{ type: "text", content: "30 days." }] }],
        },
      ],
    };
    expect(measureBlocks([accordion], 3)).toEqual({ count: 4, depth: 3 });
    expect(measureBlocks([accordion], 2)).toEqual({
      count: 4,
      depth: 3,
      tooDeepPath: "blocks[0].items[1].children[0].children[0]",
    });
  });

  it("ignores malformed accordion sections during structural checks", () => {
    expect(
      childBlockArrays({ type: "accordion", items: [null, false, {}, { children: "invalid" }] }),
    ).toEqual([]);
  });
});
