# Dink Over Coffee

Mobile-first session registration for the Dink Over Coffee pickleball community.

- **Frontend:** Vite + React + Tailwind, deployed on Vercel as a static SPA (with an `/admin` area for organizers).
- **Backend:** Vercel serverless functions (`api/*.js`) backed by a Supabase (Postgres) database.
- **Auth:** Supabase Auth — organizers sign in to reach `/admin`; admin-only API routes check the bearer token.
- **Payments:** Cashfree Payments — server-side orders, order status re-fetched from Cashfree (never trusted from the client) before a slot is confirmed. Optional per-deployment: if `VITE_CASHFREE_MODE` isn't set, the frontend falls back to free registration (`register`/`waitlist`) instead of the paid checkout flow.
- **Email:** Resend, for booking confirmations (with an .ics calendar attachment) and organizer broadcast emails.
- **Concurrency:** Hold-then-confirm for paid sessions. A slot is held for `HOLD_TTL_MINUTES` (default 5) when checkout starts; expired holds free up automatically. Free registrations use an insert-then-verify pattern (`atomicRegister`) to avoid overbooking under concurrent requests.

> `apps-script/Code.gs` is an early, unused prototype of a Google Apps Script + Sheets backend. It predates the current Supabase/Vercel backend and isn't wired into the app — ignore it unless you're specifically reviving that approach.

## Repo layout

```
frontend/          Vite + React + Tailwind app (public booking flow, /live, and /admin)
  src/
    components/     Public-facing pages (Landing, RegisterTab, PlayersTab, ...)
      ladder/        Shared DUPR ladder UI (live data hook, game card, round list, points table, podium)
    admin/          Organizer dashboard (sessions, players, venues, UPI accounts, waivers, finances, DUPR ladder)
    lib/ladder.js   Pure DUPR ladder logic — rotating-partner fixture generation, score validation, standings, roster from session entries
    api.js          Thin fetch wrapper around the /api/* endpoints
    supabase.js     Browser Supabase client (anon key)
api/                Vercel serverless functions — one file per route (Vercel's Hobby plan caps the function count, so routes are consolidated with an `action` field where it makes sense, e.g. `waiver.js`, `shop.js`)
  _lib/             Shared server helpers (supabase client, slot counting, atomic register, Cashfree, rate limiting, email) — underscore prefix excludes these from Vercel's function count
  _dev-server.js    Minimal local HTTP server that mounts api/*.js for `npm run dev:api` — underscore-prefixed so it isn't deployed as its own function
supabase/migrations/  SQL schema/RLS for tables not fully expressible as "run this once by hand" — the organizer role check and the DUPR ladder (see Roles and DUPR ladder below)
apps-script/        Legacy/unused Apps Script prototype — not part of the current stack
tests/              Vitest tests for the api/ handlers and frontend/src/lib pure functions
vercel.json         Vercel build + routing config
```

## Setup

### 1. Supabase project

Create a Supabase project and set up (at minimum) these tables — inferred from the API code, since there's no migrations folder in this repo yet:

- **sessions** — `id, date, time, venue, price, max_slots, waitlist_max, beginner_slots, beginner_waitlist_max, active, title, description, event_type, venue_id`
  - `event_type` is one of `regular`, `dupr`, `dupr_doubles`, `dupr_teams` — controls whether DUPR IDs / partner fields are required.
  - `beginner_slots` / `beginner_waitlist_max` are nullable — leave null for sessions that don't split capacity by skill.
- **players** — `id, session_id, name, phone, email, skill, dupr_id, partner_name, partner_phone, partner_dupr_id, needs_partner, amount, razorpay_payment_id, razorpay_order_id, status (confirmed|waitlisted), created_at`. `razorpay_payment_id`/`razorpay_order_id` are legacy column names kept as-is post-Cashfree-migration (to avoid a schema change against live data) — both now hold the Cashfree `order_id`.
- **holds** — `id, session_id, razorpay_order_id, player (jsonb snapshot of the registration form, read back on payment confirmation), expires_at, status (active|consumed), slots`. `razorpay_order_id` holds the Cashfree `order_id` (see note above).
- **venues** — `id, name, address, google_maps_url`
- **upi_accounts** — `id, label, upi_id, qr_image_url`. RLS-locked to `authenticated` only (organizer, via `/admin` → Manage → Payment Methods) — no anon policy at all, since public pages never query it directly; they get UPI details through server-side API routes using the service role key instead.
- **session_upis** — `session_id, upi_account_id, sort_order` (join table for per-session UPI display). Same RLS lockdown as `upi_accounts`, for the same reason.
- **waivers** — `id, phone, name, signature, signed_at`
- **products** — `id, name, description, price, mrp (numeric, nullable), images (text[], nullable), sizes (text[], nullable), stock (integer, nullable — null means unlimited), category, active, created_at`. Managed directly in Supabase for now; there's no admin UI for it yet. `mrp` is optional — when set above `price`, the shop shows it struck through next to the discounted price with a computed `% off` badge; leave it null (or equal to `price`) for no discount. `images` holds one or more URLs (e.g. `{https://.../front.jpg,https://.../back.jpg}`); with more than one, the shop shows a swipeable carousel with dot indicators — with zero or one, it's a plain image (or the placeholder icon).
- **shop_holds** — `id, razorpay_order_id, items (jsonb snapshot of the cart), customer (jsonb), amount, expires_at, status (active|consumed)`. Mirrors `holds` for the shop checkout — reserves stock while a Cashfree payment is in flight. `razorpay_order_id` holds the Cashfree `order_id` (legacy column name, see `players` note above).
- **shop_orders** — `id, customer_name, phone, email, address, city, pincode, amount, currency, razorpay_order_id, razorpay_payment_id, items (jsonb), created_at`, plus two independent state machines:
  - `payment_status` (`pending|paid|refunded`) — `pending` means the buyer chose to pay manually via UPI (no Cashfree key configured) or hasn't paid yet; `paid` means the API re-fetched the order from Cashfree and confirmed `order_status: PAID`, or an organizer marked a manual order as paid in `/admin`.
  - `order_status` (`placed|confirmed|packed|shipped|delivered|cancelled`) — the fulfillment pipeline, advanced by an organizer in `/admin`, with a timestamp column per stage (`confirmed_at`, `packed_at`, `shipped_at`, `delivered_at`, `cancelled_at`) plus `cancellation_reason`, `shipping_carrier`, `tracking_number`, `tracking_url`.
- **ladder_events** — `id, session_id (nullable, references sessions), name, event_date, venue, courts (1–12, default 2), status (draft|live|completed), fixtures_locked, created_at`. One DUPR ladder night. `draft` is organizer-only; `live` and `completed` show on `/live` (completed ones for 3 days).
- **ladder_players** — `id, event_id, name, source_player_id (nullable, references players), is_partner, sort_order, created_at`. The roster: imported from the session's confirmed entries (and their partners) or added as walk-ins.
- **ladder_fixtures** — `id, event_id, round, court, a1, a2, b1, b2 (ladder_players), score_a, score_b, status (scheduled|completed), updated_at`. One game; `(event_id, round, court)` is unique, the four players must differ, and a completed game needs both scores and no tie.

The old tournament tables (`tournaments`, `tournament_*`, `referees`) are still in the database from earlier migrations but nothing in the app reads them any more; they can be dropped whenever convenient.

The full schema (tables, indexes, and RLS policies) is spread across `supabase/migrations/*.sql` — run them in order against a Supabase project's SQL editor. `0011_dupr_ladder.sql` adds the three ladder tables, their lock triggers, RLS, and Realtime publication. (Production also has 0008–0010 member-RSVP migrations that were applied directly and have no files here.)

Optional: a Postgres function `atomic_register(p_session_id, p_name, p_phone, p_email, p_skill, p_amount, p_status, p_dupr_id, p_partner_name, p_partner_phone, p_partner_dupr_id, p_needs_partner)` for a fully atomic insert-and-capacity-check. If it doesn't exist, `api/_lib/atomicRegister.js` falls back to an insert-then-verify approach automatically.

Enable Supabase Auth (email/password) and create organizer accounts — `/admin` and admin-only endpoints require a valid Supabase session token.

### 2. Cashfree Payments (optional — omit to run free-registration only)

- Create a [Cashfree](https://merchant.cashfree.com) account and grab the **App ID** and **Secret Key** from Developers → API Keys. Use the **sandbox** keys/environment until ready to go live.
- The frontend only sees `VITE_CASHFREE_MODE` (`sandbox` or `production`) — no key ever reaches the client. The App ID/Secret Key stay server-side and are used to create orders and to re-fetch order status from Cashfree.
- `api/confirm-payment.js` (and the `shop` equivalent) never trust the client's callback — they call `GET /pg/orders/{order_id}` and only confirm the slot/order once Cashfree reports `order_status: PAID`.
- Before going live: whitelist your production domain in the Cashfree dashboard (Developers → Webhooks/Domains) — this requires the site to have Contact Us, Terms & Conditions, and Refunds/Cancellations pages published, and can take up to 24 hours to review.

### 3. Resend (optional — omit to skip confirmation/broadcast emails)

- For host sign-up and reset emails through Resend, and the new club request notice, see `docs/auth-email-setup.md`.
- Create a Resend API key and verify the sending domain used in `api/_lib/sendConfirmationEmail.js` / `api/send-email.js` (`play@dinkovercoffee.com` by default — update if you fork this for another domain).

### 4. Environment variables

Create two files (both gitignored) and fill in real values — set the same keys as Vercel environment variables in prod.

`.env.local` at the repo root (read by `api/_dev-server.js` locally, and by the deployed `api/*.js` functions):

```
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
CASHFREE_APP_ID=
CASHFREE_SECRET_KEY=
CASHFREE_ENV=SANDBOX
RESEND_API_KEY=
HOLD_TTL_MINUTES=5
```

`frontend/.env.local`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_CASHFREE_MODE=sandbox
VITE_SUPPORT_PHONE=
```

`VITE_GOOGLE_CLIENT_ID` is optional: set it to show "Continue with Google" on the host sign-in screen (see `docs/auth-email-setup.md`, section 5).

### 5. Install and run locally

```bash
# from repo root
npm install
cd frontend && npm install && cd ..

# terminal 1 — API on http://localhost:3001
npm run dev:api

# terminal 2 — frontend on http://localhost:5173 (proxies /api to the dev server per vite.config.js)
cd frontend && npm run dev
```

### 6. Deploy on Vercel

1. Push this repo to GitHub.
2. Import into Vercel. `vercel.json` sets the install command (`npm install && cd frontend && npm install`), build command (`cd frontend && npm run build`), and output directory (`frontend/dist`), and rewrites `/api/*` to the serverless functions.
3. Add the env vars from both `.env.local` files above in **Settings → Environment Variables**.
4. Redeploy.

## Tests

```bash
npm test        # vitest run, once
npm run test:watch
```

Tests live in `tests/` and cover the `api/` handlers (`register`, `waitlist`, `sessions`, slot-capacity logic) and the DUPR ladder logic (`ladder`) against mocked Supabase calls.

## Booking flow

**Paid sessions** (Cashfree configured):
1. Player picks a session, fills name/phone/skill (+ DUPR ID / partner info for `dupr*` event types), taps **Pay**.
2. Frontend calls `create-order` — the API re-checks slot availability, creates a Cashfree order server-side (amount in rupees), and writes a row to **holds** with the player's form data snapshotted into `player` and `expiresAt = now + HOLD_TTL_MINUTES`.
3. Cashfree's Web SDK (`cashfree.checkout({ paymentSessionId, redirectTarget: '_modal' })`) opens using the `payment_session_id` returned by `create-order` — no API key ever reaches the browser.
4. On the checkout promise resolving, frontend calls `confirm-payment` with `(holdId, sessionId, orderId)`. The API re-fetches the order from Cashfree, and only if `order_status === 'PAID'` does it mark the hold consumed, read back the `player` snapshot, insert a **players** row, and send a confirmation email if Resend is configured — the client-side result is never trusted on its own.

**Free sessions / no Cashfree key**:
1. Frontend calls `register` (or `waitlist` once slots are full) directly — no hold/payment step. Availability and duplicate-registration checks happen server-side, and `atomicRegister` guards against races before the row is committed.

Both paths re-verify capacity after insert and roll back on over-subscription, so concurrent submissions can't oversell a session.

## Shop (`/shop`)

A single screen for browsing merchandise and checking out — no login or persistent cart. Products are fetched fresh on load; picking a size and quantity per product adds it to an in-memory order list (cleared on refresh, nothing written to the DB until checkout). All shop routes live behind one Vercel function, `api/shop.js`, dispatched by an `action` field in the request body (`products` / `create-order` / `confirm-payment` / `order`) to stay within the Hobby plan's function-count limit.

**Cashfree configured:**
1. Buyer picks items, fills shipping details, taps **Pay & checkout**.
2. Frontend calls `shop` with `action: 'create-order'` — the API re-prices every item server-side, checks stock (accounting for other in-flight holds), creates a Cashfree order, and writes a **shop_holds** row with a 5-minute TTL (`HOLD_TTL_MINUTES`).
3. On the Cashfree checkout promise resolving, frontend calls `shop` with `action: 'confirm-payment'`, which re-fetches the order from Cashfree and only proceeds if `order_status === 'PAID'` — then inserts a **shop_orders** row (`payment_status: paid`, `order_status: confirmed`), decrements product stock, and emails a confirmation if Resend is configured.

**No Cashfree key:**
1. Frontend calls `shop` with `action: 'order'` directly — the order is inserted as `payment_status: pending`, `order_status: placed`, stock is decremented, and the response includes UPI accounts so the buyer can pay manually. The organizer reconciles payment and ships once received.

## DUPR ladder (`/live`)

King / queen of the court with rotating partners: everyone plays with and against everyone else, and standings are per player. Players need no login; `/live` updates in real time (Supabase Realtime on the three `ladder_*` tables). The old `/tournament` URL redirects here.

**Public page.** Shows the live (or recently finished) ladder: the games on court now, a "leading so far" podium (the final podium once it's over), and tabs for the points table, upcoming fixtures, and results. A "Follow a player" picker highlights one person's games and table row and is remembered on that device. Ranking: wins, then point difference, then points scored; exact ties share a rank. *Share standings* / *Share results* draws a 4:5 results card on the phone (`frontend/src/lib/shareImage.js`: podium plus points table, always in the light brand palette) and offers Share image (the phone's share menu), Save image, or Copy link.

**Link preview.** Pasting `/live` into WhatsApp/Instagram/X shows the current ladder: its name, LIVE or FINAL, and the top 3 with wins and point difference. Link-preview bots (matched on user agent in `vercel.json`) are routed to `api/live.js`, which returns `/live`'s HTML with that ladder's title, summary and image URL swapped in; `?img=1` draws the 1200×630 image on demand with `@vercel/og` (`api/_lib/liveCard.js`, fonts bundled in `api/_lib/og/`). The image URL carries a stamp that changes as scores come in, so cached previews don't stick on an old table. People never hit the function: they get `dist/live.html`, a static copy of `index.html` with generic `/live` tags written at build time by a small Vite plugin, and that static card (`frontend/public/og-live.jpg`) is also the fallback when no ladder is on or anything fails.

**Admin flow** (`/admin` → Manage → DUPR Ladder):
1. **New ladder from a session** — pick the session (DUPR sessions first), name it, choose courts (default 2). Confirmed entries and their partners are imported, deduplicated by name.
2. **Roster** — rename (tap a name), remove, add walk-ins, or *Sync entries* to pull late sign-ups.
3. **Draw** — choose rounds (a suggestion is given, with how many rounds a full rotation takes), *Generate*, check the preview stats (games each, repeat partners), *Shuffle* for another draw, then *Save fixtures*. The generator (`frontend/src/lib/ladder.js`) evens out games and sit-outs and avoids repeat partners and opponents.
4. **Lock fixtures**, set the status to **Live**, and score each game as it ends. Each scorer picks their court (remembered on that phone) and works down its queue: *On court now* (with a note if a player is still finishing on the other court), *Up next*, *Done*. Tapping a game opens a score sheet with big +/− buttons and a *Won* shortcut. Two people can score two courts at once; each save only touches its own game. Scores can be corrected or cleared at any time.
5. Set the status to **Final** when done. *Results CSV for DUPR* exports every game with each player's DUPR ID from their session entry (it is not DUPR's official upload template; copy the columns across).

**Locking** is enforced in the database, not just the UI (`ladder_guard_locked` / `ladder_guard_event` triggers): while locked, fixtures and players can't be added, removed or swapped, courts can't change, and the ladder can't be deleted — only scores (and player name spellings) can change. If a player drops out mid-event, unlock, remove them, and regenerate the remaining rounds.

## Roles

- **Organizer** — a Supabase Auth account with `app_metadata.role = 'admin'`, signs in at `/admin`.
- **Player** — no account at all. Browses, books sessions and shop items, and follows `/live` as a public visitor.

The organizer check is a Supabase Auth JWT claim, not a lookup table (`app_metadata` — unlike `user_metadata` — can't be edited by the account holder). Every `admin_all_<table>` policy checks `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`, and `is_organizer()` wraps the same check. Any other signed-in account (such as an old referee login) sees a notice on `/admin` instead of the dashboard.

## Admin (`/admin`)

Organizers sign in with Supabase Auth to manage sessions, view/promote waitlisted players, manage venues and per-session UPI payment accounts, review signed waivers, see basic finances, manage shop orders, and run the DUPR ladder — reached via the **Manage** menu (hamburger icon in the header) rather than a row of icon buttons, so each destination has a visible label instead of relying on hover tooltips. Simple CRUD (sessions, shop orders, ladder rosters/fixtures/scores, promoting a waitlisted player) queries Supabase directly from the browser with the organizer's authenticated session — an `is_organizer()`-gated RLS policy grants that access per table, so these screens don't need their own API routes. Actions with real server-side logic instead go through an organizer-authenticated API route (`Authorization: Bearer <supabase access token>`, verified server-side) — for example the email broadcast in `api/send-email.js`.

**Shop Orders** (`/admin` → Manage → Shop Orders) lists every `shop_orders` row, newest first, with a stats row (total / payment pending / to ship) and filter chips across both `payment_status` and `order_status`. Each order shows a status stepper (Placed → Confirmed → Packed → Shipped → Delivered, or a red Cancelled state) and a payment badge. Expanding an order reveals its line items, shipping address, and IDs, plus contextual actions:
- **Mark as paid** when `payment_status` is `pending`.
- A single primary button that advances `order_status` to the next stage (its label changes with the stage — *Confirm order* / *Mark as packed* / *Ship order* / *Mark as delivered*); advancing past `paid` is required before the pipeline can progress. *Ship order* opens a small form to capture carrier, tracking number, and tracking link before transitioning.
- **Cancel order** (available until shipped) opens a reason prompt and sets `order_status: cancelled`.

**Auto-lock & biometric unlock** (`/admin` → Manage → Security): a Supabase session, once signed in, otherwise keeps refreshing itself indefinitely in the browser — this adds a UI-level lock on top of that so an unattended device isn't enough. `useAppLock` (`frontend/src/lib/useAppLock.js`) locks the screen after 10 minutes of inactivity, or immediately if the app was backgrounded (tab hidden / phone locked / app switched away from) for 2+ minutes — the more common "away" case on mobile than idle-with-tab-open. If it's been backgrounded for 24+ hours it signs out fully instead of just locking. Locking doesn't touch the underlying Supabase session or component state — it renders a full-screen `LockScreen` on top of the still-mounted `Dashboard` until unlocked.

Unlocking supports Face ID / Touch ID / Android biometrics via the browser's WebAuthn API (`frontend/src/lib/webauthnLock.js`), opted into per device from the Security screen, with password sign-in always available as a fallback (and as the only option until biometric unlock is enabled, or on devices/browsers without a platform authenticator). This is a **local device gate, not a Supabase-verified passkey login** — there's no server verifying the WebAuthn signature, so it's a convenience/security layer confirming "the device owner is physically present" rather than a new authentication method. True passkey-based Supabase sign-in would be a separate, larger feature.

## Privacy

The public **Who's playing** view shows first name + skill level only. Phone, full name, DUPR ID, and payment details stay in Supabase (admin-only, via the service role key on the server).
