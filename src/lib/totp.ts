import { createHmac, randomBytes } from 'node:crypto';

// Time-based one-time codes (RFC 6238), as made by Google Authenticator, Microsoft Authenticator and others:
// six digits from HMAC-SHA1 of the key and the number of 30-second steps since 1970.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error('Not a base32 key');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new random key, 160 bits as the standard recommends. */
export const newTotpKey = () => base32Encode(randomBytes(20));

export function hotp(key: Buffer, counter: number, digits = 6): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac('sha1', key).update(message).digest();
  const offset = hash[hash.length - 1]! & 15;
  const number = hash.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, '0');
}

export const STEP_SECONDS = 30;

export const totp = (key: string, now = Date.now(), digits = 6) =>
  hotp(base32Decode(key), Math.floor(now / 1000 / STEP_SECONDS), digits);

/** True when `code` is right for now or one step either side, so a slightly wrong phone clock still works. */
export function checkTotp(key: string, code: string, now = Date.now()): boolean {
  const clean = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const bytes = base32Decode(key);
  const step = Math.floor(now / 1000 / STEP_SECONDS);
  return [step - 1, step, step + 1].some((counter) => hotp(bytes, counter) === clean);
}

/** The address an authenticator app reads from the QR code. */
export const otpauthUri = (key: string, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?${new URLSearchParams({
    secret: key,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: String(STEP_SECONDS),
  })}`;

/** Ten one-time recovery codes like "7KQ2-M9XD", for when the phone is lost. */
export const newRecoveryCodes = () =>
  Array.from({ length: 10 }, () => {
    const code = base32Encode(randomBytes(5));
    return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
  });

export const normalizeRecoveryCode = (code: string) => code.toUpperCase().replace(/[^A-Z2-7]/g, '');
