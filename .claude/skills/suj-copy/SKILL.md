---
name: suj-copy
description: The Stirring Up Joy voice. Use whenever you write or change text people read in the app, the reel, the README for owners, toasts, empty states, dialogs or WhatsApp messages.
---

# Stirring Up Joy: how the app talks

British English, C2, with a dry London voice. The owners are Indonesian and cook in London; the customers are the diaspora and Londoners who like the food. The voice is warm, understated and a bit wry, never loud.

## Where the jokes go, and where they don't

| Place | Voice | Example |
|---|---|---|
| Buttons, labels, field names, tab names | Plain and short. No jokes. | "Checkout", "Save & publish", "Pick-up point", "Cook next?" |
| Empty states | Plain first sentence, dry second | "Your pre-orders show up here. Bit quiet for now." |
| Toasts and confirmations | Short, can carry a wink | "Order cancelled. No hard feelings.", "Five's the limit. Untick one first." |
| Hints under fields | Helpful, one aside at most | "Allergies, extra sambal, a plea for more krupuk…" |
| Errors | Say what to do. A light touch only if it doesn't blur the fix | "Too many tries. Have a cuppa and try again in a few minutes." |
| Kitchen (owner) screens | Practical, occasionally dry | "Share the link on Instagram and WhatsApp, then put the kettle on." |
| Reel | Big plain words, dry small line underneath | "Pre-order. No queueing." / "Very un-British of us, we know." |

## Style

- British spelling and usage: colour, favourite, queue, flat, bag (not cart in prose), pick-up, "cheers", "lovely", "sorted", "just a tick".
- Understatement beats exclamation: "Looking good." rather than "Awesome!!". At most one exclamation mark on a screen.
- Keep the Indonesian touches: Halo, Terima kasih, Selamat makan, Selamat datang di dapur, Kangen masakan rumah?, Rasa rumah.
- Curly apostrophes and quotes in strings (’ “ ”), ellipsis character (…), middle dot (·) as a separator.
- Numbers: £8, £7.50 (`money()`), dates via `fmtDate` in London time.
- Sentence case for headings and buttons.

## Don'ts

- Don't joke inside anything people must act on correctly: amounts, PINs, payment details, the pick-up time.
- Don't use London clichés as filler (no "innit", "blimey", "guv'nor"). Dry, not costume.
- Don't use brands or official symbols as decoration (no TfL roundel, no "Underground" wordmark).
- **Never reword stored values.** `FAN` ("Not Indonesian, I just love the food"), `AREAS` and `PROVINCES` are saved in profiles and counted in Insights; change them and the history splits.
- Don't put copy in images; it must be text so screen readers and translation work.

## When you change copy

1. Search `app.js`, `index.html` and `reel.js` for the string; some appear twice (toast and label).
2. Tests that print a message check it by eye, but a few assert exact text (for example "Wrong PIN. Try again."). Run `npm test`.
3. Read the screen aloud. If it sounds like an advert, cut words.
