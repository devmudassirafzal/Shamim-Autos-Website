'use client';

import { ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { renderSVG } from 'uqr';
import { confirmTotpAction, disableTotpAction, startTotpAction } from '@/actions/admin-auth';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { toast } from '@/lib/toast';
import { totpConfirmSchema, totpDisableSchema } from '@/schemas/admin';

function Confirm({
  setup,
  onCodes,
}: {
  setup: { key: string; uri: string };
  onCodes: (codes: string[]) => void;
}) {
  const { form, submit, message, pending } = useActionForm({
    schema: totpConfirmSchema,
    defaultValues: { code: '' },
    action: confirmTotpAction,
    onDone: (_, result) => onCodes(result.recoveryCodes),
  });
  // Drawn on the device, so the key never goes to another service.
  const qr = renderSVG(setup.uri, { border: 2, whiteColor: '#ffffff', blackColor: '#050607' });
  return (
    <div className="grid gap-5 sm:grid-cols-[200px_1fr] sm:items-start">
      <div
        role="img"
        aria-label="QR code to scan with your authenticator app"
        className="w-[200px] overflow-hidden rounded-control bg-white [&_svg]:h-auto [&_svg]:w-full"
        dangerouslySetInnerHTML={{ __html: qr }}
      />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <ol className="grid list-decimal gap-1 pl-5 type-body">
          <li>Scan the QR code with your authenticator app.</li>
          <li>Enter the 6-digit code it shows.</li>
        </ol>
        <p className="text-muted type-small">
          Can&apos;t scan? Type this key into the app:{' '}
          <span className="font-mono break-all text-fg">{setup.key}</span>
        </p>
        <TextField
          form={form}
          name="code"
          label="Code from the app"
          inputMode="numeric"
          autoComplete="one-time-code"
        />
        {message && <FormMessage>{message}</FormMessage>}
        <Button type="submit" loading={pending} className="justify-self-start">
          Turn on two-step sign-in
        </Button>
      </form>
    </div>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const text = `Shamim Autos admin recovery codes\nEach works once.\n\n${codes.join('\n')}\n`;
  return (
    <div className="grid gap-4">
      <FormMessage tone="success">Two-step sign-in is on.</FormMessage>
      <p className="type-body">
        Save these recovery codes somewhere safe, away from your phone. If you lose your phone, each one signs
        you in once. They are shown only now.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-control border border-line bg-carbon p-4 font-mono sm:grid-cols-5">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={() => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
            link.download = 'shamim-autos-recovery-codes.txt';
            link.click();
            URL.revokeObjectURL(link.href);
          }}
        >
          Download codes
        </Button>
        <Button onClick={onDone}>I have saved them</Button>
      </div>
    </div>
  );
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const { form, submit, message, pending } = useActionForm({
    schema: totpDisableSchema,
    defaultValues: { code: '', password: '' },
    action: disableTotpAction,
    onDone,
  });
  return (
    <form onSubmit={submit} noValidate className="grid max-w-sm gap-4">
      <TextField
        form={form}
        name="code"
        label="Code from the app"
        inputMode="numeric"
        autoComplete="one-time-code"
      />
      <TextField
        form={form}
        name="password"
        label="Your password"
        type="password"
        autoComplete="current-password"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" variant="danger" loading={pending} className="justify-self-start">
        Turn off two-step sign-in
      </Button>
    </form>
  );
}

export function TotpSetup({
  enabled,
  recoveryLeft,
  since,
}: {
  enabled: boolean;
  recoveryLeft: number;
  since: string | null;
}) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ key: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [pending, start] = useTransition();

  if (codes)
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          setSetup(null);
          router.refresh();
        }}
      />
    );

  if (enabled)
    return (
      <div className="grid gap-4">
        <p className="flex items-center gap-2 type-body">
          <ShieldCheck aria-hidden className="size-5 text-accent-ink" /> On since {since}. {recoveryLeft}{' '}
          recovery code{recoveryLeft === 1 ? '' : 's'} left.
        </p>
        {turningOff ? (
          <TurnOff
            onDone={() => {
              toast.success('Two-step sign-in is off.');
              setTurningOff(false);
              router.refresh();
            }}
          />
        ) : (
          <Button variant="secondary" className="justify-self-start" onClick={() => setTurningOff(true)}>
            Turn off
          </Button>
        )}
      </div>
    );

  if (setup) return <Confirm setup={setup} onCodes={setCodes} />;

  return (
    <Button
      className="justify-self-start"
      loading={pending}
      onClick={() =>
        start(async () => {
          const result = await startTotpAction();
          if (result.ok) setSetup({ key: result.key, uri: result.uri });
          else toast.error(result.message);
        })
      }
    >
      Set up two-step sign-in
    </Button>
  );
}
