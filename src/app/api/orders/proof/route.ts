import { after, NextResponse } from 'next/server';
import { transactionField } from '@/schemas/checkout';
import { alertStaff } from '@/server/staff-alerts';
import { db } from '@/server/db';
import { proofProblem, recordPaymentProof } from '@/server/orders';
import { canStoreFiles, detectFileType, storePrivateFile } from '@/server/private-files';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';
import { checkKey } from '@/server/signed-keys';

// Vercel refuses larger bodies. The browser shrinks photos long before this.
const MAX_BYTES = 4 * 1024 * 1024;

const refuse = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });

/** Receives a payment screenshot. Allowed with the order's private link, a proof key, or the owner's account. */
export async function POST(request: Request) {
  // Cookies are sent along from other sites, so make sure the page is ours.
  const origin = request.headers.get('origin');
  if (origin && URL.parse(origin)?.host !== request.headers.get('host')) return refuse('Not allowed.', 403);

  try {
    if (!(await allowRequest('proof'))) return refuse('Too many uploads. Please wait and try again.', 429);
    if (Number(request.headers.get('content-length')) > MAX_BYTES + 10_000)
      return refuse('That file is larger than 4 MB.', 413);

    const form = await request.formData();
    const number = String(form.get('number') ?? '');
    const key = form.get('key');
    const file = form.get('file');
    const reference = transactionField.safeParse(form.get('reference') ?? '');
    if (!reference.success) return refuse(reference.error.issues[0]!.message);
    if (!(file instanceof File) || file.size === 0) return refuse('Choose a screenshot or receipt first.');
    if (file.size > MAX_BYTES) return refuse('That file is larger than 4 MB.', 413);

    const order = await db().order.findFirst({ where: { number, deletedAt: null } });
    const allowed =
      order &&
      (checkKey('order', order.id, key) ||
        checkKey('proof', order.id, key) ||
        (order.customerId !== null && (await getAccount())?.customerId === order.customerId));
    if (!allowed) return refuse('That order was not found.', 404);
    const problem = proofProblem(order);
    if (problem) return refuse(problem, 409);
    if (!(await allowRequest('proof', order.id)))
      return refuse('Too many uploads. Please wait and try again.', 429);
    if (!canStoreFiles())
      return refuse('Uploads are not available right now. Please send your screenshot on WhatsApp.', 503);

    const bytes = Buffer.from(await file.arrayBuffer());
    if (!detectFileType(bytes)) return refuse('Use a JPG, PNG or WebP picture, or a PDF.');
    const fileId = await storePrivateFile('payment-proofs', bytes);
    const result = await recordPaymentProof(order.id, { fileId, reference: reference.data || null });
    if (result.ok)
      after(() =>
        alertStaff(
          'payment',
          { type: 'payment', title: `Payment to check for ${order.number}`, href: '/admin/payments' },
          [['Order', order.number]],
        ),
      );
    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (error) {
    console.error('Payment proof upload failed', error);
    return refuse('We could not save your screenshot. Please try again, or send it on WhatsApp.', 500);
  }
}
