# Progress

A phase is ticked only after golden rule 10 in [CLAUDE.md](CLAUDE.md) has been met: all checks pass, and the owner has a summary and a manual checklist.

Phases follow the owner's briefs. Phase 1 combined setup, design system, database and site shell. Phase 2 combined catalogue, search, product page, wishlist and compare. Services moved up to Phase 4 and the admin to Phase 5 with the owner's briefs. The phases after that are a proposed order and change as briefs arrive.

- [x] **Phase 1: Foundation.** Project setup, brand files, design system, layout shell, database schema and seed
- [x] **Phase 2: Catalogue.** Vehicle finder and saved car, shop and category pages with filters, product page, search palette and results page, wishlist, compare
- [x] **Phase 3: Commerce.** Cart drawer and page, checkout with three ways to pay, orders and stock, payment proof, tracking, customer accounts, emails, rate limits
- [x] **Phase 4: Services.** Services overview, oil change (packages, Oil Finder, booking), turning work (job types, before/after slider, quote with photos), decoration (services, lookbook teaser, booking, custom quote), booking page with calendar file, move and cancel, emails and day-before reminders
- [x] **Phase 5: Admin, part A.** Admin sign-in with optional two-step codes and session timeout, roles, dashboard, orders, payment checks and bookings lists, products (table, bulk actions, full form with pictures, description, fits, sale schedule), import and export, categories, brands, vehicles, inventory, reviews, demo data removal, activity log
- [ ] **Phase 6: Admin, part B.** Order page with status changes, printable invoice and packing slip; quotes; customers; coupons; services, packages, slot rules and blocked dates; content; reports; settings, payment accounts, delivery charges and staff accounts
- [ ] **Phase 7: Home page.** Category entry points, featured products, services, scroll scenes with mobile versions (the hero car finder is already built)
- [ ] **Phase 8: Reviews by customers.** Writing reviews after delivery. The rest of this phase (accounts) was built in Phase 3; approving and replying is in the admin.
- [ ] **Phase 9: Content pages.** Lookbook, blog, about, contact, FAQ, policies
- [ ] **Phase 10: Polish.** Optional 3D moment, SEO, accessibility, performance, security review
- [ ] **Phase 11: Launch.** Backups, real data, go-live

## Open items

- Neon database not connected yet. The migrations and seed were tested on a temporary local PostgreSQL only.
- Transparent logo from the designer ([MEDIA.md](MEDIA.md)).
- Address, opening hours, email and social links. Fill them in in `src/config/site.ts` and the footer shows them.
- **Mobile speed: measure it on the live site, not this laptop.** Done so far: fonts trimmed from 295 KB to 121 KB. Toasts, the filters sheet and the picture viewer now load only when needed. The sort menu is a native select, and the footer logo is no longer preloaded. First-load JavaScript is now 187 KB (home) and 203 KB (shop, product) compressed, about 150 KB of which is React and Next themselves. Lighthouse on this laptop swings too much to trust: the same product page scored 83, 86 and 96 in three runs, and the shop page 64 to 90. A trace showed why: Chrome on this Windows laptop spends 100–170 ms on first text rendering even with every web font and text rule removed, so that cost isn't in the site. Once the site is on Vercel, run PageSpeed Insights (mobile) on the home, a category and a product page. If they're under 90, the next cuts are the desktop mega menu (about 10 KB, loaded on phones too) and hydrating the hidden desktop filter sidebar on phones.
- The demo catalogue (60 products, reviews, delivery zones and prices) is invented for testing. It is labelled as samples and hidden from search engines. Real products, photos and courier prices come from the owner.
- **Before taking real orders, replace the sample values** in the database: payment accounts (JazzCash, EasyPaisa, bank; they say "SAMPLE ACCOUNT, DO NOT PAY"), courier prices and free-delivery limits, the highest COD amount (Rs 50,000), the COD fee (Rs 50) and the coupons (SAMPLE10, SAMPLE500, SAMPLESHIP). With `SEED_DEMO="false"` none of them are created.
- Cloudinary and Resend are not connected. Uploads and emails were tested with local files (`LOCAL_FILES_DIR`), so the real services still need one test each. Without Cloudinary, customers are asked to send the screenshot on WhatsApp.
- Payments are checked in the admin (`/admin/payments`). Other order status changes get their admin page in Phase 6; until then staff use `pnpm order` (see the top of `scripts/order.ts`).
- Unpaid transfer orders keep their stock until someone cancels them. An automatic time limit needs the scheduled jobs. The same jobs should delete old payment screenshots.
- The terms and return policy linked from checkout are still planned pages (Phase 9).
- An account without an email cannot reset its password by itself. The page points to WhatsApp.
- Product questions go to WhatsApp (prefilled message). No Q&A section.
- **Services sample data.** Package prices and contents, add-on prices, starting prices, the before/after gallery, the lookbook entries, the service pictures and the 29 oil recommendations are invented (`prisma/demo-services.ts`, only with `SEED_DEMO`). So are the **workshop hours** used for booking slots: Monday to Thursday and Saturday 10:00–19:00, Friday 10:00–12:30 and 14:30–19:00, Sunday closed; 30-minute oil change slots for 2 cars, 2-hour fitting slots for 1 car. The owner needs to give real hours, capacity and prices. Until Phase 6 adds their admin pages they are changed in the database.
- Booking settings (`bookings` in the Setting table): customers can move or cancel until 12 hours before, must book 2 hours ahead, see 30 days. Staff emails go to `staffEmail`, or to the owner accounts when it is empty.
- One scheduled job (`/api/cron/hourly`, through Vercel Cron in `vercel.json`) starts and ends scheduled sale prices and sends booking reminders. It needs `CRON_SECRET` set in Vercel. It runs once a day at 9 am in Pakistan (`0 4 * * *`), because Vercel's free plan allows no more. Reminders cover the next 34 hours, so every booking is reminded the day before. A scheduled sale starts or ends up to a day late; saving a product always applies its sale dates straight away. On the Pro plan, change the schedule to hourly (`0 * * * *`) for sales that start on the hour.
- Quote photos go to Cloudinary as private files. Until the quotes page (Phase 6), staff open them from the links in the email, which work for 7 days.
- The lookbook teaser links to `/lookbook`, which is still a planned page (Phase 9).

- **Product pictures need Cloudinary in production.** On Vercel there is no disk to keep them, so uploads, imported picture links and category or brand pictures fail with a clear message until the Cloudinary keys are set. Locally they go to `LOCAL_FILES_DIR`.
- **Admin accounts.** The owner account comes from `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` when the seed runs. Manager and staff accounts get their page in Phase 6; until then a developer adds them in the database with the role MANAGER or STAFF. Two-step codes are optional and set up by each owner under Sign-in security. Admin sessions end after 30 minutes without activity and after 12 hours at most (`admin` in the Setting table).
- **The main menu is fixed in `src/config/categories.ts`.** Category pages, filters and the product form follow the category tree in the admin, so a renamed or moved category shows there at once, but a new top-level category or a new menu entry needs a developer.
- Picture links in an import file are downloaded by the server: https only, no addresses inside private networks, 8 MB and 15 seconds at most each.
- Bulk import takes up to 5,000 rows a file and saves 50 rows at a time; a product's options are always saved together. Rows with problems are skipped and listed in the report.
- "Remove demo data" (owner only, `/admin/demo-data`) deletes every record the seed marked as a sample. A sample brand that real products use is kept. Orders and bookings keep their own copy of names and prices.
- The admin search finds orders, bookings and products. Customers join it in Phase 6.

## Log

- 2026-12-23: Phase 5 built: admin part A. 148 unit and database tests, 184 end-to-end checks at four widths. New admin checks: closed to visitors, every catalogue page checked for sideways scroll and accessibility, a product created with a sale price, a picture and car fits and then found in the shop and in search, a stock change with its reason.

- 2026-12-23: Phase 4 built: services, bookings, quotes and Oil Finder.
- 2026-12-21: Phase 3 built: commerce and customer accounts. 94 unit tests, 157 end-to-end checks at four widths (guest checkout with all three payment methods, cart, tracking, accounts, accessibility of the buying pages in both themes).
- 2026-12-16: Planning documents written.
- 2026-12-16: Phase 1 built.
- 2026-12-19: Client JavaScript trimmed (lazy toasts, filter sheet and picture viewer; native sort select).
- 2026-12-18: Fonts trimmed to the weights and widths in use (`pnpm fonts:trim`).
- 2026-12-18: Phase 2 built: catalogue, search, product page, wishlist, compare. 52 unit tests, 119 end-to-end checks at four widths.
