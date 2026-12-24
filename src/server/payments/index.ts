import 'server-only';
import type { PaymentMethod } from '@/generated/prisma/client';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { codProblem } from '@/lib/pricing';
import type { PaymentProvider } from './provider';

const cashOnDelivery: PaymentProvider = {
  method: 'COD',
  label: PAYMENT_LABEL.COD,
  // The fee and the limit exist because of the courier, so they do not apply at the shop counter.
  description: ({ delivery }) =>
    delivery === 'PICKUP' ? 'Pay in cash when you collect it.' : 'Pay in cash when you get your order.',
  isOffered: ({ enabled }) => enabled.COD,
  fee: ({ settings, delivery }) => (delivery === 'PICKUP' ? 0 : settings.codFeePaisa),
  problem: ({ amount, settings, delivery }) =>
    delivery === 'PICKUP' ? null : codProblem(amount + settings.codFeePaisa, settings.maxCodPaisa),
  start: async () => ({ next: 'order-page' }),
};

/** The customer sends money to our account and shows us the screenshot. Staff check it by hand. */
const manualTransfer = (method: PaymentMethod, description: string): PaymentProvider => ({
  method,
  label: PAYMENT_LABEL[method],
  description: () => description,
  isOffered: ({ accounts, enabled }) =>
    enabled[method] && accounts.some((account) => account.method === method),
  fee: () => 0,
  problem: () => null,
  start: async () => ({ next: 'order-page' }),
});

export const paymentProviders: PaymentProvider[] = [
  cashOnDelivery,
  manualTransfer('JAZZCASH', 'Send to our JazzCash number and upload the screenshot.'),
  manualTransfer('EASYPAISA', 'Send to our EasyPaisa number and upload the screenshot.'),
  manualTransfer('BANK_TRANSFER', 'Transfer to our bank account and upload the receipt.'),
];

export const paymentProvider = (method: PaymentMethod) =>
  paymentProviders.find((provider) => provider.method === method)!;
