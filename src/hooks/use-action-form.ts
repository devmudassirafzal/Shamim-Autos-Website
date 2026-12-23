'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { type DefaultValues, type FieldValues, useForm, type UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { type ActionResult, OFFLINE, showFieldErrors } from '@/lib/action-result';

type Options<In extends FieldValues, Out, R extends object> = {
  schema: z.ZodType<Out, In>;
  defaultValues: DefaultValues<In>;
  /** The server action. It checks the same schema again. */
  action: (values: In) => Promise<ActionResult<R>>;
  /** Gets what the action answered, such as the number of what it saved. */
  onDone?: (form: UseFormReturn<In, unknown, Out>, result: R) => void;
};

/** React Hook Form with a schema and a server action: field errors, one message, and loading and done states. */
export function useActionForm<In extends FieldValues, Out, R extends object = object>({
  schema,
  defaultValues,
  action,
  onDone,
}: Options<In, Out, R>) {
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues });
  const [message, setMessage] = useState<string>();
  const [done, setDone] = useState(false);

  const submit = form.handleSubmit(async () => {
    setMessage(undefined);
    setDone(false);
    try {
      const result = await action(form.getValues());
      if (result.ok) {
        setDone(true);
        onDone?.(form, result);
        return;
      }
      setMessage(result.message);
      showFieldErrors(result, form.setError);
    } catch {
      setMessage(OFFLINE);
    }
  });

  return { form, submit, message, done, pending: form.formState.isSubmitting };
}
