# Build plan

Rules, brand and stack are in [CLAUDE.md](CLAUDE.md). Phase order is in [PROGRESS.md](PROGRESS.md).

## 1. Approach

- One Next.js app holds the store and the admin, separated by route groups with their own layouts.
- Store pages are Server Components, cached and refreshed when the admin changes something. Cart, filters and galleries are small client components.
- Changes go through Server Actions: check permission, validate with Zod, call a function in `server/`, refresh the cache. Route handlers are only for auth, upload signing, search suggestions and scheduled jobs.
- Prices, stock, discounts and delivery fees are always recalculated on the server at checkout. The browser's cart is never trusted.

## 2. Folder structure

```
prisma/
  schema.prisma
  migrations/
  seed.ts
public/brand/
src/
  app/
    layout.tsx            fonts, theme, metadata
    (store)/              store layout: the one header and footer
    (auth)/               sign in, sign up, reset
    admin/                admin layout: sidebar, permission check
    api/
    sitemap.ts  robots.ts  not-found.tsx  error.tsx
  components/
    ui/                   shadcn/ui, restyled
    brand/                logo, speed lines, chrome text
    motion/               reveal, smooth scroll, reduced-motion checks
    store/  admin/  forms/
  server/                 server-only: database and business logic
    db.ts  auth.ts  permissions.ts  rate-limit.ts
    catalog/  orders/  payments/  services/  content/
  actions/                thin Server Actions
  schemas/                Zod schemas shared by client and server
  stores/cart.ts          Zustand
  emails/                 React Email templates
  lib/                    money, phone, slugs, env, SEO
  config/site.ts          name, phone, WhatsApp link, navigation
tests/
  unit/
  e2e/
```

## 3. Database

The schema is [prisma/schema.prisma](prisma/schema.prisma), which is the only source of truth. It covers:

- **People:** users and roles, customers (with or without a login), addresses, garage
- **Catalogue:** category tree, brands, products, variants, images, specs, vehicle compatibility, stock log, reviews, wishlist
- **Sales:** carts, orders, order items, status history, payments with proof, payment accounts, shipping zones and rates, coupons
- **Services:** services, packages, bookings, slot rules, blocked dates, quote requests with images, oil recommendations
- **Content:** content blocks, blog, FAQs, lookbook, testimonials, newsletter subscribers
- **System:** settings, notifications, activity log, rate limits

The first migration also adds checks Prisma cannot express: stock and prices never negative, order totals that add up, ratings from 1 to 5, years in order, and one default shipping zone.

**Roles:** customer, staff (orders, stock, bookings), manager (plus catalogue, content, coupons), owner (everything, including payment accounts, staff and settings).

## 4. Routes

### Store

| Route | Page |
|---|---|
| `/` | Home |
| `/shop` | All products. Filters and the chosen car live in the URL (`make`, `model`, `year`, `variant`, `fit=all`, `brand`, `price`, `stock`, `sale`, `sort`, `page`). |
| `/shop/[...category]` | For example `/shop/spare-parts/brake-system`, `/shop/decoration/lighting/fog-lamps` |
| `/product/[slug]` | Product |
| `/search` | Search results. Also Ctrl/⌘+K palette on every page. |
| `/compare` | Up to 4 products side by side |
| `/cart`, `/checkout` | Cart and checkout |
| `/order/[number]` | Status, details and payment upload, opened with a signed link. `/thanks` is the success page, `/invoice` the PDF. |
| `/track` | Guests enter order number and phone. Shows status and tracking only, never the address. |
| `/services` | The three services |
| `/services/oil-change`, `/services/turning`, `/services/decoration` | Each service, with its booking or quote form (Oil Finder on the oil change page) |
| `/bookings/[reference]` | A booking: confirmation, add to calendar, move or cancel. Opened with a signed link or by the signed-in customer. `/calendar` is the .ics file. |
| `/lookbook`, `/lookbook/[slug]` | Finished cars, with the products used |
| `/blog`, `/blog/[slug]` | Articles |
| `/wishlist` | Saved products |
| `/about`, `/contact`, `/faq` | Information |
| `/policies/[slug]` | Shipping, returns, privacy, terms |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` | Auth |
| `/account` | Overview, with `/orders`, `/addresses`, `/garage`, `/wishlist`, `/bookings`, `/profile` |

### Admin

| Route | Page |
|---|---|
| `/admin/login` | Staff sign-in, separate from customers, with an optional two-step code |
| `/admin` | Dashboard |
| `/admin/search` | Search from the top bar |
| `/admin/orders`, `/admin/orders/[id]` | Orders with status tabs and filters; the order page with payment check, status changes, tracking, notes, refunds. `/admin/orders-file/[id]` gives the A4 invoice and packing slip |
| `/admin/payments` | Payment proofs waiting for review |
| `/admin/products`, `/new`, `/[id]` | Products, images, variants, fitment |
| `/admin/products/import` | Import and export (CSV or Excel) |
| `/admin/categories`, `/admin/brands`, `/admin/vehicles` | Catalogue structure |
| `/admin/inventory`, `/admin/inventory/history` | Stock, low stock and movements |
| `/admin/bookings`, `/new`, `/[id]`, `/settings` | Booking calendar and list, walk-ins, working hours, slots and closed days |
| `/admin/quotes`, `/admin/quotes/[id]` | Quote requests: photos, reply, convert to a booking or a custom order |
| `/admin/customers`, `/admin/customers/[id]` | Customers, tags, notes; `/admin/customers-file` exports them |
| `/admin/coupons`, `/new`, `/[id]` | Coupons |
| `/admin/shipping`, `/admin/payment-settings` | Delivery zones and rates; payment methods and accounts |
| `/admin/reviews` | Review approval |
| `/admin/content/…` | Home, services, lookbook, about, FAQs, policies and blog |
| `/admin/reports` | Sales, categories, payment methods, top products, profit, bookings; `/admin/reports-file` gives CSVs |
| `/admin/staff` | Staff accounts and roles (owner) |
| `/admin/settings` | Store details, SEO, analytics, maintenance, alerts, WhatsApp messages (owner) |
| `/admin/account` | The signed-in person's password |
| `/admin/security` | The signed-in person's two-step codes |
| `/admin/activity` | Activity log (owner) |
| `/admin/demo-data` | Remove demo data (owner) |

Roles: Owner has everything. Manager has the catalogue, orders, bookings, customers, content, selling and reports. Staff have orders and bookings only. `src/lib/admin-roles.ts` holds the table; every admin page and action checks it on the server.

### API

`/api/auth/[...nextauth]`, `/api/search/suggest`, `/api/cron/hourly` (sale prices, booking reminders), `/api/files/...` (local pictures in development). Admin only: `/admin/upload` (catalogue pictures), `/admin/products-file` (template and export), `/admin/inventory-file` (stock export), `/admin/files/payment/[orderId]` (payment screenshots).

## 5. Risks

| Risk | Plan |
|---|---|
| **Animation against the speed target.** GSAP, Motion, Lenis and 3D together can break the 90+ mobile score. | The hero is real text and one optimised image, never video-first. GSAP, Lenis and 3D load only on capable desktops. Use CSS for simple effects. Check bundle size every phase. |
| **Logo file quality.** A JPEG with no transparency and flaws at the edges. | Use the designer's original vector if one exists. Otherwise redraw it as SVG and get approval in Phase 2. |
| **Product photos and data.** Poor photos will make a premium design look cheap. This is the largest job outside the code. | Agree a photo standard early. Consider bulk CSV import in the admin. |
| **Wrong part ordered.** Parts depend on make, model, year and engine. | Vehicle filter, clear fitment on each product, and a WhatsApp "check it fits my car" link. |
| **Fake or refused COD orders.** | Rate limits, staff confirm by phone or WhatsApp before dispatch, optional COD limit. |
| **Fake or reused payment screenshots.** | Staff check the money arrived before marking paid. Record the transaction reference and flag duplicates. Stock is reserved with a time limit. |
| **Payment proofs are private.** | Private Cloudinary files, short-lived signed links, staff only, deleted after a set period. |
| **Two people buying the last item.** | Reduce stock inside a database transaction, only if enough remains. |
| **Upload size.** Vercel limits request bodies to about 4.5 MB, which phone photos can exceed. | The browser shrinks photos before sending them to our server, which checks the type and a 4 MB limit and stores them as private files. |
| **Hosting plan.** Vercel's free Hobby plan is for non-commercial use. | Budget for Vercel Pro at launch. Check the Neon, Cloudinary and Resend limits then too. |
| **Database sleep.** Neon can pause when idle, so the first request is slow. | Cache store pages, use pooled connections, pick matching regions close to Pakistan. |
| **Email.** Resend needs a verified domain, and many customers rely on WhatsApp. | Set up the domain early. Email stays optional for guests; they get an order page and a WhatsApp link. Automated WhatsApp messages are out of scope. |
| **Auth.js limits.** Password sign-in uses token sessions, which cannot be cancelled directly. | `sessionVersion` on the user lets us sign people out. Recheck the role on the server for every admin action. |
| **Couriers.** Courier APIs are outside the approved services. | Staff enter the courier and tracking number by hand. |
| **Version mismatches.** Newest releases may not work together at once. | Check compatibility in Phase 1, then pin exact versions. |

## 6. Assumptions to confirm

1. Guests can check out without an account.
2. Bookings use time slots set by staff (slot rules and blocked dates). A booking is confirmed straight away, because the slot is checked free while a lock is held; staff call if something changes. Turning work is quoted, not booked.
3. Workshops pay normal prices. Trade pricing is not in the brief and would change the schema.

## 7. Needed from the owner

- Store address, map location, opening hours and social links
- JazzCash, EasyPaisa and bank account details (entered in the admin, never stored in code)
- Delivery charges by city or weight, and the return policy
- Domain name
- The logo's original design file, if available
- Product list with prices, part numbers and photos
