'use client';

import { Copy, KeyRound, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  addStaffAction,
  changeOwnPasswordAction,
  resetStaffPasswordAction,
  staffActiveAction,
  staffRoleAction,
} from '@/actions/admin-staff';
import { Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { controlClasses, Field } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { ROLE_LABEL, type StaffRole } from '@/lib/admin-roles';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { newStaffSchema, passwordSchema } from '@/schemas/admin-staff';

const ROLE_TEXT: Record<StaffRole, string> = {
  OWNER: 'Everything, including staff, settings and the activity log.',
  MANAGER: 'Catalogue, orders, bookings, customers, content, selling and reports.',
  STAFF: 'Orders and bookings only.',
};

const select = cn(controlClasses, 'h-10 px-3 type-small');

/** Shown once after a password is made. It is not stored anywhere readable. */
function OneTimePassword({
  name,
  password,
  onClose,
}: {
  name: string;
  password: string;
  onClose: () => void;
}) {
  return (
    <div role="status" className="grid gap-3 rounded-card border border-neon/50 bg-neon/5 p-4">
      <p className="font-medium">One-time password for {name}</p>
      <p className="flex flex-wrap items-center gap-3">
        <code className="rounded-control bg-raised px-3 py-2 font-mono tracking-wider type-body-lg">
          {password}
        </code>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            void navigator.clipboard.writeText(password).then(
              () => toast.success('Copied.'),
              () => toast.error('Could not copy. Select it and copy it by hand.'),
            )
          }
        >
          <Copy aria-hidden /> Copy
        </Button>
      </p>
      <p className="text-muted type-small">
        Give it to them in person or by phone, not in a group chat. It is shown only now. They sign in at
        /admin with it, then change it under My account.
      </p>
      <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}

export type StaffRow = {
  id: string;
  name: string;
  email: string | null;
  role: StaffRole;
  isActive: boolean;
  lastLogin: string | null;
  twoStep: boolean;
};

export function StaffManager({ staff, me }: { staff: StaffRow[]; me: string }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<{ name: string; password: string } | null>(null);
  const [busy, start] = useTransition();

  const run = (work: () => Promise<{ ok: boolean; message?: string }>, done: string) =>
    start(async () => {
      const result = await work();
      if (!result.ok) return void toast.error(result.message ?? 'That did not work.');
      toast.success(done);
      router.refresh();
    });

  return (
    <div className="grid gap-4">
      {shown && <OneTimePassword {...shown} onClose={() => setShown(null)} />}
      {adding ? (
        <AddStaff
          onCancel={() => setAdding(false)}
          onAdded={(name, password) => {
            setAdding(false);
            setShown({ name, password });
            router.refresh();
          }}
        />
      ) : (
        <Button size="sm" className="justify-self-start" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Add staff member
        </Button>
      )}

      <ul className="grid gap-3">
        {staff.map((person) => {
          const self = person.id === me;
          return (
            <li
              key={person.id}
              className={cn(
                'grid gap-3 rounded-card border border-line p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center',
                !person.isActive && 'border-dashed',
              )}
            >
              <div className="grid gap-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {person.name}
                  {self && <Tag tone="info">You</Tag>}
                  {!person.isActive && <Tag tone="bad">Switched off</Tag>}
                  {person.twoStep && <Tag tone="good">Two-step on</Tag>}
                </span>
                <span className="text-muted type-small">{person.email}</span>
                <span className="type-mono-label text-muted">
                  {person.lastLogin ? `Last signed in ${person.lastLogin}` : 'Never signed in'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`role-${person.id}`}>
                  Role for {person.name}
                </label>
                <select
                  id={`role-${person.id}`}
                  className={select}
                  value={person.role}
                  disabled={self || busy}
                  onChange={(event) =>
                    run(
                      () => staffRoleAction(person.id, event.target.value),
                      `${person.name} is now ${ROLE_LABEL[event.target.value as StaffRole]}.`,
                    )
                  }
                >
                  {(Object.keys(ROLE_LABEL) as StaffRole[]).map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABEL[role]}
                    </option>
                  ))}
                </select>
                {!self && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          !window.confirm(`Make a new password for ${person.name}? They will be signed out.`)
                        )
                          return;
                        start(async () => {
                          const result = await resetStaffPasswordAction(person.id);
                          if (!result.ok) return void toast.error(result.message);
                          setShown({ name: person.name, password: result.password });
                        });
                      }}
                    >
                      <KeyRound aria-hidden /> Reset password
                    </Button>
                    <Button
                      size="sm"
                      variant={person.isActive ? 'ghost' : 'secondary'}
                      disabled={busy}
                      onClick={() => {
                        if (
                          person.isActive &&
                          !window.confirm(`Switch off ${person.name}? They are signed out at once.`)
                        )
                          return;
                        run(
                          () => staffActiveAction(person.id, !person.isActive),
                          person.isActive ? `${person.name} switched off.` : `${person.name} switched on.`,
                        );
                      }}
                    >
                      {person.isActive ? 'Switch off' : 'Switch on'}
                    </Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="grid gap-2 rounded-card border border-line p-4 type-small">
        {(Object.keys(ROLE_TEXT) as StaffRole[]).map((role) => (
          <div key={role} className="grid gap-1 sm:grid-cols-[6rem_1fr]">
            <dt className="font-medium">{ROLE_LABEL[role]}</dt>
            <dd className="text-muted">{ROLE_TEXT[role]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function AddStaff({
  onCancel,
  onAdded,
}: {
  onCancel: () => void;
  onAdded: (name: string, password: string) => void;
}) {
  const { form, submit, message, pending } = useActionForm({
    schema: newStaffSchema,
    defaultValues: { name: '', email: '', role: 'STAFF' },
    action: addStaffAction,
    onDone: (current, result) => onAdded(current.getValues('name'), result.password),
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4 rounded-card border border-line-strong p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="name" label="Name" autoComplete="off" />
        <TextField
          form={form}
          name="email"
          type="email"
          label="Email"
          hint="They sign in with it."
          autoComplete="off"
        />
      </div>
      <Field label="Role" htmlFor="new-staff-role">
        <select id="new-staff-role" className={cn(select, 'sm:max-w-xs')} {...form.register('role')}>
          {(Object.keys(ROLE_LABEL) as StaffRole[]).map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </select>
      </Field>
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" loading={pending}>
          Add and make a password
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const { form, submit, message, pending } = useActionForm({
    schema: passwordSchema,
    defaultValues: { current: '', next: '', repeat: '' },
    action: changeOwnPasswordAction,
    onDone: (current) => {
      current.reset();
      toast.success('Password changed. Your other devices are signed out.');
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-md gap-4">
      <TextField
        form={form}
        name="current"
        type="password"
        label="Current password"
        autoComplete="current-password"
      />
      <TextField
        form={form}
        name="next"
        type="password"
        label="New password"
        hint="At least 10 characters, with letters and numbers."
        autoComplete="new-password"
      />
      <TextField
        form={form}
        name="repeat"
        type="password"
        label="New password again"
        autoComplete="new-password"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        Change password
      </Button>
    </form>
  );
}
