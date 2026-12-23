'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { removeDemoAction } from '@/actions/admin-demo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { toast } from '@/lib/toast';

export function RemoveDemo({ total }: { total: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();

  const remove = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      const result = await removeDemoAction(word);
      if (!result.ok) return setError(result.fields?.confirm ?? result.message);
      toast.success(`${result.removed} demo records deleted.`);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setWord('');
        setError(undefined);
      }}
    >
      <Button variant="danger" disabled={!total} onClick={() => setOpen(true)}>
        <Trash2 aria-hidden className="size-4" /> Remove demo data
      </Button>
      <DialogContent
        title="Delete all demo data?"
        description="The records listed on this page are deleted for good. This cannot be undone."
      >
        <form onSubmit={remove} noValidate className="grid gap-4">
          <Field label="Type DELETE to confirm" htmlFor="demo-confirm" error={error}>
            <Input
              id="demo-confirm"
              value={word}
              onChange={(event) => setWord(event.target.value)}
              autoComplete="off"
              autoFocus
              aria-invalid={error ? true : undefined}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="danger"
              loading={busy}
              disabled={word.trim().toUpperCase() !== 'DELETE'}
            >
              Delete {total} records
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Keep them
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
