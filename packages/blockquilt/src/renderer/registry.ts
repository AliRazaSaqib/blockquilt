import type { ComponentType } from "react";
import type { z } from "zod";
import { BlockAlert } from "../components/Alert";
import { BlockButton } from "../components/Button";
import { BlockCard } from "../components/Card";
import { BlockChart } from "../components/Chart";
import { BlockCode } from "../components/Code";
import { BlockForm } from "../components/Form";
import { BlockImage } from "../components/Image";
import { BlockKeyValue } from "../components/KeyValue";
import { BlockList } from "../components/List";
import { BlockProgress } from "../components/Progress";
import { BlockStats } from "../components/Stats";
import { BlockTable } from "../components/Table";
import { BlockTabs } from "../components/Tabs";
import { BlockText } from "../components/Text";
import { BlockTimeline } from "../components/Timeline";
import type { BlockComponentProps } from "../components/types";
import { shallowBlockSchemas, type Block, type BlockType } from "../schema/blocks";

/** A block type: its runtime schema plus the component that renders it. */
export interface BlockDefinition<B extends { type: string } = { type: string }> {
  type: B["type"];
  /** Validates a single raw block. Unknown keys should be stripped (z.object default). */
  schema: z.ZodType<B>;
  component: ComponentType<BlockComponentProps<B>>;
}

/**
 * Defines a custom block type with full type inference.
 *
 * ```tsx
 * const timeline = defineBlock({
 *   type: "timeline",
 *   schema: z.object({ type: z.literal("timeline"), events: z.array(z.string()).max(20) }),
 *   component: ({ block }) => <ol>{block.events.map((e) => <li key={e}>{e}</li>)}</ol>,
 * });
 * ```
 */
export function defineBlock<S extends z.ZodType<{ type: string }>>(definition: {
  type: z.output<S>["type"];
  schema: S;
  component: ComponentType<BlockComponentProps<z.output<S>>>;
}): BlockDefinition<z.output<S>> {
  // "constructor" and "prototype" name built-in object members, so they are reserved.
  if (!/^(?!(?:constructor|prototype)$)[a-z][a-z0-9-]{0,39}$/.test(definition.type)) {
    throw new Error(
      `blockquilt: invalid block type "${definition.type}". Use lowercase letters, digits and dashes.`,
    );
  }
  return definition as unknown as BlockDefinition<z.output<S>>;
}

/** A lookup of block definitions by type. */
export interface BlockRegistry {
  get(type: string): BlockDefinition | undefined;
  has(type: string): boolean;
  /** All registered type names. */
  types(): string[];
}

export interface CreateRegistryOptions {
  /** Include the built-in blocks (default true). */
  includeBuiltins?: boolean;
}

type BuiltinComponents = {
  [K in BlockType]: ComponentType<BlockComponentProps<Extract<Block, { type: K }>>>;
};

/** The built-in block components, keyed by type. */
export const builtinComponents: BuiltinComponents = {
  text: BlockText,
  card: BlockCard,
  table: BlockTable,
  list: BlockList,
  form: BlockForm,
  chart: BlockChart,
  alert: BlockAlert,
  button: BlockButton,
  stats: BlockStats,
  tabs: BlockTabs,
  timeline: BlockTimeline,
  code: BlockCode,
  image: BlockImage,
  progress: BlockProgress,
  keyvalue: BlockKeyValue,
};

function builtinDefinitions(): BlockDefinition[] {
  return (Object.keys(builtinComponents) as BlockType[]).map(
    (type) =>
      ({
        type,
        schema: shallowBlockSchemas[type],
        component: builtinComponents[type],
      }) as unknown as BlockDefinition,
  );
}

/**
 * Creates a block registry. Custom definitions override built-ins with the
 * same type.
 *
 * ```tsx
 * const registry = createRegistry([timeline]);
 * <BlockQuilt blocks={json} registry={registry} />
 * ```
 */
export function createRegistry(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- definitions are heterogeneous by design
  definitions: ReadonlyArray<BlockDefinition<any>> = [],
  options: CreateRegistryOptions = {},
): BlockRegistry {
  const map = new Map<string, BlockDefinition>();
  if (options.includeBuiltins !== false) {
    for (const definition of builtinDefinitions()) map.set(definition.type, definition);
  }
  for (const definition of definitions) map.set(definition.type, definition as BlockDefinition);

  return {
    get: (type) => map.get(type),
    has: (type) => map.has(type),
    types: () => [...map.keys()],
  };
}

let defaultRegistry: BlockRegistry | undefined;

/** The shared registry of built-in blocks (created lazily). */
export function getDefaultRegistry(): BlockRegistry {
  defaultRegistry ??= createRegistry();
  return defaultRegistry;
}
