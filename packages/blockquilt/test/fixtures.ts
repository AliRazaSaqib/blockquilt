import type { BlockQuiltDocument } from "../src/schema";

/** A valid document exercising every built-in block type. */
export const kitchenSink: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Quarterly report" },
    {
      type: "text",
      content: "Revenue grew **12%**. See [details](https://example.com/report).",
      format: "markdown",
    },
    {
      type: "card",
      id: "summary",
      title: "Summary",
      description: "Key numbers for Q4",
      children: [
        {
          type: "stats",
          items: [
            { label: "Revenue", value: "$1.2M", change: "+12%", trend: "up" },
            { label: "Churn", value: 2.1, change: "-0.4%", trend: "down" },
          ],
        },
        { type: "list", items: ["North grew fastest", "South flat"], ordered: true },
      ],
      actions: [{ label: "Download", actionId: "download-report", variant: "primary" }],
    },
    {
      type: "table",
      caption: "Sales by quarter",
      columns: [
        { key: "quarter", label: "Quarter" },
        { key: "sales", label: "Sales", align: "right" },
        { key: "target", label: "Hit target" },
      ],
      rows: [
        { quarter: "Q1", sales: 100, target: true },
        { quarter: "Q2", sales: 120, target: false },
        { quarter: "Q3", sales: 90, target: null },
      ],
    },
    {
      type: "chart",
      kind: "bar",
      title: "Sales by quarter",
      unit: "k",
      data: [
        { label: "Q1", value: 100 },
        { label: "Q2", value: 120 },
        { label: "Q3", value: 90 },
      ],
    },
    {
      type: "chart",
      kind: "line",
      title: "Visitors vs signups",
      series: [
        {
          name: "Visitors",
          data: [
            { label: "Jan", value: 10 },
            { label: "Feb", value: 14 },
          ],
        },
        {
          name: "Signups",
          data: [
            { label: "Jan", value: 3 },
            { label: "Feb", value: 5 },
          ],
        },
      ],
    },
    {
      type: "chart",
      kind: "pie",
      title: "Traffic sources",
      data: [
        { label: "Search", value: 60 },
        { label: "Social", value: 25 },
        { label: "Direct", value: 15 },
      ],
    },
    { type: "alert", variant: "warning", title: "Heads up", message: "Q3 data is preliminary." },
    {
      type: "form",
      id: "signup",
      title: "Sign up",
      submitLabel: "Create account",
      fields: [
        { type: "text", name: "name", label: "Full name", required: true },
        { type: "email", name: "email", label: "Email", required: true },
        { type: "number", name: "age", label: "Age", validation: { min: 13, max: 120 } },
        { type: "textarea", name: "bio", label: "Bio", validation: { maxLength: 200 } },
        {
          type: "select",
          name: "plan",
          label: "Plan",
          options: [
            { label: "Free", value: "free" },
            { label: "Pro", value: "pro" },
          ],
        },
        {
          type: "radio",
          name: "contact",
          label: "Preferred contact",
          options: [
            { label: "Email", value: "email" },
            { label: "Phone", value: "phone" },
          ],
        },
        { type: "date", name: "start", label: "Start date" },
        { type: "checkbox", name: "terms", label: "I accept the terms", required: true },
      ],
    },
    { type: "button", label: "Talk to sales", actionId: "contact-sales", payload: { plan: "pro" } },
    {
      type: "tabs",
      label: "Plans",
      tabs: [
        { label: "Monthly", children: [{ type: "text", content: "$10/month" }] },
        { label: "Yearly", children: [{ type: "text", content: "$100/year" }] },
      ],
    },
    {
      type: "accordion",
      id: "report-faq",
      items: [
        {
          title: "How is revenue calculated?",
          open: true,
          children: [{ type: "text", content: "Revenue includes all paid subscriptions." }],
        },
        {
          title: "What is excluded?",
          children: [{ type: "list", items: ["Free trials", "Refunded purchases"] }],
        },
      ],
    },
    {
      type: "timeline",
      title: "Launch plan",
      format: "markdown",
      events: [
        { date: "2025-01", title: "Beta", status: "done" },
        { date: "2025-03-15", title: "Public launch", status: "current", description: "**v1.0**" },
        { date: "Q3 2025", title: "Enterprise tier", status: "upcoming" },
      ],
    },
  ],
};

/** Builds a chain of cards nested `depth` levels deep. */
export function nestedCards(depth: number): unknown {
  let block: Record<string, unknown> = { type: "text", content: "deepest" };
  for (let i = 1; i < depth; i += 1)
    block = { type: "card", title: `level ${depth - i}`, children: [block] };
  return block;
}

/** Builds a chain of accordion sections nested `depth` levels deep. */
export function nestedAccordions(depth: number): unknown {
  let block: Record<string, unknown> = { type: "text", content: "deepest" };
  for (let i = 1; i < depth; i += 1)
    block = {
      type: "accordion",
      items: [{ title: `level ${depth - i}`, open: true, children: [block] }],
    };
  return block;
}
