import { internationalMobile } from './phone';

/** Things worth telling a customer. Each has an email and a WhatsApp text. */
export type OrderEvent =
  'placed' | 'paymentVerified' | 'paymentRejected' | 'shipped' | 'readyForPickup' | 'delivered';

/** Default WhatsApp texts. The shop can change them in the "whatsapp-templates" setting. */
export const WHATSAPP_EVENTS: Record<OrderEvent, string> = {
  placed:
    'Assalam o Alaikum {name}, thank you for your order {number} at Shamim Autos. Total: {total} ({payment}). Follow it here: {link}',
  paymentVerified:
    'Assalam o Alaikum {name}, we have received your payment of {total} for order {number}. We are preparing it now. {link}',
  paymentRejected:
    'Assalam o Alaikum {name}, we could not match your payment for order {number}. Please send the correct screenshot here: {link}',
  shipped:
    'Assalam o Alaikum {name}, your order {number} is on its way with {courier}. Tracking number: {tracking}. {link}',
  readyForPickup:
    'Assalam o Alaikum {name}, your order {number} is ready. You can collect it from our shop. {link}',
  delivered:
    'Assalam o Alaikum {name}, your order {number} was delivered. We hope you like it. Please tell us how we did: {link}',
};

export type MessageValues = Record<
  'name' | 'number' | 'total' | 'payment' | 'courier' | 'tracking' | 'link',
  string
>;

/** Fills {name} and friends. A placeholder we do not know is removed, so customers never see one. */
export const fillTemplate = (template: string, values: MessageValues) =>
  template
    .replace(/\{(\w+)\}/g, (_, key: string) => (key in values ? values[key as keyof MessageValues] : ''))
    .replace(/ {2,}/g, ' ')
    .trim();

/** Opens WhatsApp on the shop's phone with the message to this customer ready to send. */
export const customerWhatsappLink = (mobile: string, message: string) =>
  `https://wa.me/${internationalMobile(mobile)}?text=${encodeURIComponent(message)}`;
