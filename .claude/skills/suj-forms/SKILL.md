---
name: suj-forms
description: How editable pages keep unsaved work in Stirring Up Joy. Use when adding or changing any page or dialog where people type, pick or tick things and then save (menu editor, votes, ratings, profile, new kitchen settings).
---

# Stirring Up Joy: forms that never lose work

People forgot to save the menu because Save sat at the bottom of a long page. Every editable page now follows one pattern. Use it for any new one.

## The pattern

1. **A draft in state, separate from what is saved.** For example `S.draft` (menu), `S.wish` (votes), `S.rate[orderId]` (ratings). Inputs carry a data attribute (`data-d`, `data-m`, `data-w`, `data-rc`) and the `input` listener writes into the draft.
2. **A diff against the saved version** that returns a count of changes. Normalise before comparing (trim strings, numbers with `+v || 0`, booleans with `!!`), so "8" and 8 or a trailing space don't count.
3. **Register it in `FORMS`** (in `app.js`, "every editable page"):

```js
{ id: 'vote', tab: 'vote',
  here: () => S.view === 'customer' && S.tab === 'vote',   // the page this form lives on
  count: wishDiff,                                         // unsaved changes, 0 when clean
  note: 'Not saved yet', saveLabel: 'Save my picks',
  save: () => saveWish(),                                  // async, resolves true when saved
  discard: () => { S.wish = null; keepForms(); toast('Picks put back as they were.'); },
  ask: (n) => 'You changed your picks for what we cook next. Save them so the kitchen sees them.' }
```

That one entry gives you:
- the **save bar** above the tab bar ("N unsaved · note", Discard, Save) whenever `here()` and `count() > 0`;
- a **dot on the tab** (`tab` is the `data-v` of its tab button);
- the **"Save your changes?"** prompt (Save / Discard changes / Keep editing) when someone taps another tab, the Customer/Admin switch, Log out or Sign out;
- a **warning before the page unloads**.

4. **Typing repaints in place.** After updating the draft, call `keepForms()` (or `keepDraft()` for the menu) and `paintDirty()`. Never `render()` on input: it rebuilds the page and loses focus.
5. **Keep the draft on the device.** Menu: `suj.draft` (restored only if the published menu hasn't changed since). Votes and ratings: `suj.wishdraft.<uid>` and `suj.ratedraft.<uid>`, restored in `onAuth` by `restoreForms()`. The cart: `suj.cart` (same batch only). Wrap every storage call in try (the `store` helper does).
6. **Mark what changed.** Add the `changed` class to the field's `.f` label (orange outline and a "Changed" pill) or the item row (`.edit-item.changed`). `paintDirty()` does this for the menu and votes; extend it for new forms.
7. **save() must:** validate with a friendly toast and return false if invalid; use `run()` so buttons disable while saving; clear the stored draft on success; return true.

## Rules

- One bar, one prompt: don't add a second floating Save button. The bottom-of-page buttons can stay as a fallback, but the bar is the main path.
- Discard always says what happened in a toast.
- A modal with one obvious button that people close on purpose (record payment, set PIN) doesn't need the pattern.
- The kitchen auto-lock doesn't prompt; the draft survives on the device and comes back after the next unlock.

## Test it

Copy `tests/e2e/unsaved-forms-and-emergency-pin.test.js` or `menu-save-bar.test.js`: change a field, check the bar count and tab dot, try to leave (prompt), Keep editing, reload (draft back), save from the bar (bar gone, data saved in `window.__db`), discard (saved value back).
