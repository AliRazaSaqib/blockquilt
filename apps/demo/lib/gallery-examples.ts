import type { Block } from "blockquilt/schema";

/** One editable example per block type for the gallery. */
export const galleryExamples: Array<{ type: string; label: string; blocks: Block[] }> = [
  {
    type: "text",
    label: "Text",
    blocks: [
      { type: "text", variant: "heading", content: "Headings, body and captions" },
      {
        type: "text",
        format: "markdown",
        content:
          "Inline markdown supports **bold**, *italic*, `code` and [safe links](https://example.com).",
      },
      { type: "text", variant: "caption", content: "Captions are muted and small." },
    ],
  },
  {
    type: "card",
    label: "Card",
    blocks: [
      {
        type: "card",
        title: "Project Atlas",
        description: "Migration to the new billing system",
        children: [
          { type: "text", content: "Phase 2 of 3 is complete. The remaining work is mostly QA." },
          { type: "list", items: ["Data export: done", "Dual writes: done", "Cutover: scheduled"] },
        ],
        actions: [
          { label: "View plan", actionId: "view-plan" },
          { label: "Snooze", actionId: "snooze", variant: "ghost" },
        ],
      },
    ],
  },
  {
    type: "table",
    label: "Table",
    blocks: [
      {
        type: "table",
        caption: "Open incidents",
        columns: [
          { key: "id", label: "ID" },
          { key: "service", label: "Service" },
          { key: "severity", label: "Severity", align: "center" },
          { key: "minutes", label: "Open (min)", align: "right" },
        ],
        rows: [
          { id: "INC-104", service: "Payments", severity: "High", minutes: 42 },
          { id: "INC-105", service: "Search", severity: "Low", minutes: 7 },
          { id: "INC-106", service: "Auth", severity: "Medium", minutes: null },
        ],
      },
    ],
  },
  {
    type: "list",
    label: "List",
    blocks: [
      {
        type: "list",
        ordered: true,
        format: "markdown",
        items: ["Install `blockquilt`", "Add the **theme** import", "Render `<BlockQuilt />`"],
      },
    ],
  },
  {
    type: "form",
    label: "Form",
    blocks: [
      {
        type: "form",
        id: "feedback",
        title: "Send feedback",
        submitLabel: "Send",
        fields: [
          { type: "email", name: "email", label: "Email", required: true },
          {
            type: "select",
            name: "topic",
            label: "Topic",
            required: true,
            options: [
              { label: "Bug", value: "bug" },
              { label: "Idea", value: "idea" },
            ],
          },
          {
            type: "textarea",
            name: "message",
            label: "Message",
            required: true,
            validation: { minLength: 10, maxLength: 1000 },
          },
          { type: "checkbox", name: "contact", label: "You may contact me about this" },
        ],
      },
    ],
  },
  {
    type: "chart",
    label: "Chart",
    blocks: [
      {
        type: "chart",
        kind: "line",
        title: "Weekly active users",
        unit: "k",
        data: [
          { label: "W1", value: 12 },
          { label: "W2", value: 15 },
          { label: "W3", value: 14 },
          { label: "W4", value: 19 },
          { label: "W5", value: 23 },
        ],
      },
      {
        type: "chart",
        kind: "pie",
        title: "Traffic sources",
        data: [
          { label: "Search", value: 48 },
          { label: "Direct", value: 27 },
          { label: "Social", value: 15 },
          { label: "Email", value: 10 },
        ],
      },
    ],
  },
  {
    type: "alert",
    label: "Alert",
    blocks: [
      {
        type: "alert",
        variant: "info",
        title: "Heads up",
        message: "Maintenance is scheduled for Sunday.",
      },
      { type: "alert", variant: "success", message: "Your changes were saved." },
      { type: "alert", variant: "warning", message: "Your trial ends in 3 days." },
      {
        type: "alert",
        variant: "error",
        title: "Payment failed",
        message: "Update your card to keep your plan.",
      },
    ],
  },
  {
    type: "button",
    label: "Button",
    blocks: [
      { type: "button", label: "Primary", actionId: "primary" },
      { type: "button", label: "Secondary", actionId: "secondary", variant: "secondary" },
      {
        type: "button",
        label: "Delete",
        actionId: "delete",
        variant: "danger",
        payload: { id: 42 },
      },
    ],
  },
  {
    type: "stats",
    label: "Stats",
    blocks: [
      {
        type: "stats",
        items: [
          { label: "MRR", value: "$84k", change: "+6%", trend: "up" },
          { label: "Active users", value: 12940, change: "+312", trend: "up" },
          { label: "Error rate", value: "0.3%", change: "+0.1 pts", trend: "down" },
        ],
      },
    ],
  },
  {
    type: "tabs",
    label: "Tabs",
    blocks: [
      {
        type: "tabs",
        label: "Install instructions",
        tabs: [
          {
            label: "pnpm",
            children: [{ type: "text", format: "markdown", content: "`pnpm add blockquilt zod`" }],
          },
          {
            label: "npm",
            children: [
              { type: "text", format: "markdown", content: "`npm install blockquilt zod`" },
            ],
          },
          {
            label: "yarn",
            children: [{ type: "text", format: "markdown", content: "`yarn add blockquilt zod`" }],
          },
        ],
      },
    ],
  },
  {
    type: "accordion",
    label: "Accordion",
    blocks: [
      {
        type: "accordion",
        id: "order-faq",
        items: [
          {
            title: "When will my order arrive?",
            open: true,
            children: [
              { type: "text", content: "We dispatch orders within one business day." },
              {
                type: "list",
                items: ["Standard delivery: 3–5 days", "Express delivery: 1–2 days"],
              },
            ],
          },
          {
            title: "Can I return my order?",
            children: [
              {
                type: "card",
                title: "Returns policy",
                children: [
                  { type: "text", content: "Return unused items within 30 days of delivery." },
                ],
                actions: [{ label: "Start a return", actionId: "start-return" }],
              },
            ],
          },
          {
            title: "How can I contact support?",
            children: [
              {
                type: "form",
                id: "order-help",
                title: "Ask about your order",
                submitLabel: "Request help",
                fields: [
                  { type: "text", name: "orderNumber", label: "Order number", required: true },
                  { type: "textarea", name: "message", label: "Your question", required: true },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    type: "timeline",
    label: "Timeline",
    blocks: [
      {
        type: "timeline",
        title: "Product roadmap",
        format: "markdown",
        events: [
          {
            date: "2025-01-15",
            title: "Private beta",
            status: "done",
            description: "First **50 teams** onboarded.",
          },
          {
            date: "2025-04",
            title: "Public launch",
            status: "current",
            description: "Self-serve signup and the free tier.",
          },
          {
            date: "Q3 2025",
            title: "Enterprise",
            status: "upcoming",
            description: "SSO, audit logs and a 99.9% SLA.",
          },
        ],
      },
    ],
  },
];
