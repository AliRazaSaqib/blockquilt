import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BlockAccordion } from "../src/components/Accordion";
import { BlockAlert } from "../src/components/Alert";
import { BlockButton } from "../src/components/Button";
import { BlockCard } from "../src/components/Card";
import { BlockChart } from "../src/components/Chart";
import { BlockList } from "../src/components/List";
import { BlockSkeleton } from "../src/components/Skeleton";
import { BlockStats } from "../src/components/Stats";
import { BlockTable } from "../src/components/Table";
import { BlockTabs } from "../src/components/Tabs";
import { BlockText } from "../src/components/Text";
import { BlockTimeline } from "../src/components/Timeline";
import type { AccordionBlock, ChartBlock } from "../src/schema";
import { expectAccessible } from "./helpers";

describe("BlockText", () => {
  it("renders body, caption and heading variants accessibly", async () => {
    const { container } = render(
      <div>
        <BlockText block={{ type: "text", content: "Title", variant: "heading", level: 3 }} />
        <BlockText block={{ type: "text", content: "Body" }} />
        <BlockText block={{ type: "text", content: "Caption", variant: "caption" }} />
      </div>,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Title" })).toBeInTheDocument();
    expect(screen.getByText("Body").tagName).toBe("P");
    expect(container.querySelector('[data-blockquilt-block="text"]')).not.toBeNull();
    await expectAccessible(container);
  });

  it("clamps heading levels and applies className", () => {
    render(
      <BlockText
        className="custom"
        block={{ type: "text", content: "Clamped", variant: "heading", level: 6 }}
      />,
    );
    const heading = screen.getByRole("heading", { level: 6 });
    expect(heading).toHaveClass("custom");
  });

  it("renders HTML-looking content as literal text", () => {
    const { container } = render(
      <BlockText block={{ type: "text", content: "<img src=x onerror=alert(1)>" }} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  });

  it("renders limited markdown with safe links", async () => {
    const { container } = render(
      <BlockText
        block={{
          type: "text",
          format: "markdown",
          content: "**bold** *it* `code` [ok](https://example.com) [bad](javascript:alert(1))",
        }}
      />,
    );
    expect(container.querySelector("strong")).toHaveTextContent("bold");
    expect(container.querySelector("em")).toHaveTextContent("it");
    expect(container.querySelector("code")).toHaveTextContent("code");
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://example.com");
    expect(links[0]).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByText(/bad/)).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("BlockButton", () => {
  it("emits an action with payload on click", async () => {
    const emitAction = vi.fn();
    const { container } = render(
      <BlockButton
        emitAction={emitAction}
        block={{ type: "button", id: "b1", label: "Buy", actionId: "buy", payload: { sku: "x" } }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Buy" }));
    expect(emitAction).toHaveBeenCalledWith({
      actionId: "buy",
      source: "button",
      payload: { sku: "x" },
      blockId: "b1",
    });
    await expectAccessible(container);
  });

  it("is keyboard operable and respects disabled", async () => {
    const emitAction = vi.fn();
    render(
      <>
        <BlockButton
          emitAction={emitAction}
          block={{ type: "button", label: "Go", actionId: "go" }}
        />
        <BlockButton
          emitAction={emitAction}
          block={{
            type: "button",
            label: "Nope",
            actionId: "nope",
            disabled: true,
            variant: "danger",
          }}
        />
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Go" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(emitAction).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Nope" }));
    expect(emitAction).toHaveBeenCalledTimes(1);
  });
});

describe("BlockCard", () => {
  it("renders a named section with children and footer actions", async () => {
    const emitAction = vi.fn();
    const renderBlocks = vi.fn(() => <p>child content</p>);
    const { container } = render(
      <BlockCard
        emitAction={emitAction}
        renderBlocks={renderBlocks}
        block={{
          type: "card",
          title: "Plan",
          description: "Details",
          children: [{ type: "text", content: "x" }],
          actions: [{ label: "Choose", actionId: "choose" }],
        }}
      />,
    );
    const region = screen.getByRole("region", { name: "Plan" });
    expect(within(region).getByText("child content")).toBeInTheDocument();
    expect(renderBlocks).toHaveBeenCalledWith([{ type: "text", content: "x" }], "children");
    await userEvent.click(screen.getByRole("button", { name: "Choose" }));
    expect(emitAction).toHaveBeenCalledWith(expect.objectContaining({ actionId: "choose" }));
    await expectAccessible(container);
  });

  it("renders untitled cards as plain containers", () => {
    const { container } = render(<BlockCard block={{ type: "card", description: "Only text" }} />);
    expect(container.querySelector("section")).toBeNull();
  });
});

describe("BlockAccordion", () => {
  const block: AccordionBlock = {
    type: "accordion",
    id: "faq",
    items: [
      { title: "Shipping", children: [{ type: "text", content: "Free delivery." }] },
      { title: "Returns", open: true, children: [{ type: "text", content: "Within 30 days." }] },
      { title: "More", open: false, children: [] },
    ],
  };

  it("renders native, accessible disclosures with initial open states and child paths", async () => {
    const renderBlocks = vi.fn((_blocks: readonly unknown[] | undefined, path: string) => (
      <p>{path}</p>
    ));
    const { container } = render(
      <BlockAccordion block={block} renderBlocks={renderBlocks} className="custom" />,
    );
    const sections = container.querySelectorAll("details");
    expect(sections).toHaveLength(3);
    expect(sections[0]).not.toHaveAttribute("open");
    expect(sections[1]).toHaveAttribute("open");
    expect(sections[2]).not.toHaveAttribute("open");
    for (const [index, item] of block.items.entries()) {
      expect(sections[index]?.firstElementChild?.tagName).toBe("SUMMARY");
      expect(sections[index]?.firstElementChild).toHaveTextContent(item.title);
      expect(renderBlocks).toHaveBeenCalledWith(item.children, `items[${index}].children`);
    }
    expect(container.firstElementChild).toHaveAttribute("data-blockquilt-block", "accordion");
    expect(container.firstElementChild).toHaveAttribute("data-blockquilt-id", "faq");
    expect(container.firstElementChild).toHaveClass("custom");
    await expectAccessible(container);
  });

  it("opens and closes each section independently", async () => {
    const user = userEvent.setup();
    const { container } = render(<BlockAccordion block={block} />);
    const sections = container.querySelectorAll("details");
    await user.click(screen.getByText("Shipping"));
    expect(sections[0]).toHaveAttribute("open");
    expect(sections[1]).toHaveAttribute("open");
    await user.click(screen.getByText("Returns"));
    expect(sections[0]).toHaveAttribute("open");
    expect(sections[1]).not.toHaveAttribute("open");
    await user.click(screen.getByText("Shipping"));
    expect(sections[0]).not.toHaveAttribute("open");
  });

  it("keeps the summary controls in keyboard tab order", async () => {
    const user = userEvent.setup();
    render(<BlockAccordion block={block} />);
    for (const title of ["Shipping", "Returns", "More"]) {
      await user.tab();
      expect(screen.getByText(title)).toHaveFocus();
    }
  });

  it("preserves child form state when a section closes and reopens", async () => {
    const user = userEvent.setup();
    render(
      <BlockAccordion
        block={{ type: "accordion", items: [{ title: "Delivery", open: true, children: [] }] }}
        renderBlocks={() => <input aria-label="Delivery note" />}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Delivery note" });
    await user.type(input, "Leave at the door");
    await user.click(screen.getByText("Delivery"));
    expect(input).toBeInTheDocument();
    await user.click(screen.getByText("Delivery"));
    expect(screen.getByRole("textbox", { name: "Delivery note" })).toBe(input);
    expect(input).toHaveValue("Leave at the door");
  });
});

describe("BlockTable", () => {
  it("renders a captioned, focusable, accessible table", async () => {
    const { container } = render(
      <BlockTable
        block={{
          type: "table",
          caption: "Sales",
          columns: [
            { key: "q", label: "Quarter" },
            { key: "v", label: "Value", align: "right" },
            { key: "ok", label: "OK", align: "center" },
          ],
          rows: [
            { q: "Q1", v: 10, ok: true },
            { q: "Q2", v: null, ok: false },
          ],
        }}
      />,
    );
    const table = screen.getByRole("table", { name: "Sales" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
    expect(within(table).getByText("Yes")).toBeInTheDocument();
    expect(within(table).getByText("No value")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sales" })).toHaveAttribute("tabindex", "0");
    await expectAccessible(container);
  });

  it("shows an empty state", async () => {
    const { container } = render(
      <BlockTable block={{ type: "table", columns: [{ key: "a", label: "A" }], rows: [] }} />,
    );
    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Data table" })).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("BlockList", () => {
  it("renders ordered and unordered lists", async () => {
    const { container } = render(
      <div>
        <BlockList block={{ type: "list", items: ["a", "b"] }} />
        <BlockList block={{ type: "list", items: ["**c**"], ordered: true, format: "markdown" }} />
      </div>,
    );
    expect(container.querySelector("ul")?.children).toHaveLength(2);
    expect(container.querySelector("ol strong")).toHaveTextContent("c");
    await expectAccessible(container);
  });
});

describe("BlockTimeline", () => {
  it("renders a named, ordered list of events with status text", async () => {
    const { container } = render(
      <BlockTimeline
        block={{
          type: "timeline",
          id: "plan",
          title: "Launch plan",
          events: [
            { date: "2025-01", title: "Beta", status: "done" },
            { date: "2025-03-15", title: "Launch", status: "current", description: "Go live" },
            { date: "Q3 2025", title: "Enterprise", status: "upcoming" },
          ],
        }}
      />,
    );
    const list = screen.getByRole("list", { name: "Launch plan" });
    expect(list.tagName).toBe("OL");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Completed");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[1]).toHaveTextContent("Go live");
    expect(items[2]).toHaveTextContent("Upcoming");
    expect(container.querySelector('[data-blockquilt-id="plan"]')).not.toBeNull();
    await expectAccessible(container);
  });

  it("only uses <time> for valid ISO dates", () => {
    const { container } = render(
      <BlockTimeline
        block={{
          type: "timeline",
          events: [
            { date: "2025", title: "A" },
            { date: "2025-02-28", title: "B" },
            { date: "2025-13", title: "C" },
            { date: "Spring 2026", title: "D" },
          ],
        }}
      />,
    );
    const times = [...container.querySelectorAll("time")].map((t) => t.getAttribute("dateTime"));
    expect(times).toEqual(["2025", "2025-02-28"]);
    expect(screen.getByText("Spring 2026")).toBeInTheDocument();
    expect(screen.getByRole("list")).not.toHaveAttribute("aria-labelledby");
  });

  it("renders descriptions as text, with markdown only when enabled", () => {
    const { container } = render(
      <div>
        <BlockTimeline
          block={{
            type: "timeline",
            events: [{ date: "2025", title: "A", description: "<b>x</b>" }],
          }}
        />
        <BlockTimeline
          block={{
            type: "timeline",
            format: "markdown",
            events: [{ date: "2025", title: "B", description: "**bold**" }],
          }}
        />
      </div>,
    );
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText("<b>x</b>")).toBeInTheDocument();
    expect(container.querySelector("strong")).toHaveTextContent("bold");
  });
});

describe("BlockAlert", () => {
  it.each(["info", "success", "warning", "error"] as const)(
    "renders the %s variant with a non-color cue",
    async (variant) => {
      const { container } = render(
        <BlockAlert block={{ type: "alert", variant, title: "Title", message: "Message" }} />,
      );
      const note = screen.getByRole("note");
      expect(note).toHaveAttribute("data-blockquilt-variant", variant);
      expect(note.textContent).toMatch(new RegExp(`^${variant}:`, "i"));
      await expectAccessible(container);
    },
  );

  it("defaults to info and works without a title", () => {
    render(<BlockAlert block={{ type: "alert", message: "Plain" }} />);
    expect(screen.getByRole("note")).toHaveTextContent("Info: Plain");
  });
});

describe("BlockStats", () => {
  it("renders metrics as a description list with trend text", async () => {
    const { container } = render(
      <BlockStats
        block={{
          type: "stats",
          items: [
            { label: "Revenue", value: "$1M", change: "+5%", trend: "up", description: "YoY" },
            { label: "Churn", value: 2, change: "-1%", trend: "down" },
            { label: "NPS", value: 50 },
          ],
        }}
      />,
    );
    expect(container.querySelector("dl")).not.toBeNull();
    expect(screen.getByText("Increased:")).toBeInTheDocument();
    expect(screen.getByText("Decreased:")).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("BlockTabs", () => {
  const block = {
    type: "tabs" as const,
    label: "Pricing",
    tabs: [
      { label: "Monthly", children: [] },
      { label: "Yearly", children: [] },
      { label: "Lifetime", children: [] },
    ],
  };

  it("follows the ARIA tabs pattern", async () => {
    const renderBlocks = vi.fn((_blocks: readonly unknown[] | undefined, path: string) => (
      <p>{path}</p>
    ));
    const { container } = render(<BlockTabs block={block} renderBlocks={renderBlocks} />);
    const tabs = screen.getAllByRole("tab");
    expect(screen.getByRole("tablist", { name: "Pricing" })).toBeInTheDocument();
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("tabs[0].children");
    await expectAccessible(container);
  });

  it("supports arrow, Home and End keys with wrap-around", async () => {
    render(<BlockTabs block={block} />);
    const tabs = screen.getAllByRole("tab");
    await userEvent.click(tabs[0] as HTMLElement);
    await userEvent.keyboard("{ArrowRight}");
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(tabs[2]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tabs[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(tabs[2]).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(tabs[0]).toHaveFocus();
    await userEvent.keyboard("a");
    expect(tabs[0]).toHaveFocus();
  });
});

describe("BlockChart", () => {
  const bar: ChartBlock = {
    type: "chart",
    kind: "bar",
    title: "Sales",
    unit: "k",
    data: [
      { label: "Q1", value: 100 },
      { label: "Q2", value: -20 },
      { label: "A very long quarter label", value: 50 },
    ],
  };

  it("renders an SVG image with a generated text summary and data table", async () => {
    const { container } = render(<BlockChart block={bar} />);
    const img = screen.getByRole("img");
    expect(img).toHaveAccessibleName(/Sales/);
    expect(img).toHaveAccessibleName(/Highest: Q1 at 100 k/);
    expect(container.querySelectorAll("rect")).toHaveLength(3);
    expect(screen.getByRole("table", { name: "Data for Sales" })).toBeInTheDocument();
    expect(screen.getByText("Show data table")).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("uses a provided summary", () => {
    render(<BlockChart block={{ ...bar, summary: "Sales peaked in Q1." }} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(/Sales peaked in Q1\./);
  });

  it("renders multi-series line charts with a legend", async () => {
    const { container } = render(
      <BlockChart
        block={{
          type: "chart",
          kind: "line",
          title: "Traffic",
          series: [
            {
              name: "Visitors",
              data: [
                { label: "Jan", value: 1 },
                { label: "Feb", value: 3 },
              ],
            },
            {
              name: "Signups",
              data: [
                { label: "Jan", value: 0.5 },
                { label: "Mar", value: 2 },
              ],
            },
          ],
        }}
      />,
    );
    expect(container.querySelectorAll("path")).toHaveLength(2);
    expect(screen.getByRole("img")).toHaveAccessibleName(/comparing 2 series/);
    expect(screen.getAllByText("Visitors").length).toBeGreaterThan(0);
    await expectAccessible(container);
  });

  it("renders grouped multi-series bars", () => {
    const { container } = render(
      <BlockChart
        block={{
          type: "chart",
          kind: "bar",
          title: "Grouped",
          series: [
            { name: "A", data: [{ label: "x", value: 1 }] },
            {
              name: "B",
              data: [
                { label: "x", value: 2 },
                { label: "y", value: 3 },
              ],
            },
          ],
        }}
      />,
    );
    expect(container.querySelectorAll("rect")).toHaveLength(3);
  });

  it("renders pie charts, including a single full slice", async () => {
    const { container, rerender } = render(
      <BlockChart
        block={{
          type: "chart",
          kind: "pie",
          title: "Share",
          data: [
            { label: "A", value: 3 },
            { label: "B", value: 1 },
          ],
        }}
      />,
    );
    expect(container.querySelectorAll("svg path")).toHaveLength(2);
    expect(screen.getByText("A (75%)")).toBeInTheDocument();
    await expectAccessible(container);

    rerender(
      <BlockChart
        block={{ type: "chart", kind: "pie", title: "All", data: [{ label: "Only", value: 5 }] }}
      />,
    );
    expect(container.querySelector("svg circle")).not.toBeNull();
  });

  it("thins out x-axis labels when there are many", () => {
    const data = Array.from({ length: 40 }, (_, i) => ({ label: `d${i}`, value: i }));
    const { container } = render(
      <BlockChart block={{ type: "chart", kind: "line", title: "Daily", data }} />,
    );
    const axisLabels = Array.from(container.querySelectorAll("svg text")).filter((t) =>
      /^d\d+$/.test(t.textContent ?? ""),
    );
    expect(axisLabels.length).toBeLessThanOrEqual(12);
  });
});

describe("BlockSkeleton", () => {
  it("is hidden from assistive tech", () => {
    const { container } = render(<BlockSkeleton type="table" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el).toHaveAttribute("data-blockquilt-skeleton", "table");
    render(<BlockSkeleton />);
  });
});
