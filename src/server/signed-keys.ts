import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Guests open their order with a signed key in the link, so order numbers alone reveal nothing.

const sign = (scope: string, id: string) => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set. See .env.example.');
  return createHmac('sha256', secret).update(`${scope}:${id}`).digest('base64url').slice(0, 32);
};

/** "order" opens the whole order. "proof" only allows sending a payment screenshot. "booking" opens a booking. */
export type KeyScope = 'order' | 'proof' | 'booking';

export const signKey = (scope: KeyScope, id: string) => sign(scope, id);

export function checkKey(scope: KeyScope, orderId: string, key: unknown): boolean {
  if (typeof key !== 'string') return false;
  const expected = Buffer.from(sign(scope, orderId));
  const given = Buffer.from(key);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
