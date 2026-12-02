import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type { FormValues } from "../components/form-validation";
import { BlockSkeleton } from "../components/Skeleton";
import { cx } from "../components/styles";
import type { BlockComponentProps, BlockQuiltAction } from "../components/types";
import { createError, summarizeIssues, toIssues, type BlockQuiltError } from "../errors";
import { ownValue } from "../own";
import { prepareInput } from "../parse";
import type { Block, BlockType } from "../schema/blocks";
import { LIMITS } from "../schema/limits";
import { childBlockArrays } from "../schema/walk";
import { isProduction } from "./env";
import { BlockErrorBoundary } from "./ErrorBoundary";
import { DefaultFallback } from "./Fallback";
import { ImagePolicyContext, isAllowedImageHost, type ImagePolicy } from "./image-policy";
import { getDefaultRegistry, type BlockRegistry } from "./registry";

/** Component overrides for built-in (typed) or custom block types. */
export type BlockComponents = {
  [K in BlockType]?: ComponentType<BlockComponentProps<Extract<Block, { type: K }>>>;
} & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom block props are user-defined
  [type: string]: ComponentType<BlockComponentProps<any>> | undefined;
};

/** Info about a block that is still streaming in. */
export interface PendingBlock {
  /** The block's `type`, if it has streamed in already. */
  type?: string;
}

export interface BlockQuiltProps {
  /**
   * The model output: a document, an array of blocks, a single block or a
   * JSON string of any of these. Validated at runtime.
   */
  blocks: unknown;
  /** Override or extend components by block type (registry pattern). */
  components?: BlockComponents;
  /** Custom block registry from `createRegistry()`. Defaults to built-ins. */
  registry?: BlockRegistry;
  /** Called when a button is clicked or a form is submitted. */
  onAction?: (action: BlockQuiltAction) => void;
  /** Called with validated values when a form is submitted. */
  onSubmit?: (formId: string, values: FormValues) => void;
  /** Called once per problem (invalid block, unknown type, render error, ...). */
  onError?: (error: BlockQuiltError) => void;
  /**
   * Rendered in place of blocks that fail. When provided it is shown in every
   * environment. When omitted, a dev warning is shown in development and
   * nothing is rendered in production.
   */
  fallback?: ReactNode | ((error: BlockQuiltError) => ReactNode);
  /** Show the built-in dev warning fallback. Defaults to `NODE_ENV !== "production"`. */
  devWarnings?: boolean;
  /** Maximum nesting depth (default 5). Deeper blocks render the fallback. */
  maxDepth?: number;
  /** Maximum total blocks (default 200). Extra blocks render nothing and report MAX_BLOCKS. */
  maxBlocks?: number;
  /** Extra classes per block type, from the host app (the model can never set classes). */
  classNames?: Partial<Record<string, string>>;
  /** Classes for the root container. */
  className?: string;
  /**
   * Image hosts allowed to load in `image` blocks, e.g. `["images.example.com",
   * "*.cdn.example.com"]`, or a function. Default: none, so images show their
   * alt text instead. Images load automatically, so a prompt-injected model
   * could leak data through an image URL; only list hosts you trust, and use
   * `"*"` (any https host) only if that risk is acceptable for your app.
   */
  imageHosts?: readonly string[] | ImagePolicy;
  /** True while the model is still streaming. Sets aria-busy and shows a skeleton. */
  isStreaming?: boolean;
  /** The block currently streaming in, used to pick a matching skeleton. */
  pending?: PendingBlock | null;
  /**
   * Message announced politely to screen readers when streaming finishes.
   * Set to `false` to disable. Default: "Response ready."
   */
  completionMessage?: string | false;
}

interface RenderContext {
  registry: BlockRegistry;
  components: BlockComponents;
  classNames: Partial<Record<string, string>>;
  maxDepth: number;
  overflow: ReadonlySet<unknown>;
  emitAction: (action: BlockQuiltAction) => void;
  report: (error: BlockQuiltError) => void;
  renderFallback: (error: BlockQuiltError) => ReactNode;
}

const Ctx = createContext<RenderContext | null>(null);

/**
 * Renders model-generated JSON as safe, accessible React UI.
 *
 * Every block is validated on its own: unknown types, invalid props, blocks
 * nested too deeply and components that throw are replaced by a fallback and
 * reported to `onError`. The rest of the response still renders.
 */
export function BlockQuilt({
  blocks,
  components,
  registry,
  onAction,
  onSubmit,
  onError,
  fallback,
  devWarnings,
  maxDepth = LIMITS.maxDepth,
  maxBlocks = LIMITS.maxBlocks,
  classNames,
  className,
  isStreaming = false,
  pending,
  completionMessage = "Response ready.",
  imageHosts,
}: BlockQuiltProps) {
  const imagePolicy = useMemo<ImagePolicy>(
    () =>
      typeof imageHosts === "function"
        ? imageHosts
        : (url) => isAllowedImageHost(imageHosts ?? [], url),
    [imageHosts],
  );
  const prepared = useMemo(() => prepareInput(blocks), [blocks]);
  const rawBlocks = prepared.ok ? prepared.blocks : EMPTY;
  const overflow = useMemo(() => findOverflow(rawBlocks, maxBlocks), [rawBlocks, maxBlocks]);

  // Latest-handler refs keep the context stable across re-renders.
  const handlers = useRef({ onAction, onSubmit, onError });
  useEffect(() => {
    handlers.current = { onAction, onSubmit, onError };
  });

  const reported = useRef(new Set<string>());
  const report = useCallback((error: BlockQuiltError) => {
    const key = `${error.code}|${error.path}|${error.message}`;
    if (reported.current.has(key)) return;
    reported.current.add(key);
    if (handlers.current.onError) handlers.current.onError(error);
    else if (!isProduction())
      console.warn(`[blockquilt] ${error.code} at ${error.path}: ${error.message}`);
  }, []);

  const emitAction = useCallback((action: BlockQuiltAction) => {
    handlers.current.onAction?.(action);
    if (action.source === "form" && action.formId) {
      handlers.current.onSubmit?.(action.formId, (action.payload ?? {}) as FormValues);
    }
  }, []);

  const showDevWarnings = devWarnings ?? !isProduction();
  const renderFallback = useCallback(
    (error: BlockQuiltError): ReactNode => {
      if (typeof fallback === "function") return fallback(error);
      if (fallback !== undefined) return fallback;
      return showDevWarnings ? <DefaultFallback error={error} /> : null;
    },
    [fallback, showDevWarnings],
  );

  const context = useMemo<RenderContext>(
    () => ({
      registry: registry ?? getDefaultRegistry(),
      components: components ?? {},
      classNames: classNames ?? {},
      maxDepth,
      overflow,
      emitAction,
      report,
      renderFallback,
    }),
    [registry, components, classNames, maxDepth, overflow, emitAction, report, renderFallback],
  );

  useEffect(() => {
    if (!prepared.ok) report(prepared.error);
  }, [prepared, report]);

  useEffect(() => {
    if (overflow.size > 0) {
      report(
        createError(
          "MAX_BLOCKS",
          `Document exceeds ${maxBlocks} blocks; ${overflow.size} block(s) were not rendered.`,
        ),
      );
    }
  }, [overflow, maxBlocks, report]);

  return (
    <ImagePolicyContext.Provider value={imagePolicy}>
      <Ctx.Provider value={context}>
        <div
          data-blockquilt-root=""
          aria-busy={isStreaming || undefined}
          className={cx("flex flex-col gap-4 text-bq-fg", className)}
        >
          {prepared.ok ? (
            <BlockList blocks={rawBlocks} depth={1} path="blocks" />
          ) : (
            renderFallback(prepared.error)
          )}
          {isStreaming && pending && <BlockSkeleton type={pending.type} />}
          <CompletionAnnouncer isStreaming={isStreaming} message={completionMessage} />
        </div>
      </Ctx.Provider>
    </ImagePolicyContext.Provider>
  );
}

const EMPTY: unknown[] = [];

/**
 * Announces completion once when streaming ends, instead of on every token.
 * The live region is always mounted so screen readers pick up the change.
 */
function CompletionAnnouncer({
  isStreaming,
  message,
}: {
  isStreaming: boolean;
  message: string | false;
}) {
  const [text, setText] = useState("");
  const wasStreaming = useRef(isStreaming);

  useEffect(() => {
    if (isStreaming) setText("");
    else if (wasStreaming.current && message) setText(message);
    wasStreaming.current = isStreaming;
  }, [isStreaming, message]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {text}
    </div>
  );
}

const NO_OVERFLOW: ReadonlySet<unknown> = new Set();

/**
 * Pre-order walk marking every block beyond the `maxBlocks` budget. Returns a
 * shared empty set when nothing overflows, so the render context stays stable
 * while a response streams in.
 */
function findOverflow(blocks: readonly unknown[], maxBlocks: number): ReadonlySet<unknown> {
  const overflow = new Set<unknown>();
  let count = 0;
  const stack = [...blocks].reverse();
  while (stack.length > 0) {
    const block = stack.pop();
    count += 1;
    if (count > maxBlocks) {
      overflow.add(block);
      continue;
    }
    const nested = childBlockArrays(block);
    for (let n = nested.length - 1; n >= 0; n -= 1) {
      const group = nested[n] as { blocks: unknown[] };
      for (let i = group.blocks.length - 1; i >= 0; i -= 1) stack.push(group.blocks[i]);
    }
  }
  return overflow.size === 0 ? NO_OVERFLOW : overflow;
}

/** Stable React keys: block ids when present and unique, else the index. */
function blockKeys(blocks: readonly unknown[]): string[] {
  const seen = new Set<string>();
  return blocks.map((block, index) => {
    const id =
      typeof block === "object" && block !== null ? (block as { id?: unknown }).id : undefined;
    if (typeof id === "string" && !seen.has(id)) {
      seen.add(id);
      return `id:${id}`;
    }
    return `i:${index}`;
  });
}

function BlockList({
  blocks,
  depth,
  path,
}: {
  blocks: readonly unknown[] | undefined;
  depth: number;
  path: string;
}) {
  const keys = useMemo(() => blockKeys(blocks ?? EMPTY), [blocks]);
  if (!blocks || blocks.length === 0) return null;
  return (
    <>
      {blocks.map((block, index) => (
        <BlockNode key={keys[index]} raw={block} depth={depth} path={`${path}[${index}]`} />
      ))}
    </>
  );
}

type Resolution =
  | {
      ok: true;
      type: string;
      block: { type: string };
      component: ComponentType<BlockComponentProps<{ type: string }>>;
    }
  | { ok: false; error: BlockQuiltError }
  | { ok: "skip" };

function resolve(raw: unknown, depth: number, path: string, ctx: RenderContext): Resolution {
  if (ctx.overflow.has(raw)) return { ok: "skip" };

  const type =
    typeof raw === "object" && raw !== null && typeof (raw as { type?: unknown }).type === "string"
      ? (raw as { type: string }).type
      : undefined;

  if (type === undefined) {
    return {
      ok: false,
      error: createError("INVALID_BLOCK", "A block must be an object with a string `type`.", {
        path,
      }),
    };
  }
  if (depth > ctx.maxDepth) {
    return {
      ok: false,
      error: createError(
        "MAX_DEPTH",
        `Block is nested deeper than the maximum of ${ctx.maxDepth}.`,
        {
          path,
          blockType: type,
        },
      ),
    };
  }

  const definition = ctx.registry.get(type);
  if (!definition) {
    return {
      ok: false,
      error: createError(
        "UNKNOWN_BLOCK",
        `Unknown block type "${type.slice(0, 40)}". Registered types: ${ctx.registry.types().join(", ")}.`,
        { path, blockType: type.slice(0, 40) },
      ),
    };
  }

  const result = definition.schema.safeParse(raw);
  if (!result.success) {
    const issues = toIssues(result.error, path);
    return {
      ok: false,
      error: createError(
        "INVALID_BLOCK",
        `Invalid "${type}" block: ${summarizeIssues(issues, 3)}`,
        {
          path,
          blockType: type,
          issues,
        },
      ),
    };
  }

  const component = (ownValue(ctx.components, type) ?? definition.component) as ComponentType<
    BlockComponentProps<{ type: string }>
  >;
  return { ok: true, type, block: result.data, component };
}

/**
 * Memoized so a block only re-renders when its own raw value changes. With the
 * identity-preserving `prepareInput`, finished blocks stay untouched while a
 * response streams in.
 */
const BlockNode = memo(function BlockNode({
  raw,
  depth,
  path,
}: {
  raw: unknown;
  depth: number;
  path: string;
}) {
  const ctx = useContext(Ctx) as RenderContext;
  const resolution = useMemo(() => resolve(raw, depth, path, ctx), [raw, depth, path, ctx]);

  useEffect(() => {
    if (resolution.ok === false) ctx.report(resolution.error);
  }, [resolution, ctx]);

  const renderBlocks = useCallback(
    (children: readonly unknown[] | undefined, suffix: string) => (
      <BlockList blocks={children} depth={depth + 1} path={`${path}.${suffix}`} />
    ),
    [depth, path],
  );

  if (resolution.ok === "skip") return null;
  if (resolution.ok === false) return <>{ctx.renderFallback(resolution.error)}</>;

  const { component: Component, block, type } = resolution;
  return (
    <BlockErrorBoundary
      path={path}
      blockType={type}
      resetKey={raw}
      onError={ctx.report}
      renderFallback={ctx.renderFallback}
    >
      <Component
        block={block}
        className={ownValue(ctx.classNames, type)}
        renderBlocks={renderBlocks}
        emitAction={ctx.emitAction}
      />
    </BlockErrorBoundary>
  );
});
