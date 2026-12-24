import { z } from 'zod';

export const customerDetailsSchema = z.object({
  tags: z
    .array(z.string().trim().min(1).max(30, 'Keep each tag under 30 characters.'))
    .max(12, 'Up to 12 tags.'),
  notes: z.string().trim().max(2000, 'Keep the notes under 2,000 characters.'),
  isBlocked: z.boolean(),
});

export type CustomerDetailsInput = z.input<typeof customerDetailsSchema>;
