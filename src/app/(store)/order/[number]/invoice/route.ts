import { invoicePdf } from '@/server/invoice';
import { getCustomerOrder, getOrderByKey } from '@/server/order-view';
import { getAccount } from '@/server/session';

/** Invoice as a PDF, for the private link or the signed-in owner. */
export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const key = new URL(request.url).searchParams.get('key');
  const account = key ? null : await getAccount();
  const order = key
    ? await getOrderByKey(number, key)
    : account && (await getCustomerOrder(number, account.customerId));
  if (!order) return new Response('This order was not found.', { status: 404 });
  return new Response(new Uint8Array(await invoicePdf(order)), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="invoice-${order.number}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
