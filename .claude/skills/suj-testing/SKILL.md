---
name: suj-testing
description: How to test Stirring Up Joy in a real browser without touching Supabase. Use before finishing any change, when writing a new test, when checking a layout or animation, or when a test fails.
---

# Stirring Up Joy: testing

The app is tested in Chromium (Playwright) against a **fake Supabase**: `tests/e2e/mock.js` replaces `vendor/supabase.js`, with data from `tests/e2e/seed.js`. No network, no real accounts, no real PIN.

```bash
npm test                     # every tests/e2e/*.test.js
node tests/e2e/run.mjs pin   # only tests whose file name contains "pin"
```

The runner serves the repo on `localhost:8765`, runs each test, and marks it PASS when it exits cleanly and its last line is `errors []` (no page errors). **Each test prints what it checked: read those lines.** A PASS with "panel closed false" in it is still a bug.

## The fake Supabase

- Pick who is signed in with the URL: `?as=anon`, `?as=cust`, `?as=admin`; `&orders=1` loads sample orders; `&nopin=1` makes a customer without a PIN.
- Everything written lands in `window.__db` (`menu_config`, `profiles`, `orders`, `ratings`), so a test can check what was saved.
- The kitchen PIN in tests is **135790**; the customer test PIN is 258147. Never put the real kitchen PIN in this folder: the repo is public.
- RPCs: `is_admin`, `admin_member_emails`, `unlock_admin`, `dish_rating_summary`, `redeem_reward`, `admin_reset_member_pin` (set `window.__noResetFn = 1` to simulate the function missing). A new database function needs an entry here, with its error path.
- `signOut` fires a `SIGNED_OUT` auth event like the real client.

## Writing a test

Copy a sibling file. The shape:

```js
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=cust&orders=1'); await p.waitForTimeout(1200);
  // ... act, then console.log('what you checked:', value)
  console.log('errors', errs); await b.close(); })();
```

- To open the kitchen without the shortcut, set `suj.kuntil` (a future time) and `suj.kuid` (`'admin-1'`) in localStorage in the init script.
- Test both a phone (`devices['iPhone 13']`, 390 wide) and a desktop viewport (`{ width: 1552, height: 955 }`) when layout is involved; add `colorScheme: 'dark'` for dark mode.
- Hidden-on-phone tabs (Joy Card) can be clicked with `p.evaluate(() => document.querySelector('#tabs [data-v=card]').click())`.
- Time-based behaviour (the 30-minute kitchen lock): `await p.clock.install()` before `goto`, then `p.clock.runFor(ms)`.
- Screenshots go to `tests/e2e/out/` (git-ignored). Look at them; send the person the ones that matter.

## Smoothness check

For animation work, throttle the CPU and count long frames while switching pages:

```js
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
// record requestAnimationFrame deltas for ~1.5 s around a tab change; frames over 34 ms are drops
```

Page changes should drop no frames on the Order, Home and Cook next? tabs.

## Before you push

`node --check app.js && node --check reel.js`, `npm run build`, `npm test` all PASS, then look at the screenshots. After pushing, check that the two GitHub Actions runs (Pages deploy and Android build) succeed.
