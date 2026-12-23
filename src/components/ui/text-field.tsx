'use client';

import type { ComponentProps } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { Field, Input } from './field';

// The two extra types let forms whose schema changes the values (trimmed text, checked numbers) be passed in.
type TextFieldProps<T extends FieldValues, C, O> = Omit<ComponentProps<'input'>, 'form' | 'name'> & {
  form: UseFormReturn<T, C, O>;
  name: Path<T>;
  label: string;
  hint?: string;
};

/** A labelled input connected to a React Hook Form form, with its error message. */
export function TextField<T extends FieldValues, C, O>({
  form,
  name,
  label,
  hint,
  className,
  ...props
}: TextFieldProps<T, C, O>) {
  const error = form.getFieldState(name, form.formState).error?.message;
  const id = `field-${name}`;
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} className={className}>
      <Input
        id={id}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...props}
        {...form.register(name)}
      />
    </Field>
  );
}
