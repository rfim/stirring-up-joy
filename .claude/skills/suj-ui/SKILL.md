---
name: suj-ui
description: How Stirring Up Joy screens are built and animated. Use for any change to a screen, overlay, layout, animation, tab bar, cart bar or anything in index.html CSS or the render code in app.js.
---

# Stirring Up Joy: screens and motion

The app is one `app.js` IIFE with a state object `S` and a `render()` that rebuilds `#main` as an HTML string, then repaints the overlays. CSS lives in `index.html`. No framework. The rules below exist because each one fixed something people noticed ("clunky", "jumps", "can't find checkout").

## The render cycle

`render()` runs in this order: `renderAccount`, `renderTabs`, `#main.innerHTML = customer() | kitchen()`, `renderCartbar`, `paintDirty` (save bar), then the overlays (`renderWelcome`, `renderPin`, `renderPw`, `renderDrawer`, `renderPaySheet`, `renderInvoice`), then `afterRender` and focus restore.

- Call `render()` for **state changes** (a tab, a saved order, data that arrived). Never per keystroke or key press: typing goes through the `input` listener, updates `S`, and repaints only what changed. Examples to copy: `paintPin()` (PIN dots), `paintDirty()` (change marks and save bar).
- A dialog that people interact with repeatedly (PIN pad, reel maker, leave prompt) is **built once** when it opens and updated in place. `renderPin` builds when `el.dataset.built !== '1'`, then only `paintPin()` runs.
- Use `showOverlay(el, show)` to open or close an overlay. It adds `just-open` only on the hidden → shown change, and every overlay entrance animation is scoped to `.just-open`, so later redraws never replay it.
- Page entrances: set `S.enter = true` before a page change. `afterRender` adds `#main.enter` with a random gentle style (`rise`, `slide-l`, `slide-r`, `zoom`) for about 0.7 s. A redraw that is not a page change removes `enter` first, so content never restarts from invisible.

## Motion rules

- Animate **transform and opacity only**. No `filter: blur`, no animated `box-shadow` (use a pseudo-element ring and animate its opacity or scale instead, as `.ready-card::after` and `.steps li.now .sd::after` do).
- Easing: `cubic-bezier(.22, 1, .36, 1)` (ease-out, no overshoot). Entrances about 0.25 to 0.45 s, staggers 25 ms. No bouncy curves (a 4th bezier value above 1) and no keyframes that pass their end value.
- **The one bounce** is the reward moment: `.stamp.fresh` when a new Joy Card stamp lands. Don't add others.
- Things that should only animate on arrival (`.stamp.on`, the hero title, chart bars, badge dots) are scoped to `#main.enter` or `body.entering`. A plain `.selected { animation }` replays on every tap.
- Press feedback is instant: `:active { transform: scale(.9x) }` with `transition-duration: 0s` on press.
- Wrap motion in `@media (prefers-reduced-motion: no-preference)`; JS checks `REDUCED` before adding animation classes or vibrating.
- `navigator.vibrate(8)` for key presses is fine; wrap it in try.

## Layout

- **Customers get the phone app on every screen size**: the bottom tab bar with the raised round Order button (`.tab-order .fab`), and the cart pill (`#cartbar`) with Checkout on Home and Order. On 900 px and wider the bar becomes a centred floating dock and the Order page adds a sticky side panel (`.checkout-col`), so the pill hides there (`.cartbar.on-order`). Never hide the only path to checkout at some width.
- The kitchen keeps top tabs on desktop (`.tabs:not(.cust)` rules).
- Fixed bottom things stack: tab bar, then cart pill (`bottom: 104px` on phones because of the raised Order button), then the save bar (`paintDirty` computes its `bottom` from the tab bar and cart pill).
- Phone width 390 must not scroll sideways. Check inputs too: iOS draws `datetime-local` wider than its box unless it has `-webkit-appearance: none; min-width: 0`.
- Cards in a narrow row (popular dishes) wrap controls onto their own row instead of overflowing (`.pop-f:has(.pop-step)`).

## Visual language

- Tokens on `:root` in `index.html` (pastel v2: `--paper`, `--card`, `--sambal`, `--mint`, `--butter`, `--blush`, `--sky`, `--peach`, `--ink`, `--muted`, `--line`), redefined for dark mode. Use tokens, not hex, in app CSS.
- Fonts: Nunito (body), Lilita One (display), IBM Plex Mono (codes, PINs).
- Joy, the sambal-bowl mascot: `mascot(mood, size)` with `happy`, `wow`, `cheer`, `sleepy`. Use it in empty states and dialogs.
- Round things are the motif: stamps, plates, the iris in the reel.

## Check your change

1. `node --check app.js`.
2. Screenshot at 390×844 and 1552×955, light and dark (Playwright `colorScheme: 'dark'`).
3. For anything animated, measure frames with the CPU throttled 4× (see `suj-testing`): page changes should drop no frames.
4. `npm test`.
