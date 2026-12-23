'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { adminSignOutAction, keepAdminSessionAction } from '@/actions/admin-auth';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

/** While someone is busy on one page (a long product form), the server is told at most this often. */
const PING_MS = 60_000;
/** The warning shows this long before the session ends. */
const WARN_MS = 3 * 60_000;

/**
 * Staff are signed out after a while without using the admin. Typing or clicking counts as use: it keeps the
 * session open on the server. Shortly before the end a prompt asks whether they are still there.
 */
export function SessionTimer({ idleMinutes }: { idleMinutes: number }) {
  const router = useRouter();
  const idleMs = idleMinutes * 60_000;
  const lastUse = useRef(0);
  const lastPing = useRef(0);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const now = Date.now();
    lastUse.current = now;
    lastPing.current = now;
    const used = () => {
      const time = Date.now();
      lastUse.current = time;
      if (time - lastPing.current > PING_MS) {
        lastPing.current = time;
        void keepAdminSessionAction().then((result) => {
          if (!result.ok) router.replace('/admin/login?expired=1');
        });
      }
    };
    const tick = () => {
      const remaining = idleMs - (Date.now() - lastUse.current);
      if (remaining <= 0) router.replace('/admin/login?expired=1');
      else setLeft(remaining <= WARN_MS ? remaining : null);
    };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    for (const name of events) window.addEventListener(name, used, { passive: true });
    const timer = window.setInterval(tick, 5_000);
    return () => {
      for (const name of events) window.removeEventListener(name, used);
      window.clearInterval(timer);
    };
  }, [idleMs, router]);

  const minutes = left === null ? 0 : Math.max(1, Math.ceil(left / 60_000));
  return (
    <Dialog open={left !== null} onOpenChange={(open) => !open && setLeft(null)}>
      <DialogContent
        title="Still there?"
        description={`For safety you will be signed out in about ${minutes} minute${minutes === 1 ? '' : 's'}. Anything not saved will be lost.`}
      >
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={async () => {
              lastUse.current = Date.now();
              lastPing.current = Date.now();
              setLeft(null);
              const result = await keepAdminSessionAction();
              if (!result.ok) router.replace('/admin/login?expired=1');
            }}
          >
            Stay signed in
          </Button>
          <form action={adminSignOutAction}>
            <Button type="submit" variant="secondary">
              Sign out
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
