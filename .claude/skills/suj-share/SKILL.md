---
name: suj-share
description: How Stirring Up Joy is shared for word of mouth: share cards (batch, Joy Card, order, review), the share sheet, deep links and the site's link preview. Use when adding a share point, changing a card, the og image or the share messages.
---

# Stirring Up Joy: sharing and word of mouth

The cheapest marketing a home kitchen has is customers telling friends. Sharing has to be one tap, look good in WhatsApp, and land the friend on the menu.

## How it works

- **The picture is the preview.** The site is static and draws itself with JavaScript, and WhatsApp's link preview doesn't run scripts, so a page can't have its own preview. Each share sends a 1080×1350 card (4:5, good in WhatsApp, Instagram feed and stories) made on the device by `share.js`, plus a message and a link.
- **Share sheet** (`openShare(kind, id)` in `app.js`): preview of the card, **Share…** (phones: the system sheet sends picture and message together), **WhatsApp** (`wa.me/?text=`, message and link), **Save picture**, **Copy message**. On computers there's no file sharing, so WhatsApp is the main button.
- **Deep links**: every shared link is `https://rfim.github.io/stirring-up-joy/?go=order&via=<card>`. `?go=` opens that tab (order, card, vote, home) and skips the welcome; `&via=` names the card that brought them (ready for counting referrals later).
- **The site's own preview**: `og.jpg` (1200×630, under 300 KB or WhatsApp skips it) with `og:` and `twitter:` tags in `index.html`. Regenerate with `node scripts/render-share.mjs --og` after changing the look; it also renders every card to `share-out/` for review.

## The cards

| Card | Where people find it | Why then |
|---|---|---|
| `menu` "Pre-order's open." | Home ("Share" next to Going fast), kitchen Recap | Excited about the batch; the kitchen's weekly post |
| `joy` Joy Card | The Joy Card panel | Status, and an invitation to join |
| `order` "Dinner's sorted." | Right after ordering ("Tell a friend"), on active orders | The happiest moment is just after buying |
| `review` stars and quote | On a collected order rated 4 or 5 stars; the thank-you toast nudges | Reviews from friends sell better than ours |

All cards use the reel's kit (`SUJReel.kit`): London sky and skyline, round plates, Lilita One headlines, the brand at the top, and the clean address and @StirringUp_Joy at the bottom.

## Rules

- **Nothing private on a card or in a message**: no order code, price, total, phone number, email or surname. First names only. `sharing.test.js` fails if a code, price or phone number slips in.
- A customer can only share their own order and their own review. The kitchen shares the batch, never a customer's review (no consent for that).
- Offer sharing at a high point (after ordering, after 4–5 stars, on the Joy Card), never as a pop-up that blocks something.
- Messages follow `suj-copy`: one dry line, the essentials (what, by when, where), then the link. Card text stays inside the frame: long names shrink (`maxW`) or wrap.
- Photos come from `SUJReel.prepare()`, so blurry ones are skipped on the batch card exactly as in the reel.

## Test

`node tests/e2e/run.mjs sharing`: opens every card, checks the size, the deep link and that the message has no private data, rates an order 5 stars and shares the review, follows a `?go=order` link, and checks the desktop layout. Screenshots land in `tests/e2e/out/share-*.png`; look at them.
