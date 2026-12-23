# Media and brand files

## Action needed: ask the designer for a transparent logo

The master, `public/brand/logo.jpeg`, has a solid black background and no transparency. It also has cropping flaws: a grey patch top right, small marks on the right edge and a green sliver bottom right.

**Please ask for:** the original vector file (AI, SVG or PDF), or a transparent PNG at least 3000px wide.

Until it arrives, the site places the logo **only on black or near-black surfaces**. The files below are computer-made cut-outs: the black was turned into transparency, so dark details inside the artwork are see-through and it looks wrong on light backgrounds.

## Files

Everything except the master is generated. Run `pnpm brand:assets` after replacing the master, then check the results by eye, because the crop positions are set for this exact file.

| File | Use |
|---|---|
| `public/brand/logo.jpeg` | Master. Do not edit. |
| `public/brand/logo-full.png`, `.webp` | Header, footer, emails |
| `public/brand/logo-mark.png`, `.webp` | Car and gear only |
| `public/brand/icon-192.png`, `icon-512.png` | App icons |
| `src/app/favicon.ico`, `apple-icon.png` | Browser tab and phone home screen |
| `src/app/opengraph-image.png` | Picture shown when a link is shared (1200×630) |
| `public/placeholders/*-1.webp`, `*-2.webp` | Demo product pictures, a front and a second view per category. Made by `pnpm demo:pictures`. Every one is captioned "demo picture" and they go once real photos are uploaded to Cloudinary. |
| `src/components/brand/CarLine.tsx` | Car outline, traced by hand over the master |

The small icons use the logo's "S", not the car. The car is six times wider than it is tall and disappears at 16px.
