"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useFormContext } from "@/components/forms/ActionForm";

interface FieldShellProps {
  label: string;
  name: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: (props: { id: string; invalid: boolean; describedBy?: string }) => ReactNode;
}

export function FieldShell({ label, name, required, hint, className, children }: FieldShellProps) {
  const id = useId();
  const { fieldErrors } = useFormContext();
  const errors = fieldErrors[name];
  const invalid = Boolean(errors?.length);
  const describedBy = invalid ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="req" aria-hidden="true">*</span>}
      </label>
      {children({ id, invalid, describedBy })}
      {invalid ? (
        <span id={`${id}-err`} className="field-error" role="alert">
          {errors![0]}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type InputFieldProps = { label: string; name: string; hint?: ReactNode; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "name">;

export function InputField({ label, name, hint, className, required, ...rest }: InputFieldProps) {
  return (
    <FieldShell label={label} name={name} required={required} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => (
        <input id={id} name={name} className="input" aria-invalid={invalid} aria-describedby={describedBy} required={required} {...rest} />
      )}
    </FieldShell>
  );
}

type SelectFieldProps = {
  label: string;
  name: string;
  hint?: ReactNode;
  className?: string;
  options: { value: string; label: string; disabled?: boolean }[];
  placeholder?: string;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "name">;

export function SelectField({ label, name, hint, className, options, placeholder, required, ...rest }: SelectFieldProps) {
  return (
    <FieldShell label={label} name={name} required={required} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => (
        <select id={id} name={name} className="select" aria-invalid={invalid} aria-describedby={describedBy} required={required} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

type TextareaFieldProps = { label: string; name: string; hint?: ReactNode; className?: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name">;

export function TextareaField({ label, name, hint, className, required, ...rest }: TextareaFieldProps) {
  return (
    <FieldShell label={label} name={name} required={required} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => (
        <textarea id={id} name={name} className="textarea" aria-invalid={invalid} aria-describedby={describedBy} required={required} {...rest} />
      )}
    </FieldShell>
  );
}

/** Error line for a field without its own input (e.g. a checkbox group). */
export function FieldErrorText({ name }: { name: string }) {
  const { fieldErrors } = useFormContext();
  const errors = fieldErrors[name];
  if (!errors?.length) return null;
  return (
    <span className="field-error" role="alert">
      {errors[0]}
    </span>
  );
}
