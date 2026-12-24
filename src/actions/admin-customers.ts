'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { type ActionResult, invalid } from '@/lib/action-result';
import { customerDetailsSchema, type CustomerDetailsInput } from '@/schemas/admin-customers';
import { saveCustomerDetails } from '@/server/admin/customers';
import { withAdmin } from '@/server/admin/session';

export async function customerDetailsAction(
  customerId: string,
  input: CustomerDetailsInput,
): Promise<ActionResult> {
  return withAdmin('customers', async (admin) => {
    const parsed = customerDetailsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (
      !z.string().min(1).max(40).safeParse(customerId).success ||
      !(await saveCustomerDetails(customerId, parsed.data, admin))
    )
      return { ok: false, message: 'That customer was not found.' };
    revalidatePath('/admin', 'layout');
    return { ok: true };
  });
}
