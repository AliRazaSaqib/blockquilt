import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BlockForm } from "../src/components/Form";
import { validateField, validateForm } from "../src/components/form-validation";
import type { FormBlock, FormField } from "../src/schema";
import { kitchenSink } from "./fixtures";
import { expectAccessible } from "./helpers";

const signup = kitchenSink.blocks.find((b) => b.type === "form") as FormBlock;

describe("BlockForm", () => {
  it("renders every field type with programmatic labels", async () => {
    const { container } = render(<BlockForm block={signup} />);
    expect(screen.getByRole("form", { name: "Sign up" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute("type", "text");
    expect(screen.getByRole("textbox", { name: /Email/ })).toHaveAttribute("type", "email");
    expect(screen.getByLabelText(/Age/)).toHaveAttribute("type", "number");
    expect(screen.getByLabelText(/Bio/).tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText(/Plan/).tagName).toBe("SELECT");
    expect(screen.getByRole("group", { name: "Preferred contact" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Start date/)).toHaveAttribute("type", "date");
    expect(screen.getByRole("checkbox", { name: /I accept the terms/ })).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("shows accessible errors and focuses the first invalid field", async () => {
    const emitAction = vi.fn();
    const { container } = render(<BlockForm block={signup} emitAction={emitAction} />);
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    const name = screen.getByLabelText(/Full name/);
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("This field is required.");
    expect(name).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("3 fields need attention.");
    expect(emitAction).not.toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("revalidates live after the first attempt and submits typed values", async () => {
    const emitAction = vi.fn();
    render(<BlockForm block={signup} emitAction={emitAction} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await user.type(screen.getByLabelText(/Full name/), "  Ada Lovelace ");
    expect(screen.getByLabelText(/Full name/)).not.toHaveAttribute("aria-invalid");

    await user.type(screen.getByRole("textbox", { name: /Email/ }), "not-an-email");
    await user.tab();
    expect(screen.getByRole("textbox", { name: /Email/ })).toHaveAccessibleDescription(
      "Enter a valid email address.",
    );
    await user.clear(screen.getByRole("textbox", { name: /Email/ }));
    await user.type(screen.getByRole("textbox", { name: /Email/ }), "ada@example.com");

    await user.type(screen.getByLabelText(/Age/), "36");
    await user.selectOptions(screen.getByLabelText(/Plan/), "pro");
    await user.click(screen.getByRole("radio", { name: "Phone" }));
    await user.click(screen.getByRole("checkbox", { name: /I accept the terms/ }));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(emitAction).toHaveBeenCalledWith({
      actionId: "signup",
      source: "form",
      formId: "signup",
      payload: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        age: 36,
        bio: "",
        plan: "pro",
        contact: "phone",
        start: "",
        terms: true,
      },
      label: "Sign up",
    });
    expect(screen.getByRole("status")).toHaveTextContent("Form submitted.");
  });

  it("uses defaults, custom submit action ids and help text", async () => {
    const emitAction = vi.fn();
    const block: FormBlock = {
      type: "form",
      id: "prefs",
      actionId: "save-prefs",
      fields: [
        {
          type: "text",
          name: "city",
          label: "City",
          defaultValue: "Lahore",
          description: "Where you live",
        },
        { type: "checkbox", name: "news", label: "Newsletter", defaultValue: true },
        { type: "number", name: "n", label: "Count" },
      ],
    };
    render(<BlockForm block={block} emitAction={emitAction} />);
    expect(screen.getByRole("form", { name: "Form" })).toBeInTheDocument();
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Where you live");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(emitAction).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: "save-prefs",
        payload: { city: "Lahore", news: true, n: null },
      }),
    );
  });

  it("focuses the radio group when it is the first invalid field", async () => {
    const block: FormBlock = {
      type: "form",
      id: "r",
      fields: [
        {
          type: "radio",
          name: "size",
          label: "Size",
          required: true,
          options: [
            { label: "S", value: "s" },
            { label: "M", value: "m" },
          ],
        },
      ],
    };
    render(<BlockForm block={block} />);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("radio", { name: "S" })).toHaveFocus();
    const group = screen.getByRole("group", { name: "Size" });
    expect(group).toHaveAccessibleDescription("This field is required.");
    expect(group).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("status")).toHaveTextContent("1 field needs attention.");
  });
});

describe("BlockForm hardening", () => {
  it("handles a field named like an Object.prototype member", async () => {
    const emitAction = vi.fn();
    const block: FormBlock = {
      type: "form",
      id: "f",
      fields: [{ type: "text", name: "toString", label: "Nickname", required: true }],
    };
    render(<BlockForm block={block} emitAction={emitAction} />);
    const input = screen.getByLabelText(/Nickname/);
    expect(input).not.toHaveAttribute("aria-invalid");
    await userEvent.type(input, "Ali");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(emitAction).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { toString: "Ali" } }),
    );
  });

  it("submits identical values only once (double click)", async () => {
    const emitAction = vi.fn();
    const block: FormBlock = {
      type: "form",
      id: "f",
      fields: [{ type: "text", name: "city", label: "City", defaultValue: "Lahore" }],
    };
    render(<BlockForm block={block} emitAction={emitAction} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    await userEvent.dblClick(submit);
    expect(emitAction).toHaveBeenCalledTimes(1);
    await userEvent.type(screen.getByLabelText("City"), "!");
    await userEvent.click(submit);
    expect(emitAction).toHaveBeenCalledTimes(2);
  });
});

describe("form validation", () => {
  const field = (overrides: Partial<FormField>): FormField =>
    ({ type: "text", name: "f", label: "F", ...overrides }) as FormField;

  it("rejects impossible calendar dates", () => {
    const f = field({ type: "date", name: "d", label: "D" });
    expect(validateField(f, "2024-02-31")).toMatch(/valid date/);
    expect(validateField(f, "2023-02-29")).toMatch(/valid date/);
    expect(validateField(f, "2024-13-01")).toMatch(/valid date/);
    expect(validateField(f, "2024-02-29")).toBeUndefined();
  });

  it("validates lengths", () => {
    const f = field({ validation: { minLength: 2, maxLength: 3 } });
    expect(validateField(f, "a")).toMatch(/at least 2/);
    expect(validateField(f, "abcd")).toMatch(/at most 3/);
    expect(validateField(f, "abc")).toBeUndefined();
    expect(validateField(f, "")).toBeUndefined();
  });

  it("validates numbers and ranges", () => {
    const f = field({ type: "number", validation: { min: 1, max: 10 } });
    expect(validateField(f, "abc")).toMatch(/valid number/);
    expect(validateField(f, "0")).toMatch(/at least 1/);
    expect(validateField(f, "11")).toMatch(/at most 10/);
    expect(validateField(f, "5")).toBeUndefined();
  });

  it("validates dates", () => {
    const f = field({ type: "date", validation: { minDate: "2024-01-01", maxDate: "2024-12-31" } });
    expect(validateField(f, "nope")).toMatch(/valid date/);
    expect(validateField(f, "2023-12-31")).toMatch(/on or after/);
    expect(validateField(f, "2025-01-01")).toMatch(/on or before/);
    expect(validateField(f, "2024-06-01")).toBeUndefined();
  });

  it("validates select options against the schema", () => {
    const f = field({ type: "select", options: [{ label: "A", value: "a" }] });
    expect(validateField(f, "injected")).toMatch(/available options/);
    expect(validateField(f, "a")).toBeUndefined();
  });

  it("uses custom messages and checkbox rules", () => {
    expect(validateField(field({ required: true, validation: { message: "Custom!" } }), "")).toBe(
      "Custom!",
    );
    expect(validateField(field({ type: "checkbox", required: true }), false)).toMatch(/check/);
    expect(validateField(field({ type: "checkbox" }), undefined)).toBeUndefined();
  });

  it("returns all errors from validateForm", () => {
    const result = validateForm(
      [field({ name: "a", required: true }), field({ name: "b", type: "email" })],
      { a: "", b: "x" },
    );
    expect(result).toEqual({
      success: false,
      errors: { a: "This field is required.", b: "Enter a valid email address." },
    });
  });
});
