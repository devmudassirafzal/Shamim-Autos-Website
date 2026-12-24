import 'server-only';
import { whatsappLink } from '@/config/site';
import { QuoteReplyEmail, quoteReplySubject } from '@/emails/QuoteEmail';
import type { Prisma } from '@/generated/prisma/client';
import type { QuoteStatus } from '@/generated/prisma/enums';
import { QUOTE_STATUSES } from '@/lib/quote-status';
import { formatPaisa } from '@/lib/money';
import { customerWhatsappLink, fillTemplate } from '@/lib/order-messages';
import { normalizeMobile } from '@/lib/phone';
import { provinceOf } from '@/config/cities';
import { db } from '../db';
import { sendEmail } from '../email';
import { getSetting } from '../settings';
import { nextOrderNumber, type OrderAddress } from '../orders';
import { logActivity } from './activity';
import { PAGE_SIZE, pageOf } from './lists';
import type { StaffActor } from './orders';

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value.trim() : undefined);

export async function listQuotes(params: Params) {
  const q = one(params.q);
  const status = QUOTE_STATUSES.find((item) => item === one(params.status));
  const phone = q ? normalizeMobile(q) : null;
  const search: Prisma.QuoteRequestWhereInput = q
    ? {
        OR: [
          { reference: { contains: q, mode: 'insensitive' } },
          { contactName: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          ...(phone ? [{ contactPhone: phone }] : []),
        ],
      }
    : {};
  const where = { ...search, ...(status ? { status } : {}) };
  const page = pageOf(params);
  const [rows, total, grouped] = await Promise.all([
    db().quoteRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        contactName: true,
        contactPhone: true,
        description: true,
        status: true,
        quotedPaisa: true,
        createdAt: true,
        service: { select: { name: true } },
        _count: { select: { images: true } },
      },
    }),
    db().quoteRequest.count({ where }),
    db().quoteRequest.groupBy({ by: ['status'], where: search, _count: true }),
  ]);
  const counts = Object.fromEntries(grouped.map((group) => [group.status, group._count])) as Partial<
    Record<QuoteStatus, number>
  >;
  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    counts,
    all: grouped.reduce((sum, group) => sum + group._count, 0),
  };
}

export async function getQuote(id: string) {
  const quote = await db().quoteRequest.findUnique({
    where: { id },
    include: {
      service: { select: { id: true, name: true, slug: true, bookable: true } },
      images: { orderBy: { sortOrder: 'asc' }, select: { id: true } },
      customer: { select: { id: true, tags: true } },
    },
  });
  if (!quote) return null;
  const [booking, order] = await Promise.all([
    quote.bookingId
      ? db().booking.findUnique({ where: { id: quote.bookingId }, select: { id: true, reference: true } })
      : null,
    quote.orderId
      ? db().order.findUnique({ where: { id: quote.orderId }, select: { id: true, number: true } })
      : null,
  ]);
  return { ...quote, booking, order };
}

export type AdminQuote = NonNullable<Awaited<ReturnType<typeof getQuote>>>;

const serviceName = (quote: { service: { name: string } | null }) => quote.service?.name ?? 'Your request';

/** The prefilled WhatsApp reply, for a price that was saved. */
export async function quoteWhatsapp(quote: {
  reference: string;
  contactName: string;
  contactPhone: string;
  quotedPaisa: number | null;
  replyMessage: string | null;
}) {
  if (quote.quotedPaisa === null) return null;
  const templates = await getSetting('whatsapp-templates');
  return customerWhatsappLink(
    quote.contactPhone,
    fillTemplate(templates.quoteReply, {
      name: quote.contactName.split(' ')[0] ?? quote.contactName,
      reference: quote.reference,
      price: formatPaisa(quote.quotedPaisa),
      message: quote.replyMessage ?? '',
    }),
  );
}

/** Saves the price and message, emails the customer and gives back the WhatsApp text. */
export async function replyToQuote(
  id: string,
  reply: { pricePaisa: number; message: string },
  actor: StaffActor,
) {
  const quote = await db().quoteRequest.findUnique({
    where: { id },
    include: { service: { select: { name: true } } },
  });
  if (!quote) return null;
  const saved = await db().$transaction(async (tx) => {
    const updated = await tx.quoteRequest.update({
      where: { id },
      data: {
        quotedPaisa: reply.pricePaisa,
        replyMessage: reply.message,
        repliedAt: new Date(),
        status: quote.status === 'ACCEPTED' ? 'ACCEPTED' : 'QUOTED',
      },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'reply',
        entity: 'quote',
        entityId: id,
        before: { quotedPaisa: quote.quotedPaisa, status: quote.status },
        after: { quotedPaisa: updated.quotedPaisa, status: updated.status },
        details: { name: quote.reference },
      },
      tx,
    );
    return updated;
  });
  const emailed = quote.contactEmail
    ? await sendEmail({
        to: quote.contactEmail,
        subject: quoteReplySubject({ reference: quote.reference, serviceName: serviceName(quote) }),
        body: QuoteReplyEmail({
          reference: quote.reference,
          contactName: quote.contactName,
          serviceName: serviceName(quote),
          pricePaisa: reply.pricePaisa,
          message: reply.message,
          whatsapp: whatsappLink(`Hi Shamim Autos, I would like to go ahead with ${quote.reference}.`),
        }),
      }).catch((error) => {
        console.error('Quote reply email failed', error);
        return false;
      })
    : false;
  return { emailed, whatsapp: await quoteWhatsapp(saved) };
}

export async function setQuoteStatus(id: string, status: QuoteStatus, actor: StaffActor) {
  const quote = await db().quoteRequest.findUnique({
    where: { id },
    select: { status: true, reference: true },
  });
  if (!quote) return false;
  await db().$transaction(async (tx) => {
    await tx.quoteRequest.update({ where: { id }, data: { status } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'status',
        entity: 'quote',
        entityId: id,
        before: { status: quote.status },
        after: { status },
        details: { name: quote.reference },
      },
      tx,
    );
  });
  return true;
}

export async function saveQuoteNote(id: string, note: string, actor: StaffActor) {
  const quote = await db().quoteRequest.findUnique({
    where: { id },
    select: { staffNote: true, reference: true },
  });
  if (!quote) return false;
  await db().$transaction(async (tx) => {
    await tx.quoteRequest.update({ where: { id }, data: { staffNote: note || null } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'quote',
        entityId: id,
        before: { staffNote: quote.staffNote },
        after: { staffNote: note || null },
        details: { name: quote.reference },
      },
      tx,
    );
  });
  return true;
}

/** Marks the quote accepted and links the booking made for it. The booking itself is made by the walk-in code. */
export async function linkQuoteBooking(id: string, bookingId: string, actor: StaffActor) {
  await db().$transaction(async (tx) => {
    const quote = await tx.quoteRequest.update({
      where: { id },
      data: { bookingId, status: 'ACCEPTED' },
      select: { reference: true },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'convert',
        entity: 'quote',
        entityId: id,
        details: { name: quote.reference, bookingId },
      },
      tx,
    );
  });
}

export type CustomOrder = {
  itemName: string;
  pricePaisa: number;
  delivery: 'PICKUP' | 'COURIER';
  city: string;
  address: string;
  payment: 'COD' | 'JAZZCASH' | 'EASYPAISA' | 'BANK_TRANSFER';
  shippingPaisa: number;
};

/**
 * Turns an accepted quote into an order with one custom line, so it is paid, packed and tracked like any other.
 * Custom work holds no stock, so no stock moves.
 */
export async function quoteToOrder(id: string, input: CustomOrder, actor: StaffActor) {
  const quote = await db().quoteRequest.findUnique({ where: { id } });
  if (!quote) return { ok: false as const, message: 'That quote was not found.' };
  if (quote.orderId) return { ok: false as const, message: 'This quote already has an order.' };
  const address: OrderAddress | null =
    input.delivery === 'COURIER'
      ? { line1: input.address, landmark: null, city: input.city, province: provinceOf(input.city) }
      : null;
  const shipping = input.delivery === 'COURIER' ? input.shippingPaisa : 0;

  const order = await db().$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        number: await nextOrderNumber(tx),
        customerId: quote.customerId,
        contactName: quote.contactName,
        contactPhone: quote.contactPhone,
        contactEmail: quote.contactEmail,
        paymentMethod: input.payment,
        deliveryMethod: input.delivery,
        address: address ?? undefined,
        subtotalPaisa: input.pricePaisa,
        shippingPaisa: shipping,
        totalPaisa: input.pricePaisa + shipping,
        customerNote: `Made from quote ${quote.reference}.`,
        idempotencyKey: `quote:${quote.id}`,
        items: {
          create: {
            name: input.itemName,
            sku: quote.reference,
            unitPricePaisa: input.pricePaisa,
            quantity: 1,
          },
        },
        history: { create: { to: 'PENDING', actor: actor.name, note: `Made from quote ${quote.reference}` } },
      },
      select: { id: true, number: true },
    });
    await tx.quoteRequest.update({ where: { id }, data: { orderId: created.id, status: 'ACCEPTED' } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'convert',
        entity: 'quote',
        entityId: id,
        details: { name: quote.reference, order: created.number },
      },
      tx,
    );
    return created;
  });
  return { ok: true as const, order };
}
