// Draws two demo pictures for every top-level category: a front view and a close-up.
// They are clearly labelled demo pictures and are replaced by real photos in the admin.
// Run with: pnpm demo:pictures
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

/** Category slug → Lucide icon file. Keep in step with src/components/layout/category-icons.ts. */
const ICONS = {
  'engine-parts': 'cog',
  'oils-and-lubricants': 'droplets',
  filters: 'funnel',
  'brake-system': 'disc-3',
  'suspension-and-steering': 'spline',
  'electrical-and-sensors': 'zap',
  'cooling-system': 'thermometer',
  'clutch-and-transmission': 'settings-2',
  'fuel-and-exhaust': 'fuel',
  'body-parts-and-mirrors': 'car-front',
  'turned-and-machined-parts': 'drill',
  lighting: 'lightbulb',
  'interior-styling': 'armchair',
  'exterior-styling': 'car',
  'multimedia-and-electronics': 'monitor-play',
  'wheels-and-rims': 'circle-dot',
  'car-care': 'spray-can',
};

const SIZE = 1200;

async function iconMarkup(file) {
  const { __iconData } = await import(`lucide-react/dist/esm/icons/${file}.mjs`);
  return __iconData.node
    .map(([tag, attrs]) => {
      const list = Object.entries(attrs)
        .filter(([key]) => key !== 'key')
        .map(([key, value]) => `${key}="${value}"`)
        .join(' ');
      return `<${tag} ${list}/>`;
    })
    .join('');
}

const frame = (inner, label) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <defs>
    <radialGradient id="glow" cx=".5" cy=".62" r=".5"><stop offset="0" stop-color="#90F20D" stop-opacity=".16"/><stop offset="1" stop-color="#90F20D" stop-opacity="0"/></radialGradient>
    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#FFFFFF" stroke-opacity=".05" stroke-width="2"/></pattern>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="#0E1012"/>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#grid)"/>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#glow)"/>
  <path d="M0 1010 L1200 640 V700 L0 1070z" fill="#90F20D" opacity=".07"/>
  ${inner}
  <text x="600" y="1110" fill="#9BA3AB" font-family="Consolas, monospace" font-size="30" letter-spacing="8" text-anchor="middle">${label}</text>
</svg>`;

await mkdir('public/placeholders', { recursive: true });

for (const [slug, file] of Object.entries(ICONS)) {
  const icon = await iconMarkup(file);
  const stroke = (colour, width) =>
    `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;

  const front = frame(
    `<g transform="translate(330 300) scale(22.5)" ${stroke('#DFDFE2', 1.1)}>${icon}</g>
     <ellipse cx="600" cy="900" rx="300" ry="22" fill="#000" opacity=".5"/>`,
    'DEMO PICTURE',
  );
  const detail = frame(
    `<g transform="translate(-180 -120) scale(48) rotate(-12 12 12)" ${stroke('#9BA3AB', 0.55)}>${icon}</g>
     <g transform="translate(-180 -120) scale(48) rotate(-12 12 12)" ${stroke('#90F20D', 0.18)} opacity=".8">${icon}</g>`,
    'DEMO PICTURE · DETAIL',
  );

  await sharp(Buffer.from(front)).webp({ quality: 80 }).toFile(`public/placeholders/${slug}-1.webp`);
  await sharp(Buffer.from(detail)).webp({ quality: 80 }).toFile(`public/placeholders/${slug}-2.webp`);
}

// Wide pictures for the service pages, and before/after pairs for the turning work gallery.
const WIDE = { width: 1600, height: 900 };
const wide = (
  inner,
  label,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE.width}" height="${WIDE.height}">
  <defs>
    <radialGradient id="glow" cx=".62" cy=".55" r=".55"><stop offset="0" stop-color="#90F20D" stop-opacity=".2"/><stop offset="1" stop-color="#90F20D" stop-opacity="0"/></radialGradient>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#050607"/><stop offset=".55" stop-color="#050607" stop-opacity="0"/></linearGradient>
    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#FFFFFF" stroke-opacity=".05" stroke-width="2"/></pattern>
  </defs>
  <rect width="100%" height="100%" fill="#0E1012"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <path d="M520 900 L1100 0 H1160 L580 900z" fill="#90F20D" opacity=".06"/>
  <path d="M700 900 L1280 0 H1300 L720 900z" fill="#90F20D" opacity=".08"/>
  ${inner}
  <rect width="100%" height="100%" fill="url(#fade)"/>
  <text x="1540" y="860" fill="#9BA3AB" font-family="Consolas, monospace" font-size="26" letter-spacing="7" text-anchor="end">${label}</text>
</svg>`;

const SERVICES = { 'oil-change': 'droplets', turning: 'drill', decoration: 'sparkles' };
const BEFORE_AFTER = { bush: 'cog', drum: 'disc-3', pulley: 'circle-dot' };
await mkdir('public/placeholders/services', { recursive: true });
const line = (colour, width) =>
  `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;

for (const [slug, file] of Object.entries(SERVICES)) {
  const icon = await iconMarkup(file);
  const svg = wide(
    `<g transform="translate(780 90) scale(30) rotate(-8 12 12)" ${line('#DFDFE2', 0.9)}>${icon}</g>
     <g transform="translate(780 90) scale(30) rotate(-8 12 12)" ${line('#90F20D', 0.25)} opacity=".9">${icon}</g>`,
    'DEMO PICTURE',
  );
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(`public/placeholders/services/${slug}.webp`);
}

for (const [slug, file] of Object.entries(BEFORE_AFTER)) {
  const icon = await iconMarkup(file);
  const scratches = Array.from({ length: 26 }, (_, i) => {
    const x = 520 + ((i * 137) % 640);
    const y = 140 + ((i * 89) % 600);
    return `<path d="M${x} ${y} l${40 + (i % 5) * 18} ${(i % 3) * 9 - 9}" stroke="#5A3B1E" stroke-width="${2 + (i % 3)}" opacity=".7"/>`;
  }).join('');
  const before = wide(
    `<g transform="translate(560 90) scale(30)" ${line('#6E5A44', 1.2)}>${icon}</g>${scratches}`,
    'DEMO PICTURE · BEFORE',
  );
  const after = wide(
    `<g transform="translate(560 90) scale(30)" ${line('#F2F4F5', 0.9)}>${icon}</g>
     <g transform="translate(560 90) scale(30)" ${line('#90F20D', 0.25)}>${icon}</g>`,
    'DEMO PICTURE · AFTER',
  );
  await sharp(Buffer.from(before))
    .webp({ quality: 80 })
    .toFile(`public/placeholders/services/${slug}-before.webp`);
  await sharp(Buffer.from(after))
    .webp({ quality: 80 })
    .toFile(`public/placeholders/services/${slug}-after.webp`);
}

console.log(
  `Drew ${Object.keys(ICONS).length * 2} product and ${Object.keys(SERVICES).length + Object.keys(BEFORE_AFTER).length * 2} service demo pictures in public/placeholders.`,
);
