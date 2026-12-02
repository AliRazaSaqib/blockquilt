import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  BlockQuilt,
  BUILTIN_BLOCK_TYPES,
  createRegistry,
  defineBlock,
  type BlockComponentProps,
  type BlockQuiltError,
  type CardBlock,
} from "../src";
import { kitchenSink, nestedAccordions, nestedCards } from "./fixtures";
import { expectAccessible } from "./helpers";

describe("<BlockQuilt />", () => {
  it("renders every block type from a document without errors", async () => {
    const onError = vi.fn();
    const { container } = render(<BlockQuilt blocks={kitchenSink} onError={onError} />);
    for (const type of BUILTIN_BLOCK_TYPES) {
      expect(container.querySelector(`[data-blockquilt-block="${type}"]`)).not.toBeNull();
    }
    expect(onError).not.toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("accepts JSON strings, arrays and single blocks", () => {
    const { rerender } = render(<BlockQuilt blocks={JSON.stringify(kitchenSink)} />);
    expect(screen.getByRole("heading", { name: "Quarterly report" })).toBeInTheDocument();
    rerender(<BlockQuilt blocks={[{ type: "text", content: "From array" }]} />);
    expect(screen.getByText("From array")).toBeInTheDocument();
    rerender(<BlockQuilt blocks={{ type: "alert", message: "Single" }} />);
    expect(screen.getByText("Single")).toBeInTheDocument();
  });

  it("renders a fallback for unknown and invalid blocks but keeps valid ones", () => {
    const onError = vi.fn<(error: BlockQuiltError) => void>();
    render(
      <BlockQuilt
        onError={onError}
        fallback={(error) => <p>fallback:{error.code}</p>}
        blocks={[
          { type: "text", content: "valid" },
          { type: "marquee", content: "nope" },
          { type: "table", columns: "bad" },
          "not a block",
        ]}
      />,
    );
    expect(screen.getByText("valid")).toBeInTheDocument();
    expect(screen.getByText("fallback:UNKNOWN_BLOCK")).toBeInTheDocument();
    expect(screen.getAllByText("fallback:INVALID_BLOCK")).toHaveLength(2);
    const codes = onError.mock.calls.map(([error]) => error.code).sort();
    expect(codes).toEqual(["INVALID_BLOCK", "INVALID_BLOCK", "UNKNOWN_BLOCK"]);
    const tableError = onError.mock.calls.find(([e]) => e.blockType === "table")?.[0];
    expect(tableError?.path).toBe("blocks[2]");
    expect(tableError?.issues[0]?.path).toBe("blocks[2].columns");
  });

  it("isolates a bad child inside a valid card", () => {
    const onError = vi.fn();
    render(
      <BlockQuilt
        onError={onError}
        blocks={[
          {
            type: "card",
            title: "Parent",
            children: [
              { type: "text", content: "good child" },
              { type: "text", content: 42 },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByRole("region", { name: "Parent" })).toBeInTheDocument();
    expect(screen.getByText("good child")).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "INVALID_BLOCK", path: "blocks[0].children[1]" }),
    );
  });

  it("renders nested accordions through cards and routes child actions to the host", async () => {
    const onError = vi.fn();
    const onAction = vi.fn();
    const { container } = render(
      <BlockQuilt
        onError={onError}
        onAction={onAction}
        blocks={{
          type: "accordion",
          items: [
            {
              title: "Shipping",
              open: true,
              children: [
                {
                  type: "card",
                  title: "Delivery options",
                  children: [
                    {
                      type: "accordion",
                      items: [
                        {
                          title: "Express delivery",
                          open: true,
                          children: [
                            { type: "text", content: "Arrives tomorrow." },
                            {
                              type: "button",
                              id: "express",
                              label: "Choose express",
                              actionId: "choose-express",
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        }}
      />,
    );
    expect(container.querySelectorAll('[data-blockquilt-block="accordion"]')).toHaveLength(2);
    expect(screen.getByRole("region", { name: "Delivery options" })).toBeInTheDocument();
    expect(screen.getByText("Arrives tomorrow.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Choose express" }));
    expect(onAction).toHaveBeenCalledWith({
      source: "button",
      blockId: "express",
      actionId: "choose-express",
      payload: undefined,
    });
    expect(onError).not.toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("isolates invalid accordion children and reports their section paths", () => {
    const onError = vi.fn();
    render(
      <BlockQuilt
        onError={onError}
        fallback={(error) => <p>fallback:{error.code}</p>}
        blocks={{
          type: "accordion",
          items: [
            {
              title: "Shipping",
              open: true,
              children: [
                { type: "text", content: "Free delivery." },
                { type: "text", content: 42 },
              ],
            },
            { title: "Returns", open: true, children: [{ type: "text", content: "30 days." }] },
          ],
        }}
      />,
    );
    expect(screen.getByText("Shipping")).toBeInTheDocument();
    expect(screen.getByText("Free delivery.")).toBeInTheDocument();
    expect(screen.getByText("30 days.")).toBeInTheDocument();
    expect(screen.getByText("fallback:INVALID_BLOCK")).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "INVALID_BLOCK",
        path: "blocks[0].items[0].children[1]",
      }),
    );
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("enforces render-time depth limits through accordion sections", () => {
    const onError = vi.fn();
    const { container } = render(
      <BlockQuilt onError={onError} maxDepth={2} blocks={nestedAccordions(3)} />,
    );
    expect(container.querySelectorAll('[data-blockquilt-block="accordion"]')).toHaveLength(2);
    expect(screen.queryByText("deepest")).toBeNull();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "MAX_DEPTH",
        path: "blocks[0].items[0].children[0].items[0].children[0]",
      }),
    );
  });

  it("counts closed accordion children toward the render-time block budget", () => {
    const onError = vi.fn();
    render(
      <BlockQuilt
        onError={onError}
        maxBlocks={2}
        blocks={{
          type: "accordion",
          items: [
            { title: "Shipping", open: true, children: [{ type: "text", content: "One" }] },
            { title: "Returns", children: [{ type: "text", content: "Two" }] },
          ],
        }}
      />,
    );
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.queryByText("Two")).toBeNull();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "MAX_BLOCKS" }));
  });

  it("shows dev warnings by default outside production and hides them when disabled", () => {
    const { container, rerender } = render(
      <BlockQuilt onError={() => {}} blocks={[{ type: "nope" }]} />,
    );
    expect(container.querySelector('[data-blockquilt-fallback="UNKNOWN_BLOCK"]')).not.toBeNull();
    rerender(<BlockQuilt onError={() => {}} devWarnings={false} blocks={[{ type: "nope" }]} />);
    expect(container.querySelector("[data-blockquilt-fallback]")).toBeNull();
  });

  it("hides fallbacks in production builds", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const { container } = render(<BlockQuilt onError={() => {}} blocks={[{ type: "nope" }]} />);
      expect(container.querySelector("[data-blockquilt-fallback]")).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("warns on the console when no onError is given", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<BlockQuilt blocks={[{ type: "nope" }]} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("UNKNOWN_BLOCK"));
    warn.mockRestore();
  });

  it("reports document-level errors", () => {
    const onError = vi.fn();
    render(<BlockQuilt onError={onError} fallback={<p>broken</p>} blocks={'{"blocks": ['} />);
    expect(screen.getByText("broken")).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "INVALID_JSON" }));
  });

  it("enforces maxDepth at render time", () => {
    const onError = vi.fn();
    render(<BlockQuilt onError={onError} maxDepth={2} blocks={[nestedCards(3)]} />);
    expect(screen.queryByText("deepest")).toBeNull();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "MAX_DEPTH", path: "blocks[0].children[0].children[0]" }),
    );
  });

  it("enforces maxBlocks at render time", () => {
    const onError = vi.fn();
    const blocks = Array.from({ length: 5 }, (_, i) => ({ type: "text", content: `t${i}` }));
    render(<BlockQuilt onError={onError} maxBlocks={3} blocks={blocks} />);
    expect(screen.getByText("t2")).toBeInTheDocument();
    expect(screen.queryByText("t3")).toBeNull();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "MAX_BLOCKS" }));
  });

  it("reports each error only once across re-renders", () => {
    const onError = vi.fn();
    const { rerender } = render(<BlockQuilt onError={onError} blocks={[{ type: "nope" }]} />);
    rerender(<BlockQuilt onError={onError} blocks={[{ type: "nope" }]} />);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("routes button clicks and form submits to the host", async () => {
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    render(
      <BlockQuilt
        onAction={onAction}
        onSubmit={onSubmit}
        blocks={[
          { type: "button", label: "Ping", actionId: "ping" },
          { type: "form", id: "f", fields: [{ type: "text", name: "q", label: "Query" }] },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Ping" }));
    expect(onAction).toHaveBeenLastCalledWith(expect.objectContaining({ actionId: "ping" }));
    await userEvent.type(screen.getByLabelText("Query"), "hello");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledWith("f", { q: "hello" });
    expect(onAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: "form", formId: "f" }),
    );
  });

  it("supports component overrides and host classNames", () => {
    function MyCard({ block, renderBlocks }: BlockComponentProps<CardBlock>) {
      return (
        <article data-testid="my-card">
          {block.title}
          {renderBlocks?.(block.children, "children")}
        </article>
      );
    }
    render(
      <BlockQuilt
        components={{ card: MyCard }}
        classNames={{ text: "host-class" }}
        blocks={[{ type: "card", title: "Custom", children: [{ type: "text", content: "inner" }] }]}
      />,
    );
    expect(screen.getByTestId("my-card")).toHaveTextContent("Custom");
    expect(screen.getByText("inner")).toHaveClass("host-class");
  });

  it("supports custom block types through a registry", () => {
    const timeline = defineBlock({
      type: "timeline",
      schema: z.object({
        type: z.literal("timeline"),
        events: z.array(z.string().max(100)).max(10),
      }),
      component: ({ block }) => (
        <ol aria-label="Timeline">
          {block.events.map((event) => (
            <li key={event}>{event}</li>
          ))}
        </ol>
      ),
    });
    const registry = createRegistry([timeline]);
    expect(registry.has("timeline")).toBe(true);
    expect(registry.types()).toContain("text");

    const onError = vi.fn();
    render(
      <BlockQuilt
        registry={registry}
        onError={onError}
        blocks={[
          { type: "timeline", events: ["Founded", "Launched"] },
          { type: "timeline", events: "bad" },
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "Timeline" })).toHaveTextContent("FoundedLaunched");
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "INVALID_BLOCK", blockType: "timeline" }),
    );
  });

  it("can build a registry without built-ins", () => {
    const registry = createRegistry([], { includeBuiltins: false });
    expect(registry.types()).toEqual([]);
  });

  it("rejects invalid custom block type names", () => {
    expect(() =>
      defineBlock({
        type: "Bad Type",
        schema: z.object({ type: z.literal("Bad Type") }),
        component: () => null,
      }),
    ).toThrow(/invalid block type/);
  });

  it("isolates components that throw and recovers when the block changes", () => {
    const onError = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    function Boom({ block }: BlockComponentProps<CardBlock>): never | React.ReactElement {
      if (block.title === "boom") throw new Error("kaboom");
      return <p>recovered</p>;
    }
    const { rerender } = render(
      <BlockQuilt
        onError={onError}
        components={{ card: Boom }}
        fallback={(error) => <p>caught {error.code}</p>}
        blocks={[
          { type: "card", title: "boom" },
          { type: "text", content: "sibling" },
        ]}
      />,
    );
    expect(screen.getByText("caught RENDER_ERROR")).toBeInTheDocument();
    expect(screen.getByText("sibling")).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "RENDER_ERROR", path: "blocks[0]" }),
    );

    rerender(
      <BlockQuilt
        onError={onError}
        components={{ card: Boom }}
        blocks={[
          { type: "card", title: "fine" },
          { type: "text", content: "sibling" },
        ]}
      />,
    );
    expect(screen.getByText("recovered")).toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });

  it("uses block ids as stable keys, falling back to index for duplicates", () => {
    const { container } = render(
      <BlockQuilt
        blocks={[
          { type: "text", id: "a", content: "one" },
          { type: "text", id: "a", content: "two" },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-blockquilt-id="a"]')).toHaveLength(2);
  });

  it("marks the root busy while streaming and announces completion once", async () => {
    const { container, rerender } = render(
      <BlockQuilt blocks={[]} isStreaming pending={{ type: "table" }} />,
    );
    const root = container.querySelector("[data-blockquilt-root]") as HTMLElement;
    expect(root).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector('[data-blockquilt-skeleton="table"]')).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("");

    await act(async () => {
      rerender(<BlockQuilt blocks={[{ type: "text", content: "done" }]} isStreaming={false} />);
    });
    expect(root).not.toHaveAttribute("aria-busy");
    expect(container.querySelector("[data-blockquilt-skeleton]")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Response ready.");
  });

  it("does not announce for static renders", () => {
    render(<BlockQuilt blocks={[{ type: "text", content: "static" }]} />);
    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});
