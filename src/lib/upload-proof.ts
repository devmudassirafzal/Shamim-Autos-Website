import { OFFLINE } from './action-result';
import { shrinkImage } from './shrink-image';

export const PROOF_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';
const MAX_BYTES = 4 * 1024 * 1024;

type Upload = { number: string; key?: string; file: File; reference: string };

/** Sends a payment screenshot. Always answers; it never throws. */
export async function uploadProof({
  number,
  key,
  file,
  reference,
}: Upload): Promise<{ ok: boolean; message?: string }> {
  const picture = await shrinkImage(file);
  if (picture.size > MAX_BYTES)
    return { ok: false, message: 'That file is larger than 4 MB. Please choose a smaller one.' };
  const body = new FormData();
  body.set('number', number);
  if (key) body.set('key', key);
  body.set('reference', reference);
  body.set('file', picture, file.name);
  try {
    const response = await fetch('/api/orders/proof', { method: 'POST', body });
    return await response.json();
  } catch {
    return { ok: false, message: OFFLINE };
  }
}
