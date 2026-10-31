// Failed requests: one friendly way to show them. Offline, no reply in time, signed out, server trouble:
// never a raw error string, never placeholders or a disabled button forever, Retry where it is safe.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const RAW = /TypeError|Failed to fetch|JWT|PGRST|TimeoutError|upstream|non-2xx|undefined|\[object/;
(async () => { const b = await chromium.launch(); const errs = [];
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) errs.push(what); };
  async function open(opts, q, init = '') {
    const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.alg','[]');}catch(e){}" + init);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(1300); return { p, ctx };
  }
  const toastText = (p) => p.evaluate(() => { const t = document.querySelector('#toast'); return t.hidden ? '' : t.textContent; });

  // 1. Placing an order while offline: a plain message with Retry; Retry works once the signal is back.
  let { p, ctx } = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  await p.click('#tabs [data-v=order]'); await p.waitForTimeout(500);
  await p.click('[data-act=qty][data-d="1"] >> nth=0'); await p.waitForTimeout(300);
  if (await p.isVisible('#algask')) await p.click('#algask [data-aa=later]');
  await p.fill('#f-name', 'Sari'); await p.fill('#f-phone', '+44 7700 900111');
  const before = await p.evaluate(() => window.__db.orders.length);
  await p.evaluate(() => { window.__net = 'offline'; });
  await p.click('[data-act=place]'); await p.waitForTimeout(500);
  let t = await toastText(p);
  check(/offline/i.test(t) && !RAW.test(t), `offline order: friendly toast "${t}"`);
  check(await p.isVisible('#toast .toast-act'), 'offline order: toast has Retry');
  check(!(await p.isDisabled('[data-act=place]')), 'Place order is usable again (not stuck busy)');
  check((await p.evaluate(() => window.__db.orders.length)) === before, 'nothing saved while offline');
  const tb = await p.locator('#toast').boundingBox(), vw = p.viewportSize().width;
  check(tb.x >= 0 && tb.x + tb.width <= vw, `toast fits the phone (${Math.round(tb.x)}..${Math.round(tb.x + tb.width)} of ${vw})`);
  await p.screenshot({ path: OUT + '/net-offline-order.png' });
  await p.evaluate(() => { window.__net = ''; });
  await p.click('#toast .toast-act'); await p.waitForTimeout(800);
  check((await p.evaluate(() => window.__db.orders.length)) === before + 1, 'Retry places the order once');
  t = await toastText(p); check(/Pre-order in/.test(t), `then the usual confirmation: "${t}"`);

  // 2. No reply in time on a write: no Retry (it may have gone through), say so plainly.
  await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__net = 'slow'; window.__netWrites = 1; });
  const claim = p.locator('[data-act=cancel]').first();
  if (await claim.count()) {
    p.once('dialog', (d) => d.accept());
    await claim.click(); await p.waitForTimeout(500);
    t = await toastText(p);
    check(/may have gone through/.test(t) && !RAW.test(t), `slow write: "${t}"`);
    check(!(await p.isVisible('#toast .toast-act')), 'slow write: no Retry button (could send twice)');
  } else check(false, 'found an order to cancel');
  await p.evaluate(() => { window.__net = ''; window.__netWrites = 0; });
  await ctx.close();

  // 3. Menu can't load at all: an error state with Try again, not placeholders forever. Try again recovers.
  ({ p, ctx } = await open({ ...devices['iPhone 13'] }, 'as=anon&go=order', "window.__net='offline';window.__netOnly='menu_config';"));
  check(await p.isVisible('.net-err'), 'menu failed: "Couldn’t load this" with Try again');
  check((await p.$$('.skel')).length === 0, 'no grey placeholders left spinning');
  check(await p.isHidden('#netbar'), 'no second message in the banner while the page says it');
  await p.screenshot({ path: OUT + '/net-menu-failed.png' });
  await p.evaluate(() => { window.__net = ''; });
  await p.click('.net-err [data-act=net-retry]'); await p.waitForTimeout(800);
  check((await p.$$('.menu .dish')).length > 0, 'Try again loads the menu');
  check(await p.isHidden('#netbar'), 'no banner once it worked');
  // A refresh fails on a page that did load: keep what's shown, the banner says so, with Retry.
  await p.evaluate(() => { window.__net = 'server'; window.__netOnly = 'menu_config'; window.dispatchEvent(new Event('online')); });
  await p.waitForTimeout(900);
  const nb = await p.textContent('#netbar');
  check(await p.isVisible('#netbar [data-act=net-retry]') && (await p.$$('.menu .dish')).length > 0, 'refresh failed: menu still there, banner with Retry');
  check(!RAW.test(nb), `banner text is plain: "${nb.trim()}"`);
  await p.screenshot({ path: OUT + '/net-banner.png' });
  await p.evaluate(() => { window.__net = ''; });
  await p.click('#netbar [data-act=net-retry]'); await p.waitForTimeout(800);
  check(await p.isHidden('#netbar'), 'banner Retry works and the banner goes');
  await ctx.close();

  // 4. Signed in, but my orders fail to load: never "no profile" (which asks them to start again).
  ({ p, ctx } = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1&go=card', "window.__net='server';window.__netOnly='^(orders|profiles|ratings)$';"));
  const inserted = await p.evaluate(() => window.__db.profiles.length);
  check(await p.isVisible('.net-err'), 'Joy Card: failed load shows Try again');
  check(inserted === 1, 'no second profile created on a failed read');
  await p.evaluate(() => { window.__net = ''; });
  await p.click('.net-err [data-act=net-retry]'); await p.waitForTimeout(800);
  check(!(await p.isVisible('.net-err')) && (await p.$$('.skel')).length === 0, 'Try again shows the card');
  // Going offline and back: banner appears, then a refresh happens by itself.
  await ctx.setOffline(true); await p.waitForTimeout(300);
  check(/offline/i.test(await p.textContent('#netbar')), 'offline: banner says so');
  await ctx.setOffline(false); await p.waitForTimeout(900);
  check(await p.isHidden('#netbar'), 'back online: banner gone');
  await ctx.close();

  // 5. Kitchen: an expired session says what to do, a server error offers Retry. Desktop toast sits above the save bar.
  ({ p, ctx } = await open({ viewport: { width: 1440, height: 900 } }, 'as=admin&orders=1', "localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');"));
  await p.evaluate(() => { window.__net = 'session'; window.__netWrites = 1; });
  await p.click('[data-act=view][data-v=kitchen]'); await p.waitForSelector('#vsplash', { state: 'hidden' }); await p.waitForTimeout(300);
  await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(500);
  const st = p.locator('[data-act=status]').first();
  await st.click(); await p.waitForTimeout(500);
  t = await toastText(p); check(/PIN/.test(t) && !RAW.test(t), `kitchen, expired session: "${t}"`);
  await p.evaluate(() => { window.__net = 'server'; });
  await st.click(); await p.waitForTimeout(500);
  t = await toastText(p); check(/having a moment/.test(t) && await p.isVisible('#toast .toast-act'), `kitchen, server error with Retry: "${t}"`);
  await p.screenshot({ path: OUT + '/net-kitchen-server.png' });
  await p.evaluate(() => { window.__net = ''; window.__netWrites = 0; });
  await ctx.close();

  // 6. The real supabase-js against a server that never answers: the request gives up, the button comes back.
  {
    const ctx2 = await b.newContext({ ...devices['iPhone 13'] });
    await ctx2.addInitScript("try{localStorage.setItem('suj.welcomed','1');}catch(e){} window.__sujNetWait=1500;");
    const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => errs.push(e.message));
    await p2.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: "window.SUJ_CONFIG={supabaseUrl:'https://hang.example.supabase.co',supabaseAnonKey:'k'}" }));
    await p2.route('https://hang.example.supabase.co/**', () => { /* never answers */ });
    const t0 = Date.now();
    await p2.goto('http://localhost:8765/?go=order'); await p2.waitForSelector('.net-err', { timeout: 8000 }).catch(() => {});
    check(await p2.isVisible('.net-err'), `a server that never answers: Try again after ${((Date.now() - t0) / 1000).toFixed(1)} s, not placeholders forever`);
    await ctx2.close();
  }
  console.log('errors', errs); await b.close(); })();
