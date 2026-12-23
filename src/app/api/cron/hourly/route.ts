import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { refreshSalePrices } from '@/server/admin/prices';
import { sendDueReminders } from '@/server/booking-notify';

/**
 * Called every hour by Vercel Cron (see vercel.json); Vercel sends CRON_SECRET as a bearer token.
 * Starts and ends scheduled sales, then emails booking reminders.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected))
    return NextResponse.json({ ok: false }, { status: 401 });
  const prices = await refreshSalePrices();
  const reminders = await sendDueReminders();
  return NextResponse.json({ ok: true, pricesChanged: prices, ...reminders });
}
