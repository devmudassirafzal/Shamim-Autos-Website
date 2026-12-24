'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { customerDetailsAction } from '@/actions/admin-customers';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { Field, Input, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { toast } from '@/lib/toast';

/** Tags, notes and the block switch, saved together. */
export function CustomerDetails({
  customerId,
  tags: savedTags,
  notes: savedNotes,
  isBlocked: savedBlocked,
  suggestions,
}: {
  customerId: string;
  tags: string[];
  notes: string;
  isBlocked: boolean;
  suggestions: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tags, setTags] = useState(savedTags);
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState(savedNotes);
  const [isBlocked, setBlocked] = useState(savedBlocked);
  const [error, setError] = useState<string>();

  const add = (tag: string) => {
    const clean = tag.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (clean && !tags.some((item) => item.toLowerCase() === clean.toLowerCase()) && tags.length < 12)
      setTags([...tags, clean]);
    setDraft('');
  };
  const offered = suggestions.filter((tag) => !tags.includes(tag)).slice(0, 8);
  const changed =
    tags.join('|') !== savedTags.join('|') ||
    notes !== savedNotes ||
    isBlocked !== savedBlocked ||
    draft.trim() !== '';

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const finalTags = draft.trim() ? [...tags, draft.trim()] : tags;
        start(async () => {
          const result = await customerDetailsAction(customerId, { tags: finalTags, notes, isBlocked });
          if (!result.ok) {
            setError(result.message);
            return;
          }
          setDraft('');
          setTags(finalTags);
          setError(undefined);
          toast.success('Customer saved.');
          router.refresh();
        });
      }}
    >
      <div className="grid gap-2">
        <Field label="Tags" htmlFor="customer-tag" hint="Press Enter to add. Up to 12.">
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex h-8 items-center gap-1 rounded-pill border border-line-strong pr-1 pl-3 type-small"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove the tag ${tag}`}
                  onClick={() => setTags(tags.filter((item) => item !== tag))}
                  className="grid size-6 place-items-center rounded-full hover:bg-graphite"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <Input
            id="customer-tag"
            className="h-10 sm:max-w-xs"
            value={draft}
            maxLength={30}
            placeholder="Add a tag"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault();
                add(draft);
              }
            }}
          />
        </Field>
        {offered.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Suggested tags">
            {offered.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => add(tag)}
                className="inline-flex h-8 items-center rounded-pill border border-dashed border-line-strong px-3 text-muted type-small hover:border-fg hover:text-fg"
              >
                + {tag}
              </button>
            ))}
          </div>
        )}
      </div>
      <Field label="Notes" htmlFor="customer-notes" hint="Only staff see these.">
        <Textarea
          id="customer-notes"
          rows={4}
          maxLength={2000}
          className="min-h-28"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </Field>
      <Switch
        label="Blocked: cannot order or book on the website"
        checked={isBlocked}
        onCheckedChange={setBlocked}
      />
      {error && <FormMessage>{error}</FormMessage>}
      <Button type="submit" size="sm" loading={pending} disabled={!changed} className="justify-self-start">
        Save
      </Button>
    </form>
  );
}
