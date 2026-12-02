import type { BlockQuiltDocument } from "blockquilt/schema";

/** Canned answers for mock mode. Typed, so they always match the schema. */
const sales: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Quarterly sales, FY2026" },
    {
      type: "text",
      format: "markdown",
      content: "Revenue grew **18%** year over year, led by the *Enterprise* tier.",
    },
    {
      type: "stats",
      items: [
        { label: "Total revenue", value: "$4.2M", change: "+18%", trend: "up" },
        { label: "New customers", value: 312, change: "+9%", trend: "up" },
        { label: "Churn", value: "2.1%", change: "-0.6 pts", trend: "down" },
        { label: "Avg. deal size", value: "$13.4k", change: "flat", trend: "neutral" },
      ],
    },
    {
      type: "chart",
      kind: "bar",
      title: "Revenue by quarter",
      unit: "k USD",
      series: [
        {
          name: "FY2025",
          data: [
            { label: "Q1", value: 780 },
            { label: "Q2", value: 840 },
            { label: "Q3", value: 905 },
            { label: "Q4", value: 1030 },
          ],
        },
        {
          name: "FY2026",
          data: [
            { label: "Q1", value: 920 },
            { label: "Q2", value: 1010 },
            { label: "Q3", value: 1060 },
            { label: "Q4", value: 1210 },
          ],
        },
      ],
      summary:
        "Revenue rose every quarter in FY2026 and beat FY2025 in all four quarters, peaking at 1,210k USD in Q4.",
    },
    {
      type: "table",
      caption: "FY2026 revenue by region (k USD)",
      columns: [
        { key: "region", label: "Region" },
        { key: "q1", label: "Q1", align: "right" },
        { key: "q2", label: "Q2", align: "right" },
        { key: "q3", label: "Q3", align: "right" },
        { key: "q4", label: "Q4", align: "right" },
        { key: "target", label: "Hit target", align: "center" },
      ],
      rows: [
        { region: "North America", q1: 410, q2: 452, q3: 470, q4: 540, target: true },
        { region: "Europe", q1: 300, q2: 318, q3: 342, q4: 380, target: true },
        { region: "Asia Pacific", q1: 160, q2: 180, q3: 182, q4: 220, target: false },
        { region: "Other", q1: 50, q2: 60, q3: 66, q4: 70, target: null },
      ],
    },
    {
      type: "alert",
      variant: "info",
      title: "Insight",
      message: "Asia Pacific missed target in Q3 but recovered strongly in Q4 (+21% QoQ).",
    },
    {
      type: "button",
      label: "Download CSV",
      actionId: "download-sales-csv",
      variant: "secondary",
      payload: { year: 2026 },
    },
  ],
};

const signup: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Create your account" },
    {
      type: "text",
      variant: "caption",
      content:
        "Validation runs in the browser. Submitting hands the values to the host app; blockquilt never makes network requests.",
    },
    {
      type: "form",
      id: "signup",
      title: "Sign up",
      submitLabel: "Create account",
      fields: [
        {
          type: "text",
          name: "name",
          label: "Full name",
          required: true,
          placeholder: "Ada Lovelace",
          validation: { minLength: 2, maxLength: 80 },
        },
        {
          type: "email",
          name: "email",
          label: "Work email",
          required: true,
          placeholder: "ada@example.com",
        },
        {
          type: "select",
          name: "role",
          label: "Role",
          required: true,
          options: [
            { label: "Engineer", value: "engineer" },
            { label: "Designer", value: "designer" },
            { label: "Product manager", value: "pm" },
            { label: "Other", value: "other" },
          ],
        },
        {
          type: "number",
          name: "team",
          label: "Team size",
          validation: { min: 1, max: 10000 },
          description: "Roughly how many people will use it?",
        },
        {
          type: "radio",
          name: "plan",
          label: "Plan",
          required: true,
          options: [
            { label: "Free", value: "free" },
            { label: "Pro", value: "pro" },
            { label: "Enterprise", value: "enterprise" },
          ],
        },
        { type: "date", name: "start", label: "Start date", validation: { minDate: "2026-01-01" } },
        {
          type: "textarea",
          name: "notes",
          label: "Anything else?",
          validation: { maxLength: 500 },
        },
        {
          type: "checkbox",
          name: "terms",
          label: "I agree to the terms of service",
          required: true,
        },
      ],
    },
  ],
};

const plans = (period: "month" | "year") => {
  const price = (monthly: number) =>
    period === "month" ? `$${monthly}/month` : `$${monthly * 10}/year`;
  return [
    {
      type: "card" as const,
      title: "Starter",
      description: price(0),
      children: [
        { type: "list" as const, items: ["1 project", "Community support", "Basic analytics"] },
      ],
      actions: [
        {
          label: "Start free",
          actionId: "choose-plan",
          variant: "secondary" as const,
          payload: { plan: "starter", period },
        },
      ],
    },
    {
      type: "card" as const,
      title: "Pro",
      description: price(29),
      children: [
        {
          type: "list" as const,
          items: [
            "Unlimited projects",
            "Priority email support",
            "Advanced analytics",
            "Custom domains",
          ],
        },
        {
          type: "alert" as const,
          variant: "success" as const,
          message: "Most popular with teams of 5-50.",
        },
      ],
      actions: [
        {
          label: "Choose Pro",
          actionId: "choose-plan",
          variant: "primary" as const,
          payload: { plan: "pro", period },
        },
      ],
    },
    {
      type: "card" as const,
      title: "Enterprise",
      description: "Custom pricing",
      children: [
        {
          type: "list" as const,
          items: ["SSO and SCIM", "Dedicated support", "99.99% SLA", "Audit logs"],
        },
      ],
      actions: [
        {
          label: "Contact sales",
          actionId: "contact-sales",
          variant: "ghost" as const,
          payload: { plan: "enterprise" },
        },
      ],
    },
  ];
};

const pricing: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Compare plans" },
    {
      type: "tabs",
      label: "Billing period",
      tabs: [
        { label: "Monthly", children: plans("month") },
        { label: "Yearly (2 months free)", children: plans("year") },
      ],
    },
    {
      type: "table",
      caption: "Feature comparison",
      columns: [
        { key: "feature", label: "Feature" },
        { key: "starter", label: "Starter", align: "center" },
        { key: "pro", label: "Pro", align: "center" },
        { key: "enterprise", label: "Enterprise", align: "center" },
      ],
      rows: [
        { feature: "Projects", starter: "1", pro: "Unlimited", enterprise: "Unlimited" },
        { feature: "SSO", starter: false, pro: false, enterprise: true },
        { feature: "Audit logs", starter: false, pro: true, enterprise: true },
        { feature: "Support", starter: "Community", pro: "Email", enterprise: "Dedicated" },
      ],
    },
  ],
};

const order: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Order #1042 is on its way" },
    {
      type: "keyvalue",
      title: "Order details",
      format: "markdown",
      items: [
        { label: "Status", value: "**Shipped**" },
        { label: "Placed", value: "2025-11-28" },
        { label: "Items", value: 3 },
        { label: "Total", value: "$120.50" },
        { label: "Carrier", value: "DHL Express" },
        { label: "Tracking", value: "[Track parcel](https://example.com/track/1042)" },
      ],
    },
    {
      type: "progress",
      title: "Delivery",
      items: [
        { label: "Journey to you", value: 3, max: 4, valueLabel: "Out for delivery" },
        { label: "Estimated arrival", value: 80, valueLabel: "Today, 2–5 pm" },
      ],
    },
    {
      type: "timeline",
      title: "Tracking history",
      events: [
        { date: "2025-11-28", title: "Order placed", status: "done" },
        { date: "2025-11-29", title: "Shipped from Berlin", status: "done" },
        { date: "2025-12-01", title: "Out for delivery", status: "current" },
        { date: "2025-12-01", title: "Delivered", status: "upcoming" },
      ],
    },
    {
      type: "card",
      actions: [
        { label: "Change delivery address", actionId: "change-address", variant: "secondary" },
        { label: "Contact support", actionId: "contact-support", variant: "ghost" },
      ],
    },
  ],
};

const code: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Rename files with Python" },
    {
      type: "text",
      format: "markdown",
      content:
        "This script adds a date prefix to every `.jpg` in a folder. Run it with `python rename.py ./photos`.",
    },
    {
      type: "code",
      language: "python",
      title: "rename.py",
      code: [
        "import sys",
        "from datetime import date",
        "from pathlib import Path",
        "",
        "folder = Path(sys.argv[1])",
        "prefix = date.today().isoformat()",
        "",
        'for photo in sorted(folder.glob("*.jpg")):',
        '    target = photo.with_name(f"{prefix}_{photo.name}")',
        "    photo.rename(target)",
        '    print(f"{photo.name} -> {target.name}")',
      ].join("\n"),
    },
    {
      type: "alert",
      variant: "warning",
      title: "Try it on a copy first",
      message: "Renaming can't be undone. Test the script on a copy of the folder.",
    },
  ],
};

const roadmap: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Mobile app launch plan" },
    {
      type: "image",
      src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&q=80&auto=format&fit=crop",
      alt: "Five people working on laptops around a wooden table",
      caption: "The launch team at the kickoff workshop.",
      width: 1200,
      height: 800,
    },
    {
      type: "timeline",
      title: "Milestones",
      format: "markdown",
      events: [
        { date: "2026-01-15", title: "Design finished", status: "done" },
        {
          date: "2026-03-01",
          title: "Public beta",
          status: "current",
          description: "Collecting feedback from the first **500 users**.",
        },
        { date: "2026-06-01", title: "Launch", status: "upcoming" },
      ],
    },
    {
      type: "progress",
      items: [{ label: "Beta checklist", value: 18, max: 24, valueLabel: "18 of 24 tasks" }],
    },
  ],
};

const help: BlockQuiltDocument = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Hi! I'm running in mock mode" },
    {
      type: "text",
      format: "markdown",
      content:
        "This demo streams canned responses so it works **without an API key**. Try one of these prompts:",
    },
    {
      type: "list",
      items: [
        "Show quarterly sales as a chart and table",
        "Create a signup form",
        "Compare 3 pricing plans",
        "Where is my order?",
        "Write a Python script to rename photos",
        "Plan our mobile app launch",
      ],
    },
    {
      type: "alert",
      variant: "info",
      title: "Use a real model",
      message:
        "Set LLM_PROVIDER=anthropic (with ANTHROPIC_API_KEY) or LLM_PROVIDER=openai (with OPENAI_API_KEY) and restart the dev server.",
    },
    {
      type: "card",
      title: "Why blockquilt?",
      children: [
        {
          type: "list",
          format: "markdown",
          items: [
            "**Safe by default**: the model can't inject HTML, scripts or styles.",
            "**Accessible**: every block passes axe checks and works with a keyboard.",
            "**Streaming**: blocks appear as soon as they are complete.",
          ],
        },
      ],
      actions: [{ label: "Open the security playground", actionId: "open-security-playground" }],
    },
  ],
};

/** Picks a canned response by keyword. */
export function pickMockResponse(prompt: string): BlockQuiltDocument {
  const p = prompt.toLowerCase();
  if (/(sale|revenue|chart|quarter)/.test(p)) return sales;
  if (/(sign ?up|form|register|account)/.test(p)) return signup;
  if (/(order|deliver|track|ship)/.test(p)) return order;
  if (/(code|script|python|function|rename)/.test(p)) return code;
  if (/(roadmap|launch|milestone|timeline)/.test(p)) return roadmap;
  if (/(pric|plan|compare|tier)/.test(p)) return pricing;
  return help;
}

/** Streams a document as JSON in random-sized chunks, like a real model. */
export function mockStream(
  doc: BlockQuiltDocument,
  signal?: AbortSignal,
): ReadableStream<Uint8Array> {
  const text = JSON.stringify(doc);
  const encoder = new TextEncoder();
  let index = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (signal?.aborted || index >= text.length) {
        controller.close();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 12 + Math.random() * 24));
      const size = 6 + Math.floor(Math.random() * 30);
      controller.enqueue(encoder.encode(text.slice(index, index + size)));
      index += size;
    },
  });
}
