import { z } from "zod";
import { ownValue } from "../own";
import type { FormField } from "../schema/blocks";

/** Raw input state: strings for text-like inputs, booleans for checkboxes. */
export type RawFormValues = Record<string, string | boolean>;

/** Typed values handed to `onSubmit`. Empty number fields become `null`. */
export type FormValues = Record<string, string | number | boolean | null>;

/** Default English messages. Override per field with `validation.message`. */
export const defaultMessages = {
  required: "This field is required.",
  checkboxRequired: "Please check this box to continue.",
  email: "Enter a valid email address.",
  number: "Enter a valid number.",
  min: (min: number) => `Must be at least ${min}.`,
  max: (max: number) => `Must be at most ${max}.`,
  minLength: (n: number) => `Must be at least ${n} characters.`,
  maxLength: (n: number) => `Must be at most ${n} characters.`,
  option: "Choose one of the available options.",
  date: "Enter a valid date.",
  minDate: (d: string) => `Must be on or after ${d}.`,
  maxDate: (d: string) => `Must be on or before ${d}.`,
};

const emailSchema = z.email();

/**
 * Builds a Zod validator for one field from its schema definition. All rules
 * come from the block's own (already validated) props. Model-supplied regular
 * expressions are deliberately not supported, which rules out ReDoS.
 */
export function buildFieldValidator(field: FormField): z.ZodType<string | boolean> {
  const rules = field.validation ?? {};
  const custom = rules.message;

  if (field.type === "checkbox") {
    return z.boolean().superRefine((checked, ctx) => {
      if (field.required && !checked) {
        ctx.addIssue({ code: "custom", message: custom ?? defaultMessages.checkboxRequired });
      }
    });
  }

  return z.string().superRefine((raw, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message: custom ?? message });
    const value = raw.trim();

    if (value === "") {
      if (field.required) fail(defaultMessages.required);
      return;
    }

    switch (field.type) {
      case "email":
        if (!emailSchema.safeParse(value).success) return fail(defaultMessages.email);
        break;
      case "number": {
        const number = Number(value);
        if (!Number.isFinite(number)) return fail(defaultMessages.number);
        if (rules.min !== undefined && number < rules.min)
          return fail(defaultMessages.min(rules.min));
        if (rules.max !== undefined && number > rules.max)
          return fail(defaultMessages.max(rules.max));
        return;
      }
      case "select":
      case "radio":
        if (!field.options?.some((option) => option.value === raw))
          return fail(defaultMessages.option);
        return;
      case "date": {
        if (!isCalendarDate(value)) {
          return fail(defaultMessages.date);
        }
        // ISO dates compare correctly as strings.
        if (rules.minDate && value < rules.minDate)
          return fail(defaultMessages.minDate(rules.minDate));
        if (rules.maxDate && value > rules.maxDate)
          return fail(defaultMessages.maxDate(rules.maxDate));
        return;
      }
    }

    if (rules.minLength !== undefined && value.length < rules.minLength) {
      return fail(defaultMessages.minLength(rules.minLength));
    }
    if (rules.maxLength !== undefined && value.length > rules.maxLength) {
      return fail(defaultMessages.maxLength(rules.maxLength));
    }
  });
}

/** True for a real `YYYY-MM-DD` calendar date (rejects 2024-02-31). */
function isCalendarDate(value: string): boolean {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN;
  // Date.parse rolls impossible dates over (Feb 31 -> Mar 2), so round-trip it.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** Initial raw values from each field's `defaultValue`. */
export function initialValues(fields: readonly FormField[]): RawFormValues {
  const values: RawFormValues = {};
  for (const field of fields) {
    if (field.type === "checkbox") values[field.name] = field.defaultValue === true;
    else values[field.name] = field.defaultValue === undefined ? "" : String(field.defaultValue);
  }
  return values;
}

/** Validates one field. Returns the error message, or undefined when valid. */
export function validateField(
  field: FormField,
  value: string | boolean | undefined,
): string | undefined {
  const fallback = field.type === "checkbox" ? false : "";
  const result = buildFieldValidator(field).safeParse(value ?? fallback);
  return result.success ? undefined : result.error.issues[0]?.message;
}

export type FormValidationResult =
  { success: true; values: FormValues } | { success: false; errors: Record<string, string> };

/** Validates every field and converts raw input into typed values. */
export function validateForm(
  fields: readonly FormField[],
  raw: RawFormValues,
): FormValidationResult {
  const errors: Record<string, string> = {};
  const values: FormValues = {};

  for (const field of fields) {
    const value = ownValue(raw, field.name);
    const error = validateField(field, value);
    if (error) {
      errors[field.name] = error;
      continue;
    }
    if (field.type === "checkbox") values[field.name] = value === true;
    else if (field.type === "number") {
      const text = typeof value === "string" ? value.trim() : "";
      values[field.name] = text === "" ? null : Number(text);
    } else values[field.name] = typeof value === "string" ? value.trim() : "";
  }

  return Object.keys(errors).length > 0 ? { success: false, errors } : { success: true, values };
}
