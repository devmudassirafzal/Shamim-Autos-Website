import { after, NextResponse } from 'next/server';
import { site } from '@/config/site';
import { NoticeEmail } from '@/emails/BookingEmail';
import { fieldErrors } from '@/lib/action-result';
import { QUOTE_SERVICE_NAME } from '@/lib/booking-text';
import { MAX_QUOTE_PHOTOS, quoteSchema } from '@/schemas/services';
import { nextReference, staffEmails } from '@/server/bookings';
import { emailsAlert } from '@/server/staff-alerts';
import { db } from '@/server/db';
import { notifyStaff } from '@/server/admin/notifications';
import { sendEmail } from '@/server/email';
import { guestCustomer } from '@/server/orders';
import { canStoreFiles, detectFileType, storePrivateFile } from '@/server/private-files';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';

// Vercel refuses bodies over about 4.5 MB. The browser shrinks every photo well below this first.
const MAX_BODY = 4.4 * 1024 * 1024;
const PICTURE = /^image\/(jpeg|png|webp)$/;

const refuse = (message: string, status = 400, fields?: Record<string, string>) =>
  NextResponse.json({ ok: false, message, fields }, { status });

/** A quote request with up to five photos, for turning work or a custom decoration job. */
export async function POST(request: Request) {
  // Cookies are sent along from other sites, so make sure the form is ours.
  const origin = request.headers.get('origin');
  if (origin && URL.parse(origin)?.host !== request.headers.get('host')) return refuse('Not allowed.', 403);

  try {
    if (Number(request.headers.get('content-length')) > MAX_BODY)
      return refuse('The photos are too large together. Please send fewer or smaller ones.', 413);
    if (!(await allowRequest('quote-request')))
      return refuse('Too many requests. Please wait and try again.', 429);

    const form = await request.formData();
    const parsed = quoteSchema.safeParse(
      Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')),
    );
    if (!parsed.success) return refuse('Please check the marked fields.', 400, fieldErrors(parsed.error));
    const data = parsed.data;
    if (!(await allowRequest('quote-request', data.phone)))
      return refuse('Too many requests. Please wait and try again.', 429);

    const files = form.getAll('photos').filter((file): file is File => file instanceof File && file.size > 0);
    if (files.length > MAX_QUOTE_PHOTOS) return refuse(`Send up to ${MAX_QUOTE_PHOTOS} photos.`);
    const photos = await Promise.all(files.map(async (file) => Buffer.from(await file.arrayBuffer())));
    if (files.some((file, index) => !PICTURE.test(detectFileType(photos[index]!)?.mime ?? '')))
      return refuse('Photos must be JPG, PNG or WebP pictures.', 400, {
        photos: 'Use JPG, PNG or WebP pictures.',
      });

    const account = await getAccount();
    const customerId = account?.customerId ?? (await guestCustomer(data));
    const customer = await db().customer.findUnique({
      where: { id: customerId },
      select: { isBlocked: true },
    });
    if (customer?.isBlocked) return refuse('Please call us for a quote.', 403);

    // Without file storage the request is still saved; the customer is asked to send the photos on WhatsApp.
    const stored =
      photos.length && canStoreFiles()
        ? await Promise.all(photos.map((bytes) => storePrivateFile('quote-photos', bytes)))
        : [];
    const service = await db().service.findUnique({ where: { slug: data.service }, select: { id: true } });

    const quote = await db().$transaction(async (tx) =>
      tx.quoteRequest.create({
        data: {
          reference: await nextReference(tx, 'QT'),
          serviceId: service?.id ?? null,
          customerId,
          contactName: data.name,
          contactPhone: data.phone,
          contactEmail: data.email || null,
          vehicle: data.vehicle || null,
          description: data.description,
          measurements: data.measurements || null,
          preferredDate: data.preferredDate ? new Date(`${data.preferredDate}T00:00:00Z`) : null,
          images: { create: stored.map((cloudinaryId, sortOrder) => ({ cloudinaryId, sortOrder })) },
        },
        select: { id: true, reference: true },
      }),
    );

    after(() => notify(quote, data, stored.length));
    return NextResponse.json({
      ok: true,
      reference: quote.reference,
      photosSaved: stored.length,
      photosMissing: photos.length - stored.length,
    });
  } catch (error) {
    console.error('Quote request failed', error);
    return refuse('Something went wrong on our side. Please try again, or send it on WhatsApp.', 500);
  }
}

async function notify(
  { id, reference }: { id: string; reference: string },
  data: ReturnType<typeof quoteSchema.parse>,
  photos: number,
) {
  const href = `/admin/quotes/${id}`;
  await notifyStaff({
    type: 'quote',
    title: `Quote request ${reference}`,
    body: `${data.name}, ${data.description.slice(0, 80)}`,
    href,
  });
  const service = QUOTE_SERVICE_NAME[data.service];
  const lines: [string, string][] = [
    ['Request', reference],
    ['Service', service],
    ['Customer', data.name],
    ['Mobile', data.phone],
  ];
  if (data.vehicle) lines.push(['Car', data.vehicle]);
  if (data.preferredDate) lines.push(['Drop-off', data.preferredDate]);
  lines.push(['Photos', String(photos)]);
  // Photos are private: staff see them in the admin, never through a link in an email.
  const text = [data.description, data.measurements && `Measurements: ${data.measurements}`]
    .filter(Boolean)
    .join('\n\n');

  const recipients = (await emailsAlert('quote')) ? await staffEmails() : [];
  const sends = recipients.map((to) =>
    sendEmail({
      to,
      subject: `Quote request ${reference}: ${service}`,
      body: NoticeEmail({
        title: `New quote request: ${service}`,
        lines,
        text,
        link: `${site.url}${href}`,
        linkLabel: 'Open it in the admin',
      }),
    }),
  );
  if (data.email)
    sends.push(
      sendEmail({
        to: data.email,
        subject: `We have your quote request ${reference}`,
        body: NoticeEmail({
          title: 'We have your request',
          lines: lines.filter(([label]) => label !== 'Mobile' && label !== 'Customer'),
          text: `Thank you, ${data.name}. We will look at the details and call or WhatsApp you with a price, usually within one working day.`,
        }),
      }),
    );
  await Promise.all(sends);
}
