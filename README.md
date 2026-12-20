# Stirring Up Joy

Pre-order site for **Stirring Up Joy**, home-cooked Indonesian food in London ([@StirringUp_Joy](https://www.instagram.com/stirringup_joy/)).
It is for Indonesians living in London and for anyone in London who loves, or wants to try, Indonesian food.

- **Pre-order:** the current batch's menu, a pick-up point (Imperial, UCL, N12) and a ready-made WhatsApp message.
- **Joy Card:** a stamp card. Each collected order adds one stamp, and 6 stamps earn a reward. Customers only ever see it as a **🎁 Surprise** (never "free"); the kitchen sets what it actually is in Menu & batch.
- **Ratings:** customers rate each dish after pick-up, and can change their rating later. Average ratings show on the menu.
- **What should we cook next?:** customers vote for up to 5 dishes and say where they're from (or that they're new fans), so the kitchen knows what to cook next.
- **Allergies:** "Any allergies? Tell us once" on Home, the menu and checkout. Customers pick from the UK's 14 allergens; for now the kitchen's allergen list (Menu & batch → Allergens) applies to every dish, so clashing dishes are flagged, checkout asks them to confirm, and the order note starts with `ALLERGIES:` for the kitchen. **Check the kitchen list is right before the next batch.**
- **Sharing:** customers can share the batch, their Joy Card, their order ("Dinner's sorted") and their 4–5 star reviews as picture cards with a link that opens the menu. Pasted links show a proper preview.
- **Admin:** orders (confirm, collected, cancel), cook list per dish and pick-up point, insights, Joy Card members, and the menu and batch editor with dish photos.

Static site on GitHub Pages; data, sign-in and photos in [Supabase](https://supabase.com) (free tier is enough).
Customers sign in with a one-time email link, with no password.

## Setup (about 15 minutes)

### 1. Create the Supabase project
1. Sign up at supabase.com and create a project (region: London, `eu-west-2`).
2. Open **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. In a new query, paste [`supabase/seed.sql`](supabase/seed.sql) and click **Run**. This loads the menu from the Instagram PO posters.

### 2. Allow sign-in links back to the site
**Authentication → URL Configuration**:
- Site URL: `https://joy.ibuk.org.uk/`
- Redirect URLs: add `https://joy.ibuk.org.uk/**`

The free Supabase email sender is limited to a few emails per hour. Before launch, add your own SMTP under **Authentication → Emails → SMTP Settings**. Resend, Brevo and Postmark all have free tiers.

### 3. Connect the site
Copy **Project Settings → API → Project URL** and the **anon public** key into [`config.js`](config.js) and commit.
Both values are safe to publish: the database's row level security decides what anyone can read or write.

### 4. GitHub Pages
Pages publishes from GitHub Actions (**Settings → Pages → Source: GitHub Actions**).
`.github/workflows/pages.yml` deploys every push to `main` to `https://joy.ibuk.org.uk/`.
The custom domain is set under **Settings → Pages → Custom domain** (with Enforce HTTPS); its DNS lives at GoDaddy with the rest of `ibuk.org.uk`, as a CNAME record `joy` → `rfim.github.io`. The old `rfim.github.io/stirring-up-joy/` links redirect to it.
You can also run it by hand from the **Actions** tab.

### 5. Open the kitchen (admin)
Use the hidden shortcut (see the owner's notes) to open the PIN pad. Signed out, the right PIN opens the shared **Kitchen** account (`kitchen@stirringupjoy.app`, an admin): the `kitchen-login` Edge Function checks the PIN in the database and only then signs that account in. The account's password is long and random and nobody knows it, so the PIN can't be tried against the normal sign-in. Signed in, the PIN makes your own account an admin.

The PIN is stored only as a bcrypt hash. To change it, update the `admin_pin` hash (see the end of `schema.sql`); nothing else needs changing. Wrong PINs are counted for everyone together: after 10 in 15 minutes the PIN pad locks for everyone (and after 5 for one signed-in account). A device that is already in the kitchen keeps working.

The kitchen logs out after **30 minutes without a tap**. A **timer | Log out** button next to the **Cashier | Chef** switch (Cashier is the shop as customers see it, for taking orders; Chef is the kitchen) counts down, turns red in the last 2 minutes, and a message appears 1 minute before. Tap it to log out straight away. Logging out (by tap or timer) signs the account out at once, whether it is the shared Kitchen account or an admin's own account; getting back in needs the hidden shortcut and the PIN again. The unlock belongs to the account that entered the PIN and also expires across reloads and while the phone sleeps; signing out from the Joy Card panel clears it too.

**Pick up or post.** Checkout offers *Pick up* or *Post · postage extra*. Post needs an address (plus an optional courier phone, safe place and **postage notes**, e.g. "Royal Mail Tracked only"); the address is kept on the customer for next time, the postage note stays with that order. **Box size:** customers pick Normal, Medium or Large (prices from **Menu & batch → Postage**) and that postage is charged straight away, or *Not sure*, which leaves postage to the kitchen: a posted order starts with postage *to confirm* (£0), the customer sees "Total before postage" and "Hold on before paying", and the kitchen picks a *Box* (normal, medium, large from **Menu & batch → Postage**) or a custom amount on the order; the database updates the total and the customer can pay. Until then the order card says *Set the postage before you send payment details*. Posted orders show *Post to …* with the postage note and **Copy address**; their buttons read *Packed, ready to post* and *Posted · give stamp*.

**Discounts.** Customers never see a deal advertised (no banners, meters or "add 2 more" hints). Two ways to discount: a **batch deal** in **Menu & batch → Batch deal** (e.g. £1 off every 3 portions, repeating; off when empty), which the database charges on every order placed or edited from then on and which shows as a "Batch deal" line in the total, on the invoice and in the payment message ({discount}); or, for one customer, **Chef → Orders → Edit order → price adjustment** (negative = discount) with a reason, which shows on their invoice.

**Fresh or frozen, per dish in the bag.** Each dish has a usual preparation (Fresh, Fried, Ready to eat…), a *Can be ordered ❄ frozen* tick, an optional **frozen price** (empty = same price) and a special note. Once a dish is in the bag its card shows *Fresh | ❄ Frozen*; checkout has the same switch. The database charges the frozen price when one is set.

**Cook list** (the kitchen's home page). **Next up** comes first, the same as on Recap, but *bags to pack* jumps straight to the first one (allergy bags first). Filter *All / Pick up / Post*. Counting tiles on top: bags, portions, fresh, ❄ frozen, ⚑ special requests, allergies. Each dish card goes in levels: total, then fresh vs frozen, then where it goes, then the portions in orders with a special request with the requests quoted. Chips (All / Fresh / ❄ Frozen / ⚑ Special requests / Any note) recount every dish; tap a dish to drill into its orders (code, name, quantity, fresh or frozen, where it goes, and every note). *Read first* lists every order with allergies (red), a customer request or a kitchen note. *What to cook* has one card per dish and preparation with the total and where it goes. *Bags* are grouped by pick-up point or Post, each with its notes and, for Post, the address with Copy. The tiles always count every bag shown (the chips only narrow the dish cards), so portions = fresh + frozen = every bag's lines; cancelled orders never count. Bags sit in a steady order (by name, collected ones last and dimmed), show allergies and requests above the dishes, the portions in the bag, and *Not paid yet* when unpaid. **Packing:** tick each bag as it's packed (an allergy bag asks "Allergy label on the bag?" first); each group shows *N of M packed*, and *Mark N packed bags ready* only takes packed, paid bags. Ticks are saved in the database (`orders.packed_at`, `set_packed()`), so every kitchen phone sees them; the database unticks a bag when its dishes, pick-up point, address or note change, or it's cancelled. Until that migration is applied, ticks stay on the device. *Print bag labels* prints the list without buttons or tabs.

**Order history (imported 31 Oct 2026).** The kitchen's earlier batches (8 Sep, 5 Oct and 18 Oct 2026, 126 orders, 108 customers) came from its old order app's CSV export. They sit in batches named `hist-YYYY-MM-DD` ("Batch · 8 Sep 2026") with the totals exactly as charged, so Insights and Joy Card stamps include them; they were not sent to Maheera. Imported customers have no email (they can't sign in until one is added). The one-off `import-history` Edge Function is switched off (it answers 410).

**Messaging customers.** Every order and customer has a **Message** button, even without a WhatsApp number. It opens a preview you can edit, with templates (Payment details, Confirmed, Ready, Posted, Thanks, Custom; the right one is picked for the order's status). Send it on **WhatsApp** (straight to their number, or pick the chat when there's none), **Instagram DM** or **Threads** (the message is copied first: those apps can't take text from a link, so paste it), or **Copy**. **Attach a picture**: 🧾 *Invoice* (from an order) and/or 📎 *Joy Card*. With pictures attached, *WhatsApp with picture(s)* opens the phone's share sheet (pick WhatsApp, then the chat; ✕ Remove takes a picture off) so the pictures and message arrive together; on a computer it saves the pictures and opens WhatsApp with the message to attach them (WhatsApp links can't carry pictures). Edit the templates in **Menu & batch → Message templates**; fill-ins: {name} {code} {items} {total} {discount} {postage} {pickup} {address} {where} {pay} {date} {special_request}; {pay} gives Name, Sort code and Account on their own lines (the name is **Menu & batch → Payment → Account name**). The order code is hidden by default: {code} fills in nothing and the invoice has no code at the top; **Payment → Show the order code** brings it back, at the top of the invoice and as a Reference line (the old app's {order_items} and {pickup_location} work too). An empty template uses the default.

**Menu & batch.** Each part (This batch, Menu, Pick-up points, Deal & Joy Card, Postage, Payment, Allergens, Cook next? choices, Message templates) folds to one line that sums it up; tap to open. Dishes are a compact list: photo, price, badges and an **On sale** switch. Tap a dish to edit it with labelled fields, then **Up/Down** to reorder, **Duplicate** or **Remove** (asks first). Search and category chips help with a long menu, and the category field suggests the ones you already use. Pick-up points are rows (place, day and time, ✕). At the top, **Check before publishing** lists problems with a **Fix** button each: a dish with no name or price, nothing on sale, closing time passed, no pick-up point with postage off, duplicate names, no payment details, a deal that never applies, dishes without photos. Saving with a serious problem asks first.

**Customers in Excel.** In **Customers**, *Export to Excel* downloads everyone (id, name, WhatsApp, other phone, Instagram/Threads, email, address, hometown, area, joined, orders, spent, stamps). Edit or add rows in Excel, save as CSV and *Import from Excel*: it says how many are updated and how many are new before it starts. Customers are matched by id, WhatsApp number (any UK format) or Instagram, so nobody is doubled and nobody is removed; rows without a name or a WhatsApp/Instagram are skipped.

**Orders backup and restore.** In **Orders**, *Backup* downloads every order from every batch, exactly as stored, as one `.json` file. Keep it somewhere safe. *Restore* reads a backup and puts back only the orders that are missing here, unchanged (prices, status, payments, dates); orders already here are never touched, so restoring twice is harmless. *Export to Excel* is still there for the current batch as a spreadsheet.

**Menu in Excel.** In Menu & batch, **Export to Excel** downloads the menu as a CSV (one dish per row: id, name, price, frozen_price, can_freeze, usual_prep, unit, category, description, special_note, on_sale, photo). Edit it in Excel or Google Sheets, save as CSV, and **Import from Excel**: it says how many dishes are updated, new, removed or skipped before applying, and nothing goes live until you save. Keep the id column to update a dish; leave it empty for a new one. Prices like `£8,50` are fine.

**Editing an order.** Every open order has **Edit**: change dishes and quantities, add a dish, switch Fresh/Frozen, Pick up or Post (address), allergies, the customer's special request, the kitchen note, and a **price adjustment** with a reason (negative = discount, e.g. "Diskon -10"). The database re-prices it from the current menu (a dish no longer on the menu keeps its old price), re-applies the deal and postage, and keeps a custom box fee. The adjustment shows on the order card and the invoice ({adjust} in templates).

**Orders, safely.** *Find an order* searches the batch by name, code (or part of it), Instagram or phone (07… and +44… both work); the search stays while you work. A red bar lists posted orders whose postage isn't set yet (tap a code to jump to it; the card says *Postage to set* and Record payment warns that the total has no postage in it). A yellow bar counts unpaid orders and what's still to come in; unpaid cards carry *Unpaid* (or *Says paid*) and orders with allergies carry a red *Allergies* tag. **Cancel order** asks first. Ready, Collected/Posted, Cancel, Record payment and the *Back to …* steps show a toast with **Undo** for 8 seconds. A card that changes status stays where it is until you change the filter, so the list doesn't jump. A status change only goes through if nobody moved that order meanwhile (another phone, a double tap); otherwise the card refreshes and says so. Record payment shows when the amount is short or over (and the card keeps saying so). Stepping back from Confirmed to New clears the payment. In **Edit**, a price adjustment needs a reason (the database insists too), saving with nothing changed just closes, and the toast says what changed and the new total. Switching an order to Post (or editing one whose postage is still to confirm) shows *Postage: to confirm* and a total before postage, which is what gets saved.

**Orders to Excel.** Orders → **Export to Excel** downloads the selected batch as a CSV in the old app's columns (Date, Customer, WhatsApp, Phone, Social, Order type, Pickup location, Address, Items, …, Special request, Note) plus code, money and paid.

**Kitchen notes.** Every order can carry a kitchen-only note (courier, "atas nama …", when they'll collect).

**Customers.** The kitchen tab *Customers* (was Joy Card members) lists everyone, searchable by name, number, email or postcode. **Add customer** and **Edit details** save name, WhatsApp, other phone, Instagram and address through the `kitchen-order` function.

**Ordering for a customer.** With the kitchen open, the order screen starts on **For a customer**: start typing a name, number or Instagram handle and existing customers show up to pick; a customer needs a WhatsApp number **or** an Instagram handle (their number and address fill in); someone new gets a Joy Card started after the order, so the stamp is theirs. The allergy question must be ticked, and their reward can be used. The `kitchen-order` Edge Function checks the caller is an admin and records who took the order (`placed_by`); prices and open/closed are still decided by the database. Customers added without an email can't sign in until the kitchen adds their real email.

**Fewer mix-ups.** UK numbers match in any format (07…, 7…, +44 7…, +44 (0)7…, 0044 7…, and the customer's other phone) and are tidied to `+44 7700 900111` when the field is left; postcodes are checked and tidied to `SW1A 1AA`. Before a second Joy Card starts, the kitchen is warned about lookalikes: in **Add customer** the same number, Instagram or email offers **Edit them instead** (it never quietly overwrites the existing customer), and a very similar name asks "Is this …?". At checkout a **Goes to** line above the button shows whose card the order lands on, a number that belongs to someone with a different name is called out, and the button names them. A half-typed order or customer is kept on the device (`suj.kform.<uid>`, `suj.cedraft.<uid>`) and the kitchen is asked before leaving it. A placed order ends on its code with **Message**, **Invoice** and **Next order**.

**Emergency PIN.** When a member forgets their PIN, open them in **Members** and tap **Emergency PIN**. The database makes a one-time 6-digit PIN (shown once, with **Send on WhatsApp** and **Copy**), the old PIN stops working, the member is signed out on every device, and after signing in with the one-time PIN they must choose their own. It never works on kitchen accounts, and every reset is logged in `pin_resets`. Members can still use **Forgot PIN?** on the sign-in form to get an email link themselves.

You can also make someone admin directly in the SQL Editor:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com';
```

The kitchen opens on **Recap**: **Next up** first (customers who say they’ve paid, not paid yet, bags to pack and how many have allergies, packed bags to mark ready, bags ready to hand over; each opens where it gets done, and "All caught up" when nothing is left), then revenue (paid and waiting), order status, orders per day, top dishes and pick-up points, with a button to copy the recap for WhatsApp. It is built for a phone.

### Unsaved changes, everywhere
Every page you can edit keeps unsaved work and reminds you about it: **Menu & batch** in the kitchen, and **What should we cook?** picks and dish ratings for customers (the cart is also kept after a reload). Changes in **Menu & batch** are not live until they are saved. Each changed field gets a **Changed** mark, the Menu tab gets a dot, and a bar above the tabs shows how many changes are unsaved, with **Save & publish** and **Discard** always in reach (Ctrl/Cmd+S also saves). Leaving the editor with unsaved changes (another tab, the customer view or Log out) asks **Save & publish / Discard / Keep editing**. Unsaved changes are kept on the phone, so a reload, a closed tab or the 30-minute logout doesn't lose them; they come back the next time the editor opens, as long as nobody published a newer menu in between.

### Instagram reel
**Make an Instagram reel** (on Recap and on Menu & batch) turns the published batch into a 36-second, 9:16 video with music, ready to post. It shows the dishes, the close date and deal, the pick-up points and the Joy Card, and its last frame matches the first so it loops. `reel.js` draws every frame from the time alone and writes the music in code (120 BPM, every cut on a beat), so nothing is licensed or downloaded. In the browser it records in real time (keep the screen on for 36 s); **Share** opens the phone's share sheet. Instagram needs MP4 with H.264 and AAC: iPhone Safari and Chrome on a phone record that, while some desktop browsers only save WebM. Photos under about 1000 px that look blurry are left out when at least three sharp ones are available, and the dialog says how many.

### 6. Before the first batch
In **Admin → Menu & batch**, set the WhatsApp number, the close date, the pick-up times and the **Payment** details (bank account and an optional Monzo/PayPal link), and add dish photos. New orders show the payment details with the order code as reference; customers tap **I've paid** and the kitchen sees "Customer says paid" before confirming.

### Maheera
**Maheera** is the kitchen tab for Maheera, the shared back office of Kenduri (the collective of Indonesian food businesses Stir belongs to). It is read-only and shows Stir's rows only.

The tab shows Kenduri's shared panel, `<maheera-panel>` (`vendor/maheera-panel.js`, v3.0.0, copied unchanged from rfim/maheera `site/embed/v3/`, SRI `sha384-xpFD8WfjKvNaipIWcm4+WHCJzdwS8knPKkyF6NJV3DG/nrdX+0pqGEEKVYljBixy`; each released version is frozen, so update it only by copying a new release). Its text is set in Maheera's own type, Inter, from `vendor/maheera-fonts/` (self-hosted, SIL OFL; made with `node test/embed/build-panel.mjs --host-kit <dir>` in rfim/maheera). `app.js` adds a link to that folder's `fonts.css` in the page head the first time the Maheera tab mounts the panel (`@font-face` does not work inside the panel's shadow root), so customers never download it; the path comes from the `suj-maheera-fonts` meta tag in `index.html`, which the build versions with `?v=`. Without it the panel falls back to the system font. v3 adds motion (sections rise in once, numbers roll on refresh, charts draw on), with no overshoot and all of it still under reduced motion. The test checks the vendored file against this SRI: when you copy a new release, update the hash here too. Its Busy hours chart is for cafés: Stir's function sends `today.heatmap: []`, so it does not show here. It is headed **Joy Kitchen** in sambal red: that name, colour and wording are Stir's settings in Maheera (Panel settings in the Maheera app), not code here. Sections: This week (batch progress, insights, what needs attention), Batch & prep, Stock & reorder, Purchasing and Menu. The panel's data comes from the shared Edge Function `maheera-panel`, deployed unchanged into Stir's Supabase from rfim/maheera `relay/maheera-panel/` with `maheera_access_rpc` set to `is_admin` in Vault (rfim/maheera `docs/embed.md` has the steps). It checks `is_admin()` with the kitchen's own token, like the older function.

Until `maheera-panel` is deployed (the call returns 404), the tab falls back to the older view below, read through `maheera`:

- **This batch**: the shopping list for the open batch (ingredient, needed, on hand, to buy).
- **Stock**: levels, with anything below its par level at the top.
- **Payments to match**: payments Maheera hasn't paired with an order yet.
- **Dish costs**: cost to make one portion, price and margin per dish. Dishes not fully costed come first, then the thinnest margins.

Until Stir's data reaches Maheera every section says so. If Maheera can't be reached the tab says that too, and the rest of the kitchen carries on as normal. Logging out (or the 30-minute lock) clears it.

The app never holds a Maheera login. It calls Stir's own Edge Function `maheera` (`supabase/functions/maheera/index.ts`), which checks that the caller is a signed-in kitchen admin (`is_admin()`), signs in to Neon Auth as Stir's Maheera user (staff of Stir only, so Maheera's row level security returns Stir rows only), and reads a fixed list from the Neon Data API: the open batch from `batches`, its `batch_requirements`, `stock_on_hand`, `dish_performance`, unreconciled `payments` and `rpc/daily_brief`. The app can only ask for that bundle; it can't send a query. Neon Auth sign-in sets a session cookie, `get-session` returns the JWT in its `set-auth-jwt` header, and the function keeps it until just before it expires (about 15 minutes).

Deploy it to Stir's Supabase project with the Supabase CLI:

```bash
supabase secrets set --project-ref mjxdymgsxeyrmgmkcwiu \
  MAHEERA_AUTH_URL=https://<endpoint>.neonauth.<region>.aws.neon.tech/maheera/auth \
  MAHEERA_DATA_API_URL=https://<endpoint>.apirest.<region>.aws.neon.tech/maheera/rest/v1 \
  MAHEERA_STIR_EMAIL=<Stir's Maheera user> \
  MAHEERA_STIR_PASSWORD=<its password>
supabase functions deploy maheera --project-ref mjxdymgsxeyrmgmkcwiu
```

`MAHEERA_AUTH_ORIGIN` is optional: the `Origin` sent to Neon Auth, which must be one of its trusted domains (default `https://rfim.github.io`). Never put the Maheera password in the repo or the app.

## How the rules are enforced

The browser cannot be trusted, so the database enforces the rules (see `supabase/schema.sql`):

| Rule | Where |
|---|---|
| Prices, the deal and the total are recalculated from the published menu, so a customer can't send their own prices | `price_order()` trigger |
| No orders when the batch is closed, past its close date, or for sold-out dishes | `price_order()` trigger |
| Customers see and change only their own profile and orders; they can only cancel a `new` order | row level security + column grants |
| Customers rate only their own collected orders | `ratings` insert policy |
| Customers change only their own rating (stars, dishes, comment) | `ratings` update policy "change own rating" and its column grant |
| Only admins change order status, edit the menu, upload photos or mark rewards used | `is_admin()` policies, `redeem_reward()` |
| Ratings are public only as an average per dish | `dish_rating_summary()` |

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell and styles |
| `app.js` | The app (plain JavaScript, no build step) |
| `reel.js` | The Instagram reel: frame drawing and music, used by the kitchen's reel maker |
| `config.js` | Supabase URL and anon key |
| `vendor/supabase.js` | supabase-js 2.45.4 browser build (MIT, see `vendor/supabase-js.LICENSE`) |
| `vendor/maheera-panel.js` | Kenduri's shared Maheera panel v3.0.0, copied unchanged from rfim/maheera |
| `vendor/maheera-fonts/` | Maheera's self-hosted fonts (Inter, Fraunces; SIL OFL) for the panel, linked by `app.js` when the Maheera tab opens |
| `supabase/schema.sql`, `supabase/seed.sql` | Database, security rules and first menu |
| `supabase/functions/maheera/` | Edge Function behind the kitchen's Maheera tab (read-only, Stir's rows only) |
| `tests/e2e/` | Browser tests against a fake Supabase: `npm test` |
| `scripts/render-reel.mjs` | Renders the Instagram reel offline, frame by frame |
| `share.js`, `scripts/render-share.mjs`, `og.jpg` | Share cards for WhatsApp and Instagram, and the site's link preview |
| `AGENTS.md`, `.claude/skills/` | How this project is built, for AI coding agents (and curious humans) |

To run locally: `python3 -m http.server` in this folder, then open `http://localhost:8000`.
Add `http://localhost:8000/**` to the Supabase redirect URLs so sign-in links work locally.

## Android and iOS apps (Capacitor)

The same site runs inside native apps built with [Capacitor](https://capacitorjs.com) 7. App id: `com.stirringupjoy.app`.

- `npm run build` copies the site into `www/` (GitHub Pages also deploys `www/`).
- `npm run android` / `npm run ios` builds, syncs and opens the project in Android Studio / Xcode.
- Every push to `main` builds the Android app together with the website and publishes it on the site itself: https://joy.ibuk.org.uk/app/stirring-up-joy.apk. Because it is served by GitHub Pages rather than a GitHub Release, the link keeps working even if the repository is made private (Pages on a private repo needs a paid GitHub plan, which this account has). `android.yml` now only runs by hand. It is a test build signed with a fixed test key kept in the repository secret `ANDROID_DEBUG_KEYSTORE` (base64 of a debug keystore), and its version number is the commit time, so each new APK installs over the last one. Without that secret every build gets a new key and Android says "App not installed" until the old app is removed; for the Play Store, build a signed release in Android Studio.
- iOS uses Swift Package Manager (no CocoaPods). Open `ios/App/App.xcodeproj` in Xcode, pick your team under Signing, and run.

**Google sign-in:** turn on Google in the stir_joy Supabase project (Authentication → Sign In / Providers → Google) with a Google OAuth client, then set `googleSignIn: true` in `config.js`.

**Sign-in inside the app:** email links come back through `com.stirringupjoy.app://login`. Add that URL under Supabase **Authentication → URL Configuration → Redirect URLs**, next to the website URL.
