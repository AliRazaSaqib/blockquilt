import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  BlockQuilt,
  formatIssuesForModel,
  parseBlocks,
  toModelMessage,
  type BlockQuiltError,
} from "../src";

describe("toModelMessage", () => {
  it("describes a button click with its label and data", () => {
    expect(
      toModelMessage({
        actionId: "choose-plan",
        source: "button",
        label: "Choose Pro",
        payload: { plan: "pro" },
      }),
    ).toBe('The user clicked "Choose Pro" (action "choose-plan") with data {"plan":"pro"}.');
  });

  it("falls back to the action id and omits empty data", () => {
    expect(toModelMessage({ actionId: "refresh", source: "button", payload: {} })).toBe(
      'The user clicked "refresh".',
    );
  });

  it("lists submitted form values", () => {
    expect(
      toModelMessage({
        actionId: "signup",
        formId: "signup",
        source: "form",
        label: "Sign up",
        payload: { email: "a@b.co", plan: "pro" },
      }),
    ).toBe(
      'The user submitted the form "Sign up" (action "signup") with these values:\n{\n  "email": "a@b.co",\n  "plan": "pro"\n}',
    );
  });

  it("caps very long messages", () => {
    const message = toModelMessage(
      { actionId: "x", source: "form", payload: { notes: "y".repeat(10_000) } },
      { maxLength: 100 },
    );
    expect(message).toHaveLength(100);
    expect(message.endsWith("…")).toBe(true);
  });

  it("receives the label from real buttons and forms", async () => {
    const onAction = vi.fn();
    render(
      <BlockQuilt
        onAction={onAction}
        blocks={[
          { type: "button", label: "Download report", actionId: "download" },
          {
            type: "form",
            id: "f",
            title: "Feedback",
            fields: [{ type: "text", name: "note", label: "Note", defaultValue: "Great" }],
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Download report" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onAction.mock.calls.map(([action]) => toModelMessage(action))).toEqual([
      'The user clicked "Download report" (action "download").',
      'The user submitted the form "Feedback" (action "f") with these values:\n{\n  "note": "Great"\n}',
    ]);
  });
});

describe("formatIssuesForModel", () => {
  it("lists each validation problem with its path", () => {
    const result = parseBlocks({
      version: "1",
      blocks: [
        { type: "chart", kind: "bar", title: "Sales", data: [] },
        { type: "button", label: "Go" },
      ],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const message = formatIssuesForModel(result.error);
    expect(message).toMatch(/^Your previous answer could not be fully rendered\. Problems:\n- /);
    expect(message).toContain("- blocks[0]");
    expect(message).toContain("- blocks[1].actionId");
    expect(message.endsWith("keeping every block that was already valid.")).toBe(true);
  });

  it("uses the message for errors without issues and removes duplicates", () => {
    const error: BlockQuiltError = {
      code: "UNKNOWN_BLOCK",
      message: 'Unknown block type "video".',
      path: "blocks[2]",
      issues: [],
    };
    const json: BlockQuiltError = {
      code: "INVALID_JSON",
      message: "Input is not valid JSON: Unexpected end of input",
      path: "$",
      issues: [],
    };
    expect(formatIssuesForModel([error, error, json])).toBe(
      [
        "Your previous answer could not be fully rendered. Problems:",
        '- blocks[2]: Unknown block type "video".',
        "- Input is not valid JSON: Unexpected end of input",
        'Reply with the complete corrected JSON document only ({"version":"1","blocks":[...]}), keeping every block that was already valid.',
      ].join("\n"),
    );
  });

  it("limits the number of listed problems", () => {
    const errors = Array.from({ length: 15 }, (_, i): BlockQuiltError => ({
      code: "INVALID_BLOCK",
      message: `bad ${i}`,
      path: `blocks[${i}]`,
      issues: [],
    }));
    const message = formatIssuesForModel(errors, { maxIssues: 3 });
    expect(message.match(/^- /gm)).toHaveLength(4);
    expect(message).toContain("- …and 12 more");
  });
});
