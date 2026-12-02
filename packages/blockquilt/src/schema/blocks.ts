import { z } from "zod";
import { LIMITS } from "./limits";
import { blockId, identifier, label, primitive, text } from "./primitives";

/*
 * Every block is a plain object discriminated by `type`.
 *
 * Container blocks (card, tabs, accordion) are defined through factories that take the
 * schema for their children. That gives us two flavours from one definition:
 *
 * - "strict" schemas, where children are fully validated recursively. Used by
 *   `parseBlocks`, `getJsonSchema` and for the exported TypeScript types.
 * - "shallow" schemas, where children are `unknown[]`. The renderer validates
 *   each block on its own with these, so one bad child shows a fallback
 *   instead of taking down its whole parent.
 *
 * Unknown keys are stripped by Zod, so props like `onClick`, `style`,
 * `className` or `dangerouslySetInnerHTML` can never reach a component.
 */

const textFormat = z
  .enum(["plain", "markdown"])
  .describe(
    'Use "markdown" to allow limited inline markdown: **bold**, *italic*, `code`, [link](https://...). Defaults to "plain".',
  );

// ---------------------------------------------------------------------------
// Leaf blocks
// ---------------------------------------------------------------------------

export const TextBlockSchema = z
  .object({
    type: z.literal("text"),
    id: blockId().optional(),
    content: text(LIMITS.maxTextLength).describe("The text to display."),
    variant: z.enum(["body", "heading", "caption"]).optional().describe('Defaults to "body".'),
    level: z
      .number()
      .int()
      .min(1)
      .max(6)
      .optional()
      .describe("Heading level (1-6) when variant is heading. Defaults to 2."),
    format: textFormat.optional(),
  })
  .describe("A paragraph, heading or caption of plain text.");

export const ButtonPropsSchema = z.object({
  id: blockId().optional(),
  label: label(100).describe("Visible button text."),
  actionId: identifier().describe(
    "Identifier sent to the host app's onAction handler. The host decides what it does.",
  ),
  variant: z.enum(["primary", "secondary", "ghost", "danger"]).optional(),
  payload: z
    .record(identifier(), primitive(500))
    .refine((value) => Object.keys(value).length <= LIMITS.maxPayloadKeys, {
      error: `Payload may have at most ${LIMITS.maxPayloadKeys} keys.`,
    })
    .optional()
    .describe("Small key/value payload passed to onAction."),
  disabled: z.boolean().optional(),
});

export const ButtonBlockSchema = ButtonPropsSchema.extend({
  type: z.literal("button"),
}).describe("A button that emits an action to the host app. It never runs code itself.");

const tableCell = primitive(LIMITS.maxCellLength);

export const TableColumnSchema = z.object({
  key: identifier().describe("Key used to read the cell value from each row."),
  label: label().describe("Column header text."),
  align: z.enum(["left", "center", "right"]).optional(),
});

export const TableBlockSchema = z
  .object({
    type: z.literal("table"),
    id: blockId().optional(),
    caption: label().optional().describe("Table caption; strongly recommended for accessibility."),
    columns: z.array(TableColumnSchema).min(1).max(LIMITS.maxColumns),
    rows: z
      .array(
        z.record(identifier(), tableCell).refine((row) => Object.keys(row).length <= 50, {
          error: "A row may have at most 50 keys.",
        }),
      )
      .max(LIMITS.maxRows),
  })
  .describe("A data table. Cells are plain text, numbers, booleans or null.");

export const ListBlockSchema = z
  .object({
    type: z.literal("list"),
    id: blockId().optional(),
    ordered: z.boolean().optional().describe("Numbered list when true."),
    items: z.array(text(LIMITS.maxCellLength)).min(1).max(LIMITS.maxItems),
    format: textFormat.optional(),
  })
  .describe("A bulleted or numbered list of text items.");

export const FormFieldOptionSchema = z.object({
  label: label(),
  value: text(200),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Must be a date in YYYY-MM-DD format." });

export const FormFieldValidationSchema = z.object({
  minLength: z.number().int().min(0).max(LIMITS.maxTextLength).optional(),
  maxLength: z.number().int().min(1).max(LIMITS.maxTextLength).optional(),
  min: z.number().optional().describe("Minimum value for number fields."),
  max: z.number().optional().describe("Maximum value for number fields."),
  minDate: isoDate.optional(),
  maxDate: isoDate.optional(),
  message: label().optional().describe("Custom error message shown when validation fails."),
});

export const FORM_FIELD_TYPES = [
  "text",
  "email",
  "number",
  "textarea",
  "select",
  "checkbox",
  "radio",
  "date",
] as const;

export const FormFieldSchema = z
  .object({
    type: z.enum(FORM_FIELD_TYPES),
    name: identifier().describe("Key of this field in the submitted values object."),
    label: label(),
    required: z.boolean().optional(),
    placeholder: label().optional(),
    description: text(500).optional().describe("Help text shown under the field."),
    options: z
      .array(FormFieldOptionSchema)
      .min(1)
      .max(LIMITS.maxItems)
      .optional()
      .describe("Required for select and radio fields."),
    defaultValue: z.union([text(LIMITS.maxCellLength), z.number(), z.boolean()]).optional(),
    validation: FormFieldValidationSchema.optional(),
  })
  .superRefine((field, ctx) => {
    if ((field.type === "select" || field.type === "radio") && !field.options?.length) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: `A ${field.type} field needs at least one option.`,
      });
    }
  });

export const FormBlockSchema = z
  .object({
    type: z.literal("form"),
    id: identifier().describe("Form id passed to onSubmit(formId, values)."),
    title: label().optional(),
    description: text(1000).optional(),
    fields: z.array(FormFieldSchema).min(1).max(LIMITS.maxFields),
    submitLabel: label(60).optional().describe('Defaults to "Submit".'),
    actionId: identifier()
      .optional()
      .describe("Action id emitted to onAction on submit. Defaults to the form id."),
  })
  .superRefine((form, ctx) => {
    const seen = new Set<string>();
    form.fields.forEach((field, index) => {
      if (seen.has(field.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["fields", index, "name"],
          message: `Duplicate field name "${field.name}".`,
        });
      }
      seen.add(field.name);
    });
  })
  .describe(
    "An accessible form. Values are validated client-side and handed to the host via onSubmit. The library never sends network requests.",
  );

export const ChartPointSchema = z.object({
  label: label(80),
  value: z.number(),
});

export const ChartSeriesSchema = z.object({
  name: label(80),
  data: z.array(ChartPointSchema).min(1).max(LIMITS.maxDataPoints),
});

export const ChartBlockSchema = z
  .object({
    type: z.literal("chart"),
    id: blockId().optional(),
    kind: z.enum(["bar", "line", "pie"]),
    title: label().describe("Chart title. Required: it is the chart's accessible name."),
    summary: text(1000)
      .optional()
      .describe(
        "One or two sentence text summary for screen readers. Generated automatically if omitted.",
      ),
    data: z
      .array(ChartPointSchema)
      .min(1)
      .max(LIMITS.maxDataPoints)
      .optional()
      .describe("Single series data. Provide either data or series."),
    series: z
      .array(ChartSeriesSchema)
      .min(1)
      .max(LIMITS.maxSeries)
      .optional()
      .describe("Multiple series sharing the same labels (bar and line only)."),
    unit: label(20).optional().describe('Unit appended to values, e.g. "%" or "USD".'),
  })
  .superRefine((chart, ctx) => {
    if (!chart.data && !chart.series) {
      ctx.addIssue({ code: "custom", path: ["data"], message: "Provide either data or series." });
    }
    if (chart.data && chart.series) {
      ctx.addIssue({
        code: "custom",
        path: ["series"],
        message: "Provide either data or series, not both.",
      });
    }
    if (chart.kind === "pie") {
      if (chart.series) {
        ctx.addIssue({
          code: "custom",
          path: ["series"],
          message: "Pie charts support a single data series only.",
        });
      }
      if (chart.data?.some((point) => point.value < 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["data"],
          message: "Pie chart values must not be negative.",
        });
      }
    }
  })
  .describe("A lightweight SVG bar, line or pie chart with a text alternative and data table.");

export const AlertBlockSchema = z
  .object({
    type: z.literal("alert"),
    id: blockId().optional(),
    variant: z.enum(["info", "success", "warning", "error"]).optional(),
    title: label().optional(),
    message: text(2_000),
  })
  .describe("A callout for information, success, warnings or errors.");

export const StatItemSchema = z.object({
  label: label(80),
  value: z.union([label(40), z.number()]),
  change: label(30).optional().describe('Change indicator text, e.g. "+12%".'),
  trend: z.enum(["up", "down", "neutral"]).optional(),
  description: label().optional(),
});

export const StatsBlockSchema = z
  .object({
    type: z.literal("stats"),
    id: blockId().optional(),
    items: z.array(StatItemSchema).min(1).max(12),
  })
  .describe("A row of key metrics.");

export const TimelineEventSchema = z.object({
  date: label(40).describe(
    'When it happened, e.g. "2024-03-15", "March 2024" or "Q1 2025". ISO dates (YYYY, YYYY-MM, YYYY-MM-DD) are also exposed as machine-readable values.',
  ),
  title: label(),
  description: text(LIMITS.maxCellLength).optional(),
  status: z
    .enum(["done", "current", "upcoming"])
    .optional()
    .describe('Progress state. At most one event should be "current".'),
});

export const TimelineBlockSchema = z
  .object({
    type: z.literal("timeline"),
    id: blockId().optional(),
    title: label()
      .optional()
      .describe("Heading shown above the timeline; also its accessible name."),
    events: z.array(TimelineEventSchema).min(1).max(LIMITS.maxItems),
    format: textFormat.optional().describe("Applies to event descriptions."),
  })
  .describe("A vertical, chronological list of dated events.");

// ---------------------------------------------------------------------------
// Container blocks
// ---------------------------------------------------------------------------

const childArray = <C extends z.ZodType>(child: C) =>
  z.array(child).max(LIMITS.maxChildren, {
    error: `A container may have at most ${LIMITS.maxChildren} children.`,
  });

/** Card factory; see the note at the top of the file. */
export const cardSchema = <C extends z.ZodType>(child: C) =>
  z
    .object({
      type: z.literal("card"),
      id: blockId().optional(),
      title: label().optional(),
      description: text(1_000).optional(),
      children: childArray(child).optional(),
      actions: z
        .array(ButtonPropsSchema)
        .max(LIMITS.maxActions)
        .optional()
        .describe("Footer buttons."),
    })
    .describe("A titled container with optional nested blocks and footer actions.");

/** Tabs factory; see the note at the top of the file. */
export const tabsSchema = <C extends z.ZodType>(child: C) =>
  z
    .object({
      type: z.literal("tabs"),
      id: blockId().optional(),
      label: label().optional().describe("Accessible name for the tab list."),
      tabs: z
        .array(
          z.object({
            id: identifier().optional(),
            label: label(60),
            children: childArray(child),
          }),
        )
        .min(1)
        .max(LIMITS.maxTabs),
    })
    .describe("Keyboard-accessible tabs, each containing nested blocks.");

/** Accordion factory; see the note at the top of the file. */
export const accordionSchema = <C extends z.ZodType>(child: C) =>
  z
    .object({
      type: z.literal("accordion"),
      id: blockId().optional(),
      items: z
        .array(
          z.object({
            title: label().describe("Visible summary of the collapsible section."),
            open: z
              .boolean()
              .optional()
              .describe("Whether the section starts expanded. Defaults to false."),
            children: childArray(child),
          }),
        )
        .min(1)
        .max(LIMITS.maxItems),
    })
    .describe("Collapsible sections, each with a summary and nested blocks.");

export const CardBlockShallowSchema = cardSchema(z.unknown());
export const TabsBlockShallowSchema = tabsSchema(z.unknown());
export const AccordionBlockShallowSchema = accordionSchema(z.unknown());

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TextBlock = z.infer<typeof TextBlockSchema>;
export type ButtonProps = z.infer<typeof ButtonPropsSchema>;
export type ButtonBlock = z.infer<typeof ButtonBlockSchema>;
export type TableColumn = z.infer<typeof TableColumnSchema>;
export type TableBlock = z.infer<typeof TableBlockSchema>;
export type ListBlock = z.infer<typeof ListBlockSchema>;
export type FormFieldOption = z.infer<typeof FormFieldOptionSchema>;
export type FormFieldValidation = z.infer<typeof FormFieldValidationSchema>;
export type FormField = z.infer<typeof FormFieldSchema>;
export type FormFieldType = FormField["type"];
export type FormBlock = z.infer<typeof FormBlockSchema>;
export type ChartPoint = z.infer<typeof ChartPointSchema>;
export type ChartSeries = z.infer<typeof ChartSeriesSchema>;
export type ChartBlock = z.infer<typeof ChartBlockSchema>;
export type AlertBlock = z.infer<typeof AlertBlockSchema>;
export type StatItem = z.infer<typeof StatItemSchema>;
export type StatsBlock = z.infer<typeof StatsBlockSchema>;
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
export type TimelineBlock = z.infer<typeof TimelineBlockSchema>;

type CardBase = z.infer<typeof CardBlockShallowSchema>;
type TabsBase = z.infer<typeof TabsBlockShallowSchema>;
type AccordionBase = z.infer<typeof AccordionBlockShallowSchema>;

export type CardBlock = Omit<CardBase, "children"> & { children?: Block[] };
export type TabItem = Omit<TabsBase["tabs"][number], "children"> & { children: Block[] };
export type TabsBlock = Omit<TabsBase, "tabs"> & { tabs: TabItem[] };
export type AccordionItem = Omit<AccordionBase["items"][number], "children"> & {
  children: Block[];
};
export type AccordionBlock = Omit<AccordionBase, "items"> & { items: AccordionItem[] };

/** Any built-in block. */
export type Block =
  | TextBlock
  | CardBlock
  | TableBlock
  | ListBlock
  | FormBlock
  | ChartBlock
  | AlertBlock
  | ButtonBlock
  | StatsBlock
  | TabsBlock
  | AccordionBlock
  | TimelineBlock;

export type BlockType = Block["type"];

// ---------------------------------------------------------------------------
// Strict (recursive) schemas
// ---------------------------------------------------------------------------

export const CardBlockSchema = cardSchema(z.lazy(() => BlockSchema));
export const TabsBlockSchema = tabsSchema(z.lazy(() => BlockSchema));
export const AccordionBlockSchema = accordionSchema(z.lazy(() => BlockSchema));

/** Names of all built-in block types, in documentation order. */
export const BUILTIN_BLOCK_TYPES = [
  "text",
  "card",
  "table",
  "list",
  "form",
  "chart",
  "alert",
  "button",
  "stats",
  "tabs",
  "accordion",
  "timeline",
] as const satisfies readonly BlockType[];

/** Strict schema for any single built-in block, children validated recursively. */
export const BlockSchema: z.ZodType<Block> = z.discriminatedUnion(
  "type",
  [
    TextBlockSchema,
    CardBlockSchema,
    TableBlockSchema,
    ListBlockSchema,
    FormBlockSchema,
    ChartBlockSchema,
    AlertBlockSchema,
    ButtonBlockSchema,
    StatsBlockSchema,
    TabsBlockSchema,
    AccordionBlockSchema,
    TimelineBlockSchema,
  ],
  {
    error: (issue) =>
      issue.code === "invalid_union"
        ? `Unknown block type. Expected one of: ${BUILTIN_BLOCK_TYPES.join(", ")}.`
        : undefined,
  },
);

/**
 * Shallow schemas used by the renderer: each block's own props are fully
 * validated, while nested children are validated individually later.
 */
export const shallowBlockSchemas = {
  text: TextBlockSchema,
  card: CardBlockShallowSchema,
  table: TableBlockSchema,
  list: ListBlockSchema,
  form: FormBlockSchema,
  chart: ChartBlockSchema,
  alert: AlertBlockSchema,
  button: ButtonBlockSchema,
  stats: StatsBlockSchema,
  tabs: TabsBlockShallowSchema,
  accordion: AccordionBlockShallowSchema,
  timeline: TimelineBlockSchema,
} as const satisfies Record<BlockType, z.ZodType>;
