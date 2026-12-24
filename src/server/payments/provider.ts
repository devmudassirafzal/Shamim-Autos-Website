import 'server-only';
import type { DeliveryMethod, PaymentAccount, PaymentMethod } from '@/generated/prisma/client';
import type { Paisa } from '@/lib/money';

export type PaymentContext = {
  /** Goods and delivery, before any fee this payment method adds. */
  amount: Paisa;
  delivery: DeliveryMethod;
  settings: { maxCodPaisa: number | null; codFeePaisa: number };
  accounts: Pick<PaymentAccount, 'method' | 'title' | 'number' | 'bankName'>[];
  /** Methods the shop has turned off in the admin are never offered. */
  enabled: Record<PaymentMethod, boolean>;
};

export type PaymentStart =
  /** The order is complete: cash, or a transfer the customer reports with a screenshot. */
  | { next: 'order-page' }
  /** For a future gateway: send the customer to its payment page. */
  | { next: 'redirect'; url: string };

/**
 * One way to pay. A real gateway (JazzCash API, card payments) is added by writing another
 * provider and putting it in the list in ./index.ts; checkout and orders stay as they are.
 */
export interface PaymentProvider {
  method: PaymentMethod;
  label: string;
  description(context: PaymentContext): string;
  /** False hides the method, for example when no account has been entered. */
  isOffered(context: PaymentContext): boolean;
  /** Extra charge for paying this way. */
  fee(context: PaymentContext): Paisa;
  /** Why it cannot be used for this order, in words for the customer. Null when it can. */
  problem(context: PaymentContext): string | null;
  start(order: { id: string; number: string; totalPaisa: Paisa }): Promise<PaymentStart>;
}
