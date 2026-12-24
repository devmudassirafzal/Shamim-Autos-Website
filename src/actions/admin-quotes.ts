'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { type ActionResult, fieldProblem, invalid } from '@/lib/action-result';
import { fromPakistanInput } from '@/lib/admin-format';
import { walkInSchema, type WalkInInput } from '@/schemas/admin-bookings';
import {
  quoteOrderSchema,
  type QuoteOrderInput,
  quoteReplySchema,
  type QuoteReplyInput,
} from '@/schemas/admin-quotes';
import { QUOTE_STATUSES } from '@/lib/quote-status';
import { createWalkIn } from '@/server/admin/bookings';
import {
  linkQuoteBooking,
  quoteToOrder,
  replyToQuote,
  saveQuoteNote,
  setQuoteStatus,
} from '@/server/admin/quotes';
import { withAdmin } from '@/server/admin/session';
import { emailBooking } from '@/server/booking-notify';
import { SlotTaken } from '@/server/bookings';
import { db } from '@/server/db';
import { emailOrderUpdate } from '@/server/order-notify';

const id = z.string().min(1).max(40);
const NOT_FOUND = { ok: false, message: 'That quote request was not found.' } as const;
const refresh = () => revalidatePath('/admin', 'layout');

export async function quoteReplyAction(
  quoteId: string,
  input: QuoteReplyInput,
): Promise<ActionResult<{ emailed: boolean; whatsapp: string | null }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = quoteReplySchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!id.safeParse(quoteId).success) return NOT_FOUND;
    const result = await replyToQuote(
      quoteId,
      { pricePaisa: parsed.data.price, message: parsed.data.message },
      admin,
    );
    if (!result) return NOT_FOUND;
    refresh();
    return { ok: true, ...result };
  });
}

export async function quoteStatusAction(quoteId: string, status: string): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    const parsed = z.enum(QUOTE_STATUSES).safeParse(status);
    if (!parsed.success || !id.safeParse(quoteId).success) return NOT_FOUND;
    if (!(await setQuoteStatus(quoteId, parsed.data, admin))) return NOT_FOUND;
    refresh();
    return { ok: true };
  });
}

export async function quoteNoteAction(quoteId: string, note: string): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    const parsed = z.string().trim().max(2000, 'Keep the note under 2,000 characters.').safeParse(note);
    if (!parsed.success) return fieldProblem('staffNote', parsed.error.issues[0]!.message);
    if (!id.safeParse(quoteId).success || !(await saveQuoteNote(quoteId, parsed.data, admin)))
      return NOT_FOUND;
    refresh();
    return { ok: true };
  });
}

/** Books the quoted job into the calendar, with the quote's customer and description. */
export async function quoteBookingAction(
  quoteId: string,
  input: WalkInInput,
): Promise<ActionResult<{ id: string; reference: string }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = walkInSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const quote = id.safeParse(quoteId).success
      ? await db().quoteRequest.findUnique({ where: { id: quoteId }, select: { bookingId: true } })
      : null;
    if (!quote) return NOT_FOUND;
    if (quote.bookingId) return { ok: false, message: 'This quote already has a booking.' };
    const data = parsed.data;
    try {
      const result = await createWalkIn(
        {
          ...data,
          email: data.email ?? '',
          packageId: data.packageId || null,
          startsAt: data.squeeze ? fromPakistanInput(data.at)! : new Date(data.slot),
        },
        admin,
      );
      if (!result.ok) return fieldProblem('serviceId', result.message);
      await linkQuoteBooking(quoteId, result.booking.id, admin);
      if (data.email) after(() => emailBooking(result.booking.id, 'booked'));
      refresh();
      return { ok: true, ...result.booking };
    } catch (error) {
      if (error instanceof SlotTaken)
        return fieldProblem(
          'slot',
          'That time was just taken, or is outside the opening hours. Pick another.',
        );
      throw error;
    }
  });
}

export async function quoteOrderAction(
  quoteId: string,
  input: QuoteOrderInput,
): Promise<ActionResult<{ id: string; number: string }>> {
  return withAdmin('orders', async (admin) => {
    const parsed = quoteOrderSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!id.safeParse(quoteId).success) return NOT_FOUND;
    const result = await quoteToOrder(
      quoteId,
      { ...parsed.data, pricePaisa: parsed.data.price, shippingPaisa: parsed.data.shipping ?? 0 },
      admin,
    );
    if (!result.ok) return result;
    after(() => emailOrderUpdate(result.order.id, 'placed'));
    refresh();
    return { ok: true, ...result.order };
  });
}
