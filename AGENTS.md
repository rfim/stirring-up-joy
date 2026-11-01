# Stirring Up Joy: agent guide

Pre-order site, Joy Card (stamp card) and kitchen admin for **Stirring Up Joy**, home-cooked Indonesian food in London. Customers are the Indonesian diaspora and Londoners who like the food.

- Live: https://rfim.github.io/stirring-up-joy/ (GitHub Pages; every push to `main` deploys).
- Android test APK: rebuilt on every push; the link is in the README.
- Data, sign-in and photos: Supabase project **stir_joy** (`mjxdymgsxeyrmgmkcwiu`).

This file is a map. The README explains setup for a human; the skills in `.claude/skills/` hold the detailed how-tos. Read the one that matches your task before changing code.

| Task | Skill |
|---|---|
| Any screen, animation, overlay or layout change | `suj-ui` |
| Anything users read: labels, toasts, empty states | `suj-copy` |
| Tables, policies, functions, sign-in, PINs | `suj-supabase` |
| A page or dialog where people type and save | `suj-forms` |
| The Instagram reel (`reel.js`) | `suj-reel` |
| Share cards, deep links, the link preview | `suj-share` |
| Writing or running tests | `suj-testing` |

## What is where

| File | What it is |
|---|---|
| `index.html` | Page shell and **all** CSS (design tokens on `:root`, dark mode, phone and desktop blocks) |
| `app.js` | The whole app: one IIFE, plain JavaScript, no build step, no framework |
| `reel.js` | Instagram reel: draws frames from time and writes the music in code; exports the drawing kit |
| `share.js` | Share cards (batch, Joy Card, order, review) and the link preview image, drawn with the reel's kit |
| `og.jpg` | The site's link preview (1200×630), made by `scripts/render-share.mjs --og` |
| `config.js` | Supabase URL and anon key (public by design: row level security protects the data) |
| `vendor/supabase.js` | supabase-js 2.45.4, pinned |
| `vendor/maheera-panel.js` | Kenduri's shared `<maheera-panel>` v3.0.0, pinned, copied unchanged from rfim/maheera (its SRI is in the README and `maheera-panel.test.js` checks the file against it); the Maheera tab mounts it and falls back to the older view while the shared `maheera-panel` function isn't deployed |
| `vendor/maheera-fonts/` | The panel's host font kit (Inter, Fraunces, OFL), from rfim/maheera `build-panel.mjs --host-kit`; `app.js` links its `fonts.css` in the head when the Maheera tab first mounts the panel (`@font-face` does not work inside a shadow root; customers never load it), from the versioned `suj-maheera-fonts` meta in `index.html`. Copy it again with each new panel version |
| `supabase/schema.sql` | The full database: tables, row level security, functions, triggers. Mirrors what is live |
| `supabase/seed.sql` | First menu |
| `supabase/functions/maheera/` | Edge Function for the kitchen's Maheera tab: checks `is_admin()`, signs in to Neon Auth as Stir, reads a fixed list from Maheera's Data API. The app never holds a Maheera credential |
| `kenduri` schema (end of `schema.sql`) | Maheera's outbox and fail-safe triggers on `orders`, `menu_config` and `ratings`; source of truth is rfim/maheera `adapters/`. Never let a change here block an order |
| `scripts/build-www.mjs` | Copies the site into `www/` with `?v=<hash>` cache-busting (Pages and Capacitor serve `www/`) |
| `android/`, `ios/`, `capacitor.config.json` | Capacitor 7 shells, app id `com.stirringupjoy.app` |
| `tests/e2e/` | Browser tests against a fake Supabase (`mock.js`, data in `seed.js`) |

## How the app works

- State lives in one object `S`. `render()` rebuilds `#main` and repaints the overlays (PIN pad, drawer, pay sheet, invoice, save bar). Event handling is delegated: buttons carry `data-act` (clicks), inputs carry `data-d`, `data-m`, `data-w`, `data-f`... (typing).
- Two views: `customer` (tabs Home, Order, Joy Card, Cook next?) and `kitchen` (Recap, Orders, Cook, Customers, Menu, plus Maheera & insights behind the glowing Maheera mark at the top right). Switching views plays a short splash (`viewSplash`). The kitchen opens only through the hidden shortcut and the kitchen PIN (see `suj-supabase`).
- The database is the authority. The browser shows things; Supabase decides what is allowed.

## Rules that must hold

- **Never trust the browser.** Prices, totals, deals, who can see or change a row: enforced in Postgres (triggers, row level security, column grants, `security definer` functions that check `is_admin()`). A UI check without a database check is a bug.
- **Database changes** go live as a Supabase migration **and** are appended to `supabase/schema.sql` in the same commit, written so they can run twice (`create or replace`, `if not exists`, `drop policy if exists`).
- **No secrets in the repo; it is public.** The kitchen PIN exists only as a bcrypt hash in Supabase. Tests use the fake PIN `135790`. Never write a real PIN, password or service key into code, commits, tests or the README.
- **Smooth, calm motion.** Transform and opacity only; ease-out without overshoot; entrances play when a page or dialog opens, never on a redraw; everything honours `prefers-reduced-motion`. Typing and key presses repaint in place, never call `render()`. Details in `suj-ui`.
- **Nobody loses work.** Every editable page is registered in `FORMS`: save bar, a dot on its tab, "Save your changes?" before leaving, and a draft kept on the device. Details in `suj-forms`.
- **Same app on every screen.** Customers get the phone layout everywhere: bottom bar with the raised Order button, cart pill with Checkout. Desktop only widens it (side order panel, floating dock). The kitchen keeps top tabs on desktop.
- **Buttons that save are disabled while saving** (`S.busy`, `run()`), so a double tap never sends twice.
- **Copy is British English with a dry London voice.** Labels and buttons stay plain; the humour lives in empty states, hints and toasts. Indonesian touches stay. Stored answer values (`FAN`, `AREAS`, `PROVINCES`) are data: never reword them. Details in `suj-copy`.
- **Allergies are never a joke and never optional to read.** Customers tell us once ("Any allergies?", the UK's 14 allergens, saved on the device). Until dishes have their own lists, the kitchen's list (`cfg().allergens`, edited in Menu & batch) applies to **every** dish, so every dish is flagged when it clashes. Checkout needs a tick when it clashes, and the order note starts with `ALLERGIES: …` so the kitchen sees it first (highlighted on the order card). Plain, clear wording only.
- **Privacy:** hometown, area, votes and phone numbers are seen only by the kitchen. Don't show them to other customers. Share cards and messages carry no order code, price, phone or surname.
- **No new npm packages or CDN scripts without asking.** Vendor files are pinned and copied in.
- A new top-level file the page loads must be added to `files` (and `versioned` if it is a script) in `scripts/build-www.mjs`, or it won't deploy.

## Before you finish

```bash
node --check app.js && node --check reel.js
npm run build          # www/ must build
npm test               # tests/e2e: every test PASS, and read what each one printed
```

- A visible change: look at it on a phone width (390) **and** a desktop width (1440+) in light and dark, then send the person a screenshot.
- Add or update a test in `tests/e2e/` for the behaviour you changed.
- Update the README when setup, the kitchen or a rule changes.
- Commit with a message that says what changed for the people using it. Pushing `main` deploys the site and rebuilds the APK; check the two workflow runs succeed.
