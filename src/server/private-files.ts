import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Payment screenshots are private: in Cloudinary they are "authenticated" files, which have no public address.
// LOCAL_FILES_DIR is for testing without a Cloudinary account.

const TYPES = [
  {
    ext: 'jpg',
    mime: 'image/jpeg',
    test: (b: Buffer) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  },
  {
    ext: 'png',
    mime: 'image/png',
    test: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  },
  {
    ext: 'webp',
    mime: 'image/webp',
    test: (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  },
  { ext: 'pdf', mime: 'application/pdf', test: (b: Buffer) => b.toString('latin1', 0, 5) === '%PDF-' },
];

/** Looks at the bytes, not the file name, which anyone can change. */
export const detectFileType = (bytes: Buffer) => TYPES.find((type) => type.test(bytes)) ?? null;

const cloudinary = () => {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  return cloud && key && secret ? { cloud, key, secret } : null;
};

export const canStoreFiles = () => Boolean(cloudinary() || process.env.LOCAL_FILES_DIR);

/** Cloudinary's request signature: the sorted values and the secret, hashed. */
const sign = (params: Record<string, string>, secret: string) =>
  createHash('sha1')
    .update(
      Object.keys(params)
        .sort()
        .map((key) => `${key}=${params[key]}`)
        .join('&') + secret,
    )
    .digest('hex');

/** An address for staff to look at a saved file. In Cloudinary it stops working after `hours`. */
export function privateFileUrl(id: string, hours = 1): string {
  if (id.startsWith('local:'))
    return path.resolve(
      /* turbopackIgnore: true */ process.env.LOCAL_FILES_DIR ?? '.local',
      id.slice('local:'.length),
    );
  const config = cloudinary();
  if (!config) return id;
  const dot = id.lastIndexOf('.');
  const now = Math.floor(Date.now() / 1000);
  const params = {
    public_id: id.slice(0, dot),
    format: id.slice(dot + 1),
    type: 'authenticated',
    timestamp: String(now),
    expires_at: String(now + hours * 3600),
  };
  const query = new URLSearchParams({
    ...params,
    api_key: config.key,
    signature: sign(params, config.secret),
  });
  return `https://api.cloudinary.com/v1_1/${config.cloud}/image/download?${query}`;
}

/** Saves a file and returns the id to keep in the database. */
export async function storePrivateFile(folder: string, bytes: Buffer): Promise<string> {
  const type = detectFileType(bytes);
  if (!type) throw new Error('Unsupported file type');
  const name = randomUUID();
  const config = cloudinary();

  if (!config) {
    const root = process.env.LOCAL_FILES_DIR;
    if (!root) throw new Error('File storage is not set up. See .env.example.');
    const file = path.join(/* turbopackIgnore: true */ root, folder, `${name}.${type.ext}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return `local:${folder}/${name}.${type.ext}`;
  }

  const params: Record<string, string> = {
    folder: `shamim-autos/${folder}`,
    public_id: name,
    timestamp: String(Math.floor(Date.now() / 1000)),
    type: 'authenticated',
  };
  const body = new FormData();
  for (const [key, value] of Object.entries(params)) body.set(key, value);
  body.set('api_key', config.key);
  body.set('signature', sign(params, config.secret));
  body.set('file', new Blob([new Uint8Array(bytes)], { type: type.mime }), `${name}.${type.ext}`);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloud}/image/upload`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Cloudinary refused the upload (${response.status})`);
  const saved = (await response.json()) as { public_id: string; format?: string };
  return `${saved.public_id}.${saved.format ?? type.ext}`;
}

export type StoredImage = { url: string; cloudinaryId: string | null; width: number; height: number };

/**
 * Saves a product or category picture where the shop can show it: a public Cloudinary image, or with
 * LOCAL_FILES_DIR a file served by /api/files. `size` is what the browser measured, used when Cloudinary
 * does not say.
 */
export async function storePublicImage(
  folder: string,
  bytes: Buffer,
  size: { width: number; height: number },
): Promise<StoredImage> {
  const type = detectFileType(bytes);
  if (!type || type.ext === 'pdf') throw new Error('Unsupported file type');
  const name = randomUUID();
  const config = cloudinary();

  if (!config) {
    const root = process.env.LOCAL_FILES_DIR;
    if (!root) throw new Error('File storage is not set up. See .env.example.');
    const file = path.join(/* turbopackIgnore: true */ root, 'public', folder, `${name}.${type.ext}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return { url: `/api/files/${folder}/${name}.${type.ext}`, cloudinaryId: null, ...size };
  }

  const params: Record<string, string> = {
    folder: `shamim-autos/${folder}`,
    public_id: name,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const body = new FormData();
  for (const [key, value] of Object.entries(params)) body.set(key, value);
  body.set('api_key', config.key);
  body.set('signature', sign(params, config.secret));
  body.set('file', new Blob([new Uint8Array(bytes)], { type: type.mime }), `${name}.${type.ext}`);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloud}/image/upload`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Cloudinary refused the upload (${response.status})`);
  const saved = (await response.json()) as {
    public_id: string;
    secure_url: string;
    width?: number;
    height?: number;
  };
  return {
    url: saved.secure_url,
    cloudinaryId: saved.public_id,
    width: saved.width ?? size.width,
    height: saved.height ?? size.height,
  };
}

/** Reads a picture saved by `storePublicImage` without Cloudinary. Null for anything else. */
export async function readLocalPublicImage(parts: string[]) {
  const root = process.env.LOCAL_FILES_DIR;
  if (!root || parts.length !== 2 || !parts.every((part) => /^[a-z0-9-]+(\.[a-z]{3,4})?$/i.test(part)))
    return null;
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(path.join(/* turbopackIgnore: true */ root, 'public', ...parts)).catch(
    () => null,
  );
  const type = bytes && detectFileType(bytes);
  return bytes && type && type.ext !== 'pdf' ? { bytes, mime: type.mime } : null;
}

/** Width and height read from a JPEG, PNG or WebP file's header, without decoding it. */
export function imageSize(bytes: Buffer): { width: number; height: number } | null {
  const type = detectFileType(bytes)?.ext;
  if (type === 'png' && bytes.length >= 24)
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (type === 'webp' && bytes.length >= 30) {
    const chunk = bytes.toString('latin1', 12, 16);
    if (chunk === 'VP8 ')
      return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = bytes.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  if (type === 'jpg') {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1]!;
      const length = bytes.readUInt16BE(at + 2);
      // Start-of-frame markers, except the ones that are not frames (DHT, JPG, DAC).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
      at += 2 + length;
    }
  }
  return null;
}

const PRIVATE_HOST =
  /^(localhost|.*\.local|.*\.internal|0\.|10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:)/i;

/** Downloads a picture named in an import file and saves it like an upload. */
export async function storeImageFromUrl(folder: string, url: string): Promise<StoredImage> {
  const address = new URL(url);
  if (address.protocol !== 'https:' || PRIVATE_HOST.test(address.hostname))
    throw new Error('Only public https:// links can be used.');
  const response = await fetch(address, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15_000),
    headers: { Accept: 'image/*' },
  });
  if (!response.ok) throw new Error(`The link answered ${response.status}.`);
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > 8 * 1024 * 1024) throw new Error('The picture is over 8 MB.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) throw new Error('The picture is over 8 MB.');
  const size = imageSize(bytes);
  if (!size) throw new Error('The link is not a JPG, PNG or WebP picture.');
  return storePublicImage(folder, bytes, size);
}
