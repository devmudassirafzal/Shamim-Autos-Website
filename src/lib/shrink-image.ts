/**
 * Makes phone photos small enough for 4G and for the server: at most `maxSide` pixels on the long side, saved as
 * JPEG. Keeps the original when it is already small, is not a picture, or cannot be read.
 */
export async function shrinkImage(
  file: File,
  {
    maxSide = 1800,
    quality = 0.85,
    minBytes = 400_000,
  }: { maxSide?: number; quality?: number; minBytes?: number } = {},
): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < minBytes) return file;
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return small && small.size < file.size ? small : file;
  } catch {
    return file;
  }
}
