import { internationalMobile } from './phone';

/** Things worth telling a customer. Each has an email and a WhatsApp text. */
export type OrderEvent =
  | 'placed'
  | 'paymentVerified'
  | 'paymentRejected'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'readyForPickup'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded';

/** Default WhatsApp texts. The shop can change them in the "whatsapp-templates" setting. */
export const WHATSAPP_EVENTS: Record<OrderEvent, string> = {
  placed:
    'Assalam o Alaikum {name}, thank you for your order {number} at Shamim Autos. Total: {total} ({payment}). Follow it here: {link}',
  paymentVerified:
    'Assalam o Alaikum {name}, we have received your payment of {total} for order {number}. We are preparing it now. {link}',
  paymentRejected:
    'Assalam o Alaikum {name}, we could not match your payment for order {number}. Please send the correct screenshot here: {link}',
  confirmed:
    'Assalam o Alaikum {name}, your order {number} is confirmed. We will let you know when it is on its way. {link}',
  packed: 'Assalam o Alaikum {name}, your order {number} is packed and will leave us soon. {link}',
  shipped:
    'Assalam o Alaikum {name}, your order {number} is on its way with {courier}. Tracking number: {tracking}. {link}',
  readyForPickup:
    'Assalam o Alaikum {name}, your order {number} is ready. You can collect it from our shop. {link}',
  delivered:
    'Assalam o Alaikum {name}, your order {number} was delivered. We hope you like it. Please tell us how we did: {link}',
  cancelled:
    'Assalam o Alaikum {name}, your order {number} has been cancelled. If you did not ask for this, please reply to this message. {link}',
  returned: 'Assalam o Alaikum {name}, we have received the items you returned from order {number}. {link}',
  refunded:
    'Assalam o Alaikum {name}, we have refunded {refund} for order {number}. It may take a few days to reach you. {link}',
};

/** Booking and quote messages, sent from the admin with one tap. Shop-editable like the order ones. */
export const WHATSAPP_SERVICE: Record<
  'bookingConfirmed' | 'bookingCancelled' | 'bookingCompleted' | 'bookingNoShow' | 'quoteReply',
  string
> = {
  bookingConfirmed:
    'Assalam o Alaikum {name}, your {service} booking {reference} is confirmed for {time}. See you at Shamim Autos. {link}',
  bookingCancelled:
    'Assalam o Alaikum {name}, your {service} booking {reference} for {time} has been cancelled. Reply here to book another time.',
  bookingCompleted:
    'Assalam o Alaikum {name}, thank you for visiting Shamim Autos for {service}. We hope you are happy with the work.',
  bookingNoShow:
    'Assalam o Alaikum {name}, we missed you for your {service} booking at {time}. Reply here and we will find you a new time.',
  quoteReply:
    'Assalam o Alaikum {name}, about your request {reference}: {message} Price: {price}. Reply here to go ahead.',
};

export type MessageValues = Record<
  'name' | 'number' | 'total' | 'payment' | 'courier' | 'tracking' | 'refund' | 'link',
  string
>;

/** Fills {name} and friends. A placeholder we do not know is removed, so customers never see one. */
export const fillTemplate = (template: string, values: Partial<Record<string, string>>) =>
  template
    .replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')
    .replace(/ {2,}/g, ' ')
    .trim();

/** Opens WhatsApp on the shop's phone with the message to this customer ready to send. */
export const customerWhatsappLink = (mobile: string, message: string) =>
  `https://wa.me/${internationalMobile(mobile)}?text=${encodeURIComponent(message)}`;
