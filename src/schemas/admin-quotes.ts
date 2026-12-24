import { z } from 'zod';
import { ALL_CITIES } from '@/config/cities';
import { money, optionalMoney, text } from './admin-product';

// Quote request forms, checked the same way in the browser and in the server actions.

export const quoteReplySchema = z.object({
  price: money('price').refine((paisa) => paisa > 0, 'Enter a price above zero.'),
  message: text(1000).min(10, 'Write a short message: what the price covers and how long it takes.'),
});

export type QuoteReplyInput = z.input<typeof quoteReplySchema>;

export const quoteOrderSchema = z
  .object({
    itemName: text(120).min(3, 'Name the item, like "Turned axle bush, 2 pcs".'),
    price: money('price').refine((paisa) => paisa > 0, 'Enter a price above zero.'),
    delivery: z.enum(['PICKUP', 'COURIER']),
    city: z.string().max(60).default(''),
    address: text(300).default(''),
    shipping: optionalMoney('delivery charge'),
    payment: z.enum(['COD', 'JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER']),
  })
  .superRefine((value, context) => {
    if (value.delivery !== 'COURIER') return;
    if (!ALL_CITIES.includes(value.city))
      context.addIssue({ code: 'custom', path: ['city'], message: 'Choose the city.' });
    if (value.address.length < 10)
      context.addIssue({ code: 'custom', path: ['address'], message: 'Enter the full delivery address.' });
  });

export type QuoteOrderInput = z.input<typeof quoteOrderSchema>;
