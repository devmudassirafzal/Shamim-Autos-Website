import { z } from 'zod';

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a full email, like name@example.com.').max(254)),
});
