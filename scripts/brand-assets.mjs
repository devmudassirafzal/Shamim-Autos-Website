// Builds every logo and icon file from the master logo. Run: pnpm brand:assets
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const MASTER = 'public/brand/logo.jpeg';
const VOID = { r: 5, g: 6, b: 7 };

const { data: source, info } = await sharp(MASTER).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;

/** Cropping flaws in the master: grey patch top right, marks on the right edge, green sliver bottom right. */
const isFlaw = (x, y) => (x > 1520 && y < 75) || (x > 1574 && y < 200) || (x > 1550 && y > 415);

/**
 * Turns the black background into real transparency: brightness becomes alpha.
 * Dark areas inside the artwork go transparent too, so the result only works on dark surfaces.
 */
function cutout(keep) {
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const [r, g, b] = [source[i], source[i + 1], source[i + 2]];
      const peak = Math.max(r, g, b);
      if (peak < 14 || isFlaw(x, y) || !keep(x, y, r, g, b)) continue;
      const alpha = peak / 255;
      out.set([r / alpha, g / alpha, b / alpha, peak], (y * W + x) * 4);
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } });
}

const full = await cutout(() => true)
  .extract({ left: 12, top: 12, width: 1564, height: 430 })
  .png()
  .toBuffer();
await sharp(full).png({ compressionLevel: 9 }).toFile('public/brand/logo-full.png');
await sharp(full).webp({ quality: 92, alphaQuality: 100 }).toFile('public/brand/logo-full.webp');

// For emails and invoices: small, with its own black background, as email apps may show a white one.
await sharp(full)
  .resize({ width: 440 })
  .flatten({ background: '#000000' })
  .png({ palette: true, compressionLevel: 9 })
  .toFile('public/brand/logo-email.png');

// Car silhouette and gear only: drop the green strokes around them and the spanner.
const isGreen = (r, g, b) => g > r + 5 && g > b + 5;
const isSpanner = (x, y) => x > 1366 && y > 110 && x + y > 1528;
const mark = await cutout(
  (x, y, r, g, b) => !isGreen(r, g, b) && !isSpanner(x, y) && y < (x < 800 ? 196 : 206),
)
  .extract({ left: 222, top: 22, width: 1202, height: 186 })
  .png()
  .toBuffer();
await sharp(mark).png({ compressionLevel: 9 }).toFile('public/brand/logo-mark.png');
await sharp(mark).webp({ quality: 92, alphaQuality: 100 }).toFile('public/brand/logo-mark.webp');

// Icons use the logo's own "S": the car is six times wider than tall and vanishes at 16px.
const isGlow = (x, y) => y < 290 && x < 86 - (y - 230) * 0.3;
const isNextLetter = (x, y) => x > 170 + (336 - y) * 0.28;
const letterArea = await cutout((x, y, r, g, b) => !isGreen(r, g, b) && !isGlow(x, y) && !isNextLetter(x, y))
  .extract({ left: 46, top: 214, width: 164, height: 124 })
  .png()
  .toBuffer();
const letter = await sharp(letterArea).trim().png().toBuffer();

async function icon(size, radius = 0) {
  const inner = Math.round(size * 0.74);
  const art = await sharp(letter).resize({ width: inner, height: inner, fit: 'inside' }).png().toBuffer();
  const bar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
    <rect width="64" height="64" rx="${radius}" fill="#050607"/>
    <path d="M12 56 L14 51 H54 L52 56 Z" fill="#90F20D"/></svg>`;
  return sharp(Buffer.from(bar))
    .composite([{ input: art, left: Math.round((size - inner) / 2), top: Math.round(size * 0.14) }])
    .png()
    .toBuffer();
}

/** An .ico file is a small header followed by PNG images. */
async function ico(sizes) {
  const images = await Promise.all(sizes.map((size) => icon(size, 12)));
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((image, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(sizes[i], at);
    header.writeUInt8(sizes[i], at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(image.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
}

await writeFile('src/app/favicon.ico', await ico([16, 32, 48]));
await writeFile('src/app/apple-icon.png', await icon(180));
await writeFile('public/brand/icon-192.png', await icon(192));
await writeFile('public/brand/icon-512.png', await icon(512));

// Social sharing image.
const slash = (x, y, length, thickness, opacity) => {
  const rise = length * 0.36;
  return `<path d="M${x} ${y} l${length} ${-rise} v${thickness} l${-length} ${rise} z" fill="url(#g)" opacity="${opacity}"/>`;
};
const backdrop = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><linearGradient id="g"><stop offset="0" stop-color="#4BDF01" stop-opacity="0"/>
  <stop offset=".5" stop-color="#90F20D"/><stop offset="1" stop-color="#4BDF01" stop-opacity="0"/></linearGradient></defs>
  <rect width="1200" height="630" fill="rgb(${VOID.r},${VOID.g},${VOID.b})"/>
  ${slash(-80, 250, 620, 14, 0.3)}${slash(-60, 300, 460, 5, 0.22)}
  ${slash(700, 640, 600, 14, 0.3)}${slash(820, 660, 440, 5, 0.22)}</svg>`;
const logo = await sharp(full).resize({ width: 920 }).png().toBuffer({ resolveWithObject: true });
await sharp(Buffer.from(backdrop))
  .composite([{ input: logo.data, left: 140, top: Math.round((630 - logo.info.height) / 2) }])
  .png({ compressionLevel: 9 })
  .toFile('src/app/opengraph-image.png');

// Demo product pictures are drawn by scripts/demo-pictures.mjs.
