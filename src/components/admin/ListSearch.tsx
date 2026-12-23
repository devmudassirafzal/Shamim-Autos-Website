import { Search } from 'lucide-react';
import { controlClasses } from '@/components/ui/field';
import { cn } from '@/lib/utils';

/** A plain search form for a list page. Other filters ride along as hidden fields. */
export function ListSearch({
  action,
  label,
  placeholder,
  value,
  keep = {},
}: {
  action: string;
  label: string;
  placeholder: string;
  value?: string;
  keep?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} role="search" className="relative w-full sm:max-w-sm">
      <label htmlFor={`${action}-q`} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
      />
      <input
        id={`${action}-q`}
        name="q"
        type="search"
        defaultValue={value}
        placeholder={placeholder}
        className={cn(controlClasses, 'h-10 pr-3 pl-9 type-small')}
      />
      {Object.entries(keep).map(
        ([key, keepValue]) => keepValue && <input key={key} type="hidden" name={key} value={keepValue} />,
      )}
    </form>
  );
}
