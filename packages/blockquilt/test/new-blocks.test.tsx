import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BlockQuilt, isAllowedImageHost, parseBlocks } from "../src";
import { expectAccessible } from "./helpers";

describe("code block", () => {
  const block = {
    type: "code",
    language: "ts",
    title: "route.ts",
    code: 'const a = "<script>alert(1)</script>";\n\tconsole.log(a);',
  };

  it("shows code as text, keeps whitespace and is accessible", async () => {
    const { container } = render(<BlockQuilt blocks={[block]} />);
    const code = container.querySelector("pre code");
    expect(code?.textContent).toBe(block.code);
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("figure", { name: "route.ts" })).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("copies the code and announces it", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<BlockQuilt blocks={[block]} />);
    await user.click(screen.getByRole("button", { name: "Copy route.ts" }));
    expect(writeText).toHaveBeenCalledWith(block.code);
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("validates the language label", () => {
    expect(parseBlocks({ type: "code", code: "x", language: "c++" }).success).toBe(true);
    expect(parseBlocks({ type: "code", code: "x", language: "<b>" }).success).toBe(false);
  });
});

describe("image block", () => {
  const image = {
    type: "image",
    src: "https://images.example.com/a.png",
    alt: "Sales chart",
    caption: "Q4",
  };

  it("shows the alt text, not the image, when the host is not allowed", async () => {
    const { container } = render(<BlockQuilt blocks={[image]} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Sales chart" })).toBeInTheDocument();
    expect(screen.getByText("Q4")).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("loads allowed hosts lazily without a referrer", async () => {
    const { container } = render(
      <BlockQuilt blocks={[image]} imageHosts={["images.example.com"]} />,
    );
    const img = screen.getByRole("img", { name: "Sales chart" });
    expect(img.tagName).toBe("IMG");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    await expectAccessible(container);
  });

  it("accepts a custom policy function", () => {
    const { container } = render(
      <BlockQuilt blocks={[image]} imageHosts={(url) => url.pathname.endsWith(".png")} />,
    );
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("requires https and alt text", () => {
    expect(parseBlocks({ ...image, src: "http://images.example.com/a.png" }).success).toBe(false);
    expect(parseBlocks({ ...image, src: "data:image/png;base64,AAAA" }).success).toBe(false);
    expect(parseBlocks({ type: "image", src: image.src }).success).toBe(false);
  });

  it("matches host patterns exactly", () => {
    const url = (s: string) => new URL(s);
    expect(isAllowedImageHost(["*.example.com"], url("https://a.example.com/x"))).toBe(true);
    expect(isAllowedImageHost(["*.example.com"], url("https://example.com/x"))).toBe(false);
    expect(isAllowedImageHost(["*.example.com"], url("https://badexample.com/x"))).toBe(false);
    expect(isAllowedImageHost(["example.com"], url("https://EXAMPLE.com/x"))).toBe(true);
    expect(isAllowedImageHost([], url("https://example.com/x"))).toBe(false);
    expect(isAllowedImageHost(["*"], url("https://anything.test/x"))).toBe(true);
  });
});

describe("progress block", () => {
  it("exposes each bar's value and readable text", async () => {
    const { container } = render(
      <BlockQuilt
        blocks={[
          {
            type: "progress",
            title: "Goals",
            items: [
              { label: "Sales target", value: 7200, max: 10000, valueLabel: "$7.2k of $10k" },
              { label: "Overshoot", value: 150 },
            ],
          },
        ]}
      />,
    );
    const sales = screen.getByRole("progressbar", { name: "Sales target" });
    expect(sales).toHaveAttribute("aria-valuenow", "7200");
    expect(sales).toHaveAttribute("aria-valuemax", "10000");
    expect(sales).toHaveAttribute("aria-valuetext", "$7.2k of $10k");
    // Values above max are clamped to 100%.
    const over = screen.getByRole("progressbar", { name: "Overshoot" });
    expect(over).toHaveAttribute("aria-valuenow", "100");
    expect(over).toHaveAttribute("aria-valuetext", "100%");
    await expectAccessible(container);
  });

  it("rejects negative values and a zero max", () => {
    expect(parseBlocks({ type: "progress", items: [{ label: "x", value: -1 }] }).success).toBe(
      false,
    );
    expect(
      parseBlocks({ type: "progress", items: [{ label: "x", value: 1, max: 0 }] }).success,
    ).toBe(false);
  });
});

describe("keyvalue block", () => {
  it("renders a named description list with readable values", async () => {
    const { container } = render(
      <BlockQuilt
        blocks={[
          {
            type: "keyvalue",
            title: "Order #1042",
            format: "markdown",
            items: [
              { label: "Status", value: "**Shipped**" },
              { label: "Total", value: 120.5 },
              { label: "Gift wrap", value: false },
              { label: "Tracking", value: "[Track](javascript:alert(1))" },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByRole("region", { name: "Order #1042" })).toBeInTheDocument();
    const terms = [...container.querySelectorAll("dt")].map((dt) => dt.textContent);
    const values = [...container.querySelectorAll("dd")].map((dd) => dd.textContent);
    expect(terms).toEqual(["Status", "Total", "Gift wrap", "Tracking"]);
    expect(values).toEqual(["Shipped", "120.5", "No", "Track"]);
    expect(container.querySelector("strong")).not.toBeNull();
    expect(container.querySelector('a[href^="javascript"]')).toBeNull();
    await expectAccessible(container);
  });
});
