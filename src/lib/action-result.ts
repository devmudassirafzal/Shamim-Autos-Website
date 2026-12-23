import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { z } from 'zod';

/** What every form action answers. `fields` puts messages next to the right inputs. */
export type ActionResult<T = object> =
  ({ ok: true } & T) | { ok: false; message: string; fields?: Record<string, string> };

/** The first message for each field, keyed by its path. */
export const fieldErrors = (error: z.ZodError): Record<string, string> =>
  Object.fromEntries([...error.issues].reverse().map((issue) => [issue.path.join('.'), issue.message]));

export const invalid = (error: z.ZodError) =>
  ({ ok: false, message: 'Please check the marked fields.', fields: fieldErrors(error) }) as const;

/** A failed action with one message next to one field. */
export const fieldProblem = (field: string, message: string) =>
  ({
    ok: false,
    message: 'Please check the marked fields.',
    fields: { [field]: message } as Record<string, string>,
  }) as const;

export const TOO_MANY = {
  ok: false,
  message: 'Too many tries. Please wait a few minutes and try again.',
} as const;
export const SERVER_PROBLEM = {
  ok: false,
  message: 'Something went wrong on our side. Please try again.',
} as const;
export const OFFLINE = 'You seem to be offline. Check your connection and try again.';

/** Shows a failed action's field messages in the form. */
export function showFieldErrors<T extends FieldValues>(
  result: { fields?: Record<string, string> },
  setError: UseFormSetError<T>,
) {
  for (const [path, message] of Object.entries(result.fields ?? {})) setError(path as Path<T>, { message });
}
