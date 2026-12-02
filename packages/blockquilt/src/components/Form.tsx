import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { FormBlock, FormField } from "../schema/blocks";
import { buttonClasses } from "./Button";
import { initialValues, validateField, validateForm, type RawFormValues } from "./form-validation";
import { ownValue } from "../own";
import { cx, focusRing, surface } from "./styles";
import type { BlockComponentProps } from "./types";

const inputClasses = cx(
  "block w-full rounded-bq-sm border border-bq-input bg-bq-surface px-3 py-2 text-sm text-bq-fg",
  "placeholder:text-bq-fg-muted aria-[invalid=true]:border-bq-error",
  focusRing,
);

/**
 * Renders a `form` block with keyboard-first, accessible fields:
 * - every input has a programmatic label, help text and error message
 *   wired up through `aria-describedby` / `aria-invalid`
 * - validation runs on submit, then live on change and blur
 * - on a failed submit, focus moves to the first invalid field and a polite
 *   status message announces how many fields need attention
 * - valid values are passed to the host via `emitAction`; there are no
 *   network calls
 */
export function BlockForm({ block, className, emitAction }: BlockComponentProps<FormBlock>) {
  const baseId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<RawFormValues>(() => initialValues(block.fields));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("");
  const [focusRequest, setFocusRequest] = useState(0);
  // Values of the last successful submit, so a double click submits once.
  const submitted = useRef("");

  useEffect(() => {
    if (focusRequest === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>(
        ':is(input,select,textarea)[aria-invalid="true"],[data-blockquilt-invalid]',
      )
      ?.focus();
  }, [focusRequest]);

  const update = (field: FormField, value: string | boolean) => {
    setValues((prev) => ({ ...prev, [field.name]: value }));
    if (attempted || ownValue(errors, field.name)) {
      setErrors((prev) => withError(prev, field.name, validateField(field, value)));
    }
  };

  const onBlur = (field: FormField) => {
    if (!attempted) return;
    setErrors((prev) =>
      withError(prev, field.name, validateField(field, ownValue(values, field.name))),
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    const result = validateForm(block.fields, values);
    if (!result.success) {
      setErrors(result.errors);
      const count = Object.keys(result.errors).length;
      setStatus(`${count} field${count === 1 ? " needs" : "s need"} attention.`);
      setFocusRequest((n) => n + 1);
      return;
    }
    setErrors({});
    const key = JSON.stringify(result.values);
    if (key === submitted.current) return;
    submitted.current = key;
    setStatus("Form submitted.");
    emitAction?.({
      actionId: block.actionId ?? block.id,
      source: "form",
      formId: block.id,
      payload: result.values,
      label: block.title,
    });
  };

  const titleId = `${baseId}-title`;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      data-blockquilt-block="form"
      data-blockquilt-id={block.id}
      aria-labelledby={block.title ? titleId : undefined}
      aria-label={block.title ? undefined : "Form"}
      className={cx(surface, "flex flex-col gap-5 p-5", className)}
    >
      {(block.title || block.description) && (
        <div className="space-y-1">
          {block.title && (
            <h3 id={titleId} className="text-lg font-semibold">
              {block.title}
            </h3>
          )}
          {block.description && <p className="text-sm text-bq-fg-muted">{block.description}</p>}
        </div>
      )}

      {block.fields.map((field) => (
        <Field
          key={field.name}
          id={`${baseId}-${field.name}`}
          field={field}
          value={ownValue(values, field.name)}
          error={ownValue(errors, field.name)}
          onChange={(value) => update(field, value)}
          onBlur={() => onBlur(field)}
        />
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClasses("primary")}>
          {block.submitLabel ?? "Submit"}
        </button>
        <p role="status" aria-live="polite" className="text-sm text-bq-fg-muted">
          {status}
        </p>
      </div>
    </form>
  );
}

function withError(errors: Record<string, string>, name: string, error: string | undefined) {
  if (error) return { ...errors, [name]: error };
  if (!Object.hasOwn(errors, name)) return errors;
  const next = { ...errors };
  delete next[name];
  return next;
}

interface FieldProps {
  id: string;
  field: FormField;
  value: string | boolean | undefined;
  error: string | undefined;
  onChange: (value: string | boolean) => void;
  onBlur: () => void;
}

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-bq-error">
      {" "}
      *
    </span>
  );
}

function Field({ id, field, value, error, onChange, onBlur }: FieldProps) {
  const helpId = field.description ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  const invalid = error ? true : undefined;

  const help = field.description && (
    <p id={helpId} className="text-xs text-bq-fg-muted">
      {field.description}
    </p>
  );
  const errorText = error && (
    <p id={errorId} className="text-sm font-medium text-bq-error">
      {error}
    </p>
  );

  if (field.type === "checkbox") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-start gap-2">
          <input
            id={id}
            name={field.name}
            type="checkbox"
            checked={value === true}
            required={field.required}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.checked)}
            onBlur={onBlur}
            className={cx("mt-0.5 size-4 shrink-0 accent-bq-primary", focusRing)}
          />
          <label htmlFor={id} className="text-sm text-bq-fg">
            {field.label}
            {field.required && <RequiredMark />}
          </label>
        </div>
        {help}
        {errorText}
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <fieldset
        aria-describedby={describedBy}
        aria-invalid={invalid}
        className="flex flex-col gap-2"
      >
        <legend className="mb-1 text-sm font-medium text-bq-fg">
          {field.label}
          {field.required && <RequiredMark />}
        </legend>
        {field.options?.map((option, index) => {
          const optionId = `${id}-${index}`;
          return (
            <div key={option.value} className="flex items-center gap-2">
              <input
                id={optionId}
                name={field.name}
                type="radio"
                value={option.value}
                checked={value === option.value}
                required={field.required}
                data-blockquilt-invalid={invalid && index === 0 ? "" : undefined}
                onChange={() => onChange(option.value)}
                onBlur={onBlur}
                className={cx("size-4 accent-bq-primary", focusRing)}
              />
              <label htmlFor={optionId} className="text-sm text-bq-fg">
                {option.label}
              </label>
            </div>
          );
        })}
        {help}
        {errorText}
      </fieldset>
    );
  }

  const common = {
    id,
    name: field.name,
    required: field.required,
    placeholder: field.placeholder,
    "aria-invalid": invalid,
    "aria-describedby": describedBy,
    onBlur,
    className: inputClasses,
  };
  const stringValue = typeof value === "string" ? value : "";

  let control;
  if (field.type === "textarea") {
    control = (
      <textarea
        {...common}
        rows={4}
        value={stringValue}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  } else if (field.type === "select") {
    control = (
      <select {...common} value={stringValue} onChange={(event) => onChange(event.target.value)}>
        <option value="">{field.placeholder ?? "Select an option"}</option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else {
    const rules = field.validation;
    control = (
      <input
        {...common}
        type={field.type}
        value={stringValue}
        inputMode={field.type === "number" ? "decimal" : undefined}
        autoComplete={field.type === "email" ? "email" : undefined}
        min={
          field.type === "number" ? rules?.min : field.type === "date" ? rules?.minDate : undefined
        }
        max={
          field.type === "number" ? rules?.max : field.type === "date" ? rules?.maxDate : undefined
        }
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-bq-fg">
        {field.label}
        {field.required && <RequiredMark />}
      </label>
      {control}
      {help}
      {errorText}
    </div>
  );
}
