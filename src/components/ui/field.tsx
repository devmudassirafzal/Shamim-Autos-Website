import { CircleAlert } from 'lucide-react';
import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const controlClasses =
  'w-full rounded-control border border-control bg-surface text-fg transition-[border-color,box-shadow,background-color] duration-fast placeholder:text-muted hover:border-fg focus-visible:border-accent-ink focus-visible:shadow-glow-sm focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-danger-ink';

type FieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
};

/** Label, hint and error for one control. Point the control's aria-describedby at `${htmlFor}-note`. */
export function Field({ label, htmlFor, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn('grid content-start gap-2', className)}>
      <label htmlFor={htmlFor} className="font-medium text-fg type-small">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${htmlFor}-note`}
          role={error ? 'alert' : undefined}
          className={cn('flex items-start gap-1.5 type-small', error ? 'text-danger-ink' : 'text-muted')}
        >
          {error && <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(controlClasses, 'h-12 px-4 type-body', className)} {...props} />
);

export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea className={cn(controlClasses, 'min-h-32 resize-y px-4 py-3 type-body', className)} {...props} />
);
