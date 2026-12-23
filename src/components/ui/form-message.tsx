import { CircleAlert, CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The result of a form, shown above or below its button. */
export const FormMessage = ({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success';
  children: ReactNode;
}) => {
  const Icon = tone === 'error' ? CircleAlert : CircleCheck;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-control border p-3 type-body',
        tone === 'error' ? 'border-danger-ink/50 text-danger-ink' : 'border-accent-ink/50',
      )}
    >
      <Icon className={cn('mt-1 size-4 shrink-0', tone === 'success' && 'text-accent-ink')} aria-hidden />
      <span>{children}</span>
    </p>
  );
};
