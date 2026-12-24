# Shamim Autos & Decoration: project memory

Custom-coded, premium e-commerce website with a full admin panel. No WordPress, no page builders, no templates.

Work as a senior full-stack engineer, senior product designer and motion designer together.

Read this file first in every session. Then read [PROGRESS.md](PROGRESS.md) for what is done and [PLAN.md](PLAN.md) for structure, schema and routes.

## Business

- **Name:** Shamim Autos & Decoration (short: Shamim Autos)
- **Sells:** car spare parts, oils & lubricants, car decoration & accessories (lighting, interior, exterior styling)
- **Services:** oil change, turning (lathe/machining) work, decoration installation (lights, seat covers, wraps, multimedia etc.)
- **Phone / WhatsApp:** 0333-6021857 (international `+923336021857`, link `https://wa.me/923336021857`)
- **Country:** Pakistan
- **Currency:** PKR, shown as `Rs 12,500`
- **Language:** English only
- **Delivery:** all over Pakistan by courier, plus store pickup
- **Payments:**
  - Cash on Delivery
  - JazzCash / EasyPaisa (manual: show account details, customer uploads a screenshot)
  - Bank transfer (show IBAN, customer uploads a receipt)
- **Customers:** car owners, enthusiasts who want to style their car, and mechanics/workshops buying regularly. Most visitors use mobile phones on 4G.

## Brand identity (taken from the logo)

**Mood:** bold, fast, modern, motorsport-meets-luxury. Premium and confident, never cheap or cluttered.

### Colour tokens

Values marked "logo" were sampled from the logo file. The others come from the brief or were derived for contrast.

| Token | Value | Source | Use |
|---|---|---|---|
| `void` | `#050607` | brief | Page background. The logo's own black is pure `#000000`. |
| `carbon` | `#0E1012` | brief | Surfaces |
| `graphite` | `#1A1D21` | brief | Cards, raised surfaces |
| `neon` | `#90F20D` | logo, median of the "AUTOS" letters | Primary accent: CTAs, highlights, active states, glows. Never for large body text blocks. |
| `neon-light` | `#C4FF24` | logo, top of "AUTOS" | Gradient start, hover |
| `neon-deep` | `#4BDF01` | logo, bottom of "AUTOS" and the speed lines | Gradient end, pressed |
| `chrome-light` | `#FFFFFF` | logo, top of "SHAMIM" | Chrome gradient start |
| `chrome-mid` | `#C2C3C9` | logo, darkest band of "SHAMIM" | Chrome gradient middle |
| `chrome-end` | `#DFDFE2` | logo, bottom of "SHAMIM" | Chrome gradient end |
| `signal` | `#EE0708` | logo, median of the car stripe | Use VERY sparingly: sale badges, errors, one small accent line |
| `signal-fill` | `#DB0607` | derived | Red background behind white text. The logo red just misses the contrast minimum (4.497:1). |
| `signal-text` | `#FF5A5A` | derived | Small red text on dark surfaces |
| `text` | `#F2F4F5` | brief | Primary text |
| `text-muted` | `#9BA3AB` | brief | Secondary text |
| `warn-ink` | `#FFB020` dark, `#8A5300` light | derived | Amber "Check fitment" text and icons. Only for warnings, never decoration. |

Gradients, both vertical as in the logo:

- **Neon:** `#C4FF24` → `#90F20D` → `#4BDF01`
- **Chrome:** `#FFFFFF` → `#C2C3C9` at about 60% → `#DFDFE2`. Use for premium headings and metallic details.

Contrast rules (measured):

- Text on a neon button is `void`, never white (14.4:1 against 1.4:1).
- `signal` is only 3.8:1 on `graphite`, so small error text uses `signal-text` (5.5:1).

### Themes

- Dark is the default and the hero of the brand. Light exists as an option.
- Neon is unreadable as text on white (1.4:1). In the light theme, green text and icons use `neon-ink` `#2F7D0A` (4.8:1 on `#F6F7F8`). Neon stays as a button fill with `void` text.
- The header and footer stay dark in both themes, because the logo must always sit on a dark background.

### Typography

- **Display headings:** Saira variable font, weights 700–900, italic for hero headlines. A heavy, wide, slightly italic sans that echoes the logo.
- **Body:** Inter
- **Technical micro-labels and part numbers:** JetBrains Mono
- Load all fonts with `next/font/local` from `src/fonts`. These files are trimmed to the weights and widths the type scale uses (Saira upright 600–800 at 100–108% width, Saira italic 800–900 at 100–112%, Inter and JetBrains Mono 400–700). To use a weight or width outside those ranges, widen it in `scripts/trim-fonts.py`, then run `pnpm fonts:trim`. The untrimmed sources are in `scripts/fonts`.

### Signature visual motifs

- The car silhouette line from the logo
- Speed lines/slashes at a forward angle, like the logo's green strokes
- Gear and wrench icons
- Neon glow edges
- Brushed-metal and carbon-fibre textures (subtle)
- Thin technical grid lines
- Part numbers in mono font

### Logo

- Source file: `public/brand/logo.jpeg` (1600×454 JPEG, no transparency). Keep it untouched as the master.
- Always on dark backgrounds.
- Never stretch, recolour or add effects to it, except the approved neon glow animation.
- The master has cropping flaws, so the site uses cleaned cut-outs made by `pnpm brand:assets`. They work on dark surfaces only. See [MEDIA.md](MEDIA.md). Awaiting a transparent original from the designer.

## Tech stack (fixed)

| Area | Choice |
|---|---|
| Framework | Next.js latest stable (App Router), TypeScript strict |
| Styling and UI | Tailwind CSS, shadcn/ui (Radix) |
| Motion | Motion (Framer Motion), GSAP + ScrollTrigger, Lenis smooth scroll |
| 3D | React Three Fiber + Drei (one optional desktop-only 3D moment) |
| Database | PostgreSQL (Neon) + Prisma |
| Auth | Auth.js |
| Forms and validation | Zod, React Hook Form |
| Client state | Zustand (cart) |
| Images/video | Cloudinary |
| Email | Resend + React Email |
| Admin | TanStack Table, Recharts, Tiptap (rich text) |
| Testing | Vitest, Playwright |
| Package manager | pnpm |
| Hosting | Vercel |

External services are limited to **Vercel, Neon, Cloudinary and Resend**. Rate limiting is implemented with a Postgres table, not an extra service.

### Versions and conventions

- Prisma is pinned to 7.x. npm's `latest` tag points at an 8.0 release candidate, so never install it without a version.
- TypeScript stays on 6.0.x until Next's lint rules support 7.
- Install a library from the table only in the phase that first uses it.
- Type sizes are `type-*` classes (`type-h1`, `type-body`), never `text-*`. `text-neon` is a plain colour for dark surfaces; `text-accent-ink` is green text that works in both themes; `text-glow` and `text-chrome` are for headlines.
- Wrap anything that must stay dark in the light theme in `surface-dark`.
- Categories, vehicles, navigation and contact details live in `src/config`. Menus, placeholder pages and the seed all read from there.
- The chosen car is stored in the `sa-car` cookie (JSON of make, model, year, variant), so the server can filter on the first load. A car in the URL wins over the cookie. Use `useVehicle` / `useChooseVehicle` from `src/stores/vehicle.ts`, never read the cookie directly.
- Wishlist, compare, recently viewed and recent searches are zustand stores in `src/stores/lists.ts` that keep product ids only. Cards come from `/api/products?ids=`.
- The bottom nav is hidden on product pages, where the sticky buy bar takes its place, and at checkout.
- Add to the cart with `addToCart` from `src/components/product/add-to-cart.ts`, so the picture flies and the drawer opens. The cart keeps variant ids and quantities only; prices always come from `buildQuote` on the server.
- Orders change only through `src/server/orders.ts` (`placeOrder`, `changeOrderStatus`, `verifyPayment`, `rejectPayment`): it keeps stock, coupons and history right. Money rules are pure functions in `src/lib/pricing.ts`.
- `getAccount()` / `requireAccount(next)` from `src/server/session.ts` give the signed-in customer. Never call them in the store layout: it would make every page dynamic.
- Every public action or route calls `allowRequest(name, subject?)`. The limits are in one table in `src/server/rate-limit.ts`.
- Forms with a server action use `useActionForm` + `TextField` + `FormMessage`; actions answer with `ActionResult`.
- Guests open orders with a signed key (`src/server/signed-keys.ts`). Order numbers can be guessed, so a number alone never shows personal details.
- A new payment gateway is a new `PaymentProvider` in `src/server/payments`.
- Free times come from the pure functions in `src/lib/slots.ts` (working hours, capacity, blocked dates, notice). Bookings are saved only inside `withSlot` from `src/server/bookings.ts`, which re-checks the slot while holding a lock, so a place is never given twice. References come from `nextReference` (`BK-2026-000001`, `QT-…`).
- Guests open a booking with a signed `booking` key; the customer who made it can open it while signed in. A booking moved or made less than a day ahead is marked as reminded, so the daily reminder job skips it.
- Admin pages call `requireAdmin(area, path)` and admin actions wrap their body in `withAdmin(area, admin => …)`, both from `src/server/admin/session.ts`. Areas and roles are one table in `src/lib/admin-roles.ts`. Admin sessions are separate from customer sign-in.
- Every create, update and delete in the admin calls `logActivity` (`src/server/admin/activity.ts`) inside the same transaction; for updates pass `before` and `after` and only the changed fields are kept. Staff alerts go through `notifyStaff`.
- Variants keep `regularPaisa`, `salePaisa` and the sale dates as staff enter them. `pricePaisa` and `compareAtPaisa` are derived by `refreshSalePrices` (`src/server/admin/prices.ts`) on save and from the scheduled job; never write them directly.
- Catalogue pictures upload through `/admin/upload` (Cloudinary, or `LOCAL_FILES_DIR` in development). Staff-written descriptions pass `cleanRichText` before they are saved.
- Seed records that are only samples carry `isDemo`, so "Remove demo data" can delete them. New sample data must set it too.
- Booking, Oil Finder and package buttons share what was picked through `chooseAndBook` in `src/stores/booking.ts`.
- Import `toast` from `@/lib/toast`, never from `sonner`: it loads sonner only when the page is idle or a toast is shown.
- Code that only matters after a tap (dialogs, sheets, viewers) goes in its own file, loaded with `next/dynamic` and `ssr: false` on first open. Plain choices use a native `<select>`; the radix Select is for cases a native one can't handle.
- Catalogue links use `prefetch={false}`. Listing pages query the database, and prefetching every visible link floods it.
- Unbuilt pages are served by `src/app/(store)/[...slug]` from the `PLANNED_PAGES` list. Build the real route, then remove its entry.
- Settings live in the `Setting` table as typed groups in `src/server/settings.ts`: read with `getSetting(key)` (defaults fill gaps), write with `saveSetting(key, value, tx)` inside the admin action's transaction. Store details, SEO and analytics come from `getStoreInfo()` (`src/server/store-info.ts`); the main phone and WhatsApp stay in `src/config/site.ts`.
- CMS content is read through `src/server/content.ts`. Public content pages are static with `revalidate`, and every admin content action calls `revalidatePath` for the pages it changes (`revalidatePath('/', 'layout')` for anything in the store layout), so edits show without a redeploy.
- New public actions that create orders or bookings check `getStoreInfo().maintenance` and answer `MAINTENANCE_REFUSAL`.
- Staff alerts go through `alertStaff(kind, notice, lines)` and `alertLowStock` (`src/server/staff-alerts.ts`): bell plus email, each kind switchable in Settings → Alerts. Call them inside `after()`.
- Order lines copy the variant's cost into `unitCostPaisa` when the order is placed; reports use it, falling back to today's cost.
- `TextField` registers its field last, so an `onChange` passed to it is ignored: react to changes with `useWatch` + an effect. The Tiptap editor (`RichTextEditor`) is only loaded with `ssr: false` and uses `immediatelyRender: true`; without it the editor stays blank.
- Products and orders are soft-deleted: every query filters on `deletedAt`. Stock changes always write a `StockMovement`.
- Tests that need a database (`orders-db.test.ts`, all of `tests/e2e`) place real orders: use a test database, never the live one. The browser tests stop unless `DATABASE_URL` points to this computer. Set `LOCAL_FILES_DIR=.local` to read emails and uploads as files.
- Lighthouse on the owner's laptop: add `--throttling.cpuSlowdownMultiplier=1`. Its CPU scores about 250, so the default 4× slowdown gives misleading results.

### Commands

`pnpm dev` · `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build` · `pnpm test:e2e` (after a build) · `pnpm db:migrate` · `pnpm db:deploy` · `pnpm db:seed` · `pnpm order <number> [verify|reject|status]` (staff tool until the admin exists) · `pnpm brand:assets` · `pnpm demo:pictures` · `pnpm fonts:trim` (needs Python with fonttools and brotli)

## Golden rules

1. **Premium = restraint.** Generous spacing, strong hierarchy, few colours, perfect alignment, consistent 8px spacing grid, consistent radius (12px cards, 999px pills).
2. **Motion budget.** Every animation must have a purpose. Transform and opacity only. 60fps. Respect `prefers-reduced-motion` and Save-Data. Heavy effects (video, 3D, pinned scroll scenes) are desktop-first and lazy-loaded; mobile gets lighter versions.
3. **Performance budget (mobile, Lighthouse).** Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO 100. LCP < 2.5s, CLS < 0.1, INP < 200ms. Home page first-load JS as small as possible.
4. **Server Components by default.** Client components only where interaction is needed.
5. **Nothing unfinished in visible UI.** Never leave placeholders such as `{wa}`, TODO links, lorem ipsum, or links that 404.
6. **One header and one footer,** defined once in the layout. No default page titles printed above content.
7. **Every form:** Zod validation on client and server, friendly error messages, loading and success states.
8. **Money is stored as integers (paisa).** Never floats.
9. **Mobile first.** Test every screen at 360, 768, 1024 and 1440 px.
10. **After every phase:** run `pnpm typecheck && pnpm lint && pnpm test && pnpm build`, fix all errors, update PROGRESS.md, then give the owner a short summary and a checklist of what to check manually in the browser.

## Product categories

**Spare parts**

- Engine Parts
- Oils & Lubricants
- Filters
- Brake System
- Suspension & Steering
- Electrical & Sensors
- Cooling System
- Clutch & Transmission
- Fuel & Exhaust
- Body Parts & Mirrors
- Turned & Machined Parts

**Decoration**

- **Lighting:** LED headlights, fog lamps, ambient/interior lights, DRLs
- **Interior Styling:** seat covers, steering covers, floor mats, dashboard kits, perfumes
- **Exterior Styling:** body kits, spoilers, chrome trims, door visors, wraps & vinyl, stickers
- **Multimedia & Electronics:** Android panels, cameras, dashcams, speakers
- **Wheels & Rims**
- **Car Care:** polish, cleaners, covers
