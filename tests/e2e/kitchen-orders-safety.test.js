// Kitchen Orders: find an order fast (name, code, phone) and keep the search after a redraw; unpaid and allergies
// flagged on the card; status changes stay in place with Undo; Cancel asks first; a double tap sends once; a change
// made on another phone isn't overwritten; record payment shows a short/over amount and can be undone; the Edit
// sheet wants a reason for an adjustment and says what changed.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}`;
const URL = 'http://localhost:8765/?as=admin&orders=1&alg=1&claimed=1';
async function open(b, opts, errs, extra = '') {
  const ctx = await b.newContext(opts); await ctx.addInitScript(KIT);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock + extra }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
  await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(700);
  return { ctx, p };
}
(async () => { const b = await chromium.launch(); const errs = [];
  const { ctx, p } = await open(b, { ...devices['iPhone 13'] }, errs);
  const visible = () => p.$$eval('#main .order', (els) => els.filter((e) => e.offsetParent).length);
  const status = (code) => p.evaluate((c) => window.__db.orders.find((o) => o.code === c)?.status, code);
  const codeOf = (sel) => p.locator(sel).first().locator('.h .code').first().innerText();
  const toastText = () => p.locator('#toast').innerText();

  // Unpaid and allergies
  console.log('unpaid bar:', (await p.locator('.k-unpaid-bar b').innerText()), '| unpaid tags:', await p.locator('.k-tag.unpaid').count(), '| allergy tags:', await p.locator('.k-tag.alg').count());

  // Search: name, phone digits (07… and +44…), code fragment; typing keeps focus; survives a redraw
  const all = await visible();
  await p.locator('#k-q').click(); await p.keyboard.type('tom');
  console.log('search "tom":', await visible(), 'of', all, '| info:', await p.locator('#k-qinfo').innerText(), '| focus kept:', await p.evaluate(() => document.activeElement?.id));
  await p.fill('#k-q', '07700 900111'); await p.dispatchEvent('#k-q', 'input');
  console.log('search "07700 900111":', await visible(), '| "+44 7700 900111":', await (async () => { await p.fill('#k-q', '+44 7700 900111'); return visible(); })());
  const code = (await p.locator('.order').nth(2).locator('.h .code').innerText()).replace('SUJ-', '').toLowerCase();
  await p.fill('#k-q', code.slice(0, 4)); console.log('search code part', code.slice(0, 4) + ':', await visible());
  await p.fill('#k-q', 'zzz'); console.log('no match:', await visible(), '|', await p.locator('#k-qinfo').innerText());
  await p.fill('#k-q', 'tom'); await p.click('[data-act=kfilter][data-v=""]'); await p.waitForTimeout(200);
  console.log('after redraw query kept:', await p.inputValue('#k-q'), '| still filtered:', await visible());
  await p.fill('#k-q', ''); console.log('cleared:', await visible(), 'of', all);

  // Filter Confirmed, mark one ready: it stays in place (no jump), toast offers Undo, Undo puts it back
  await p.click('[data-act=kfilter][data-v=confirmed]'); await p.waitForTimeout(200);
  const card = p.locator('.order:has([data-s=ready])').first(), c1 = await card.locator('.h .code').innerText();
  await p.evaluate(() => window.scrollTo(0, 400)); const y0 = await p.evaluate(() => scrollY), top0 = await card.evaluate((e) => e.getBoundingClientRect().top);
  await card.locator('[data-s=ready]').click(); await p.waitForTimeout(400);
  const kept = p.locator(`.order:has-text("${c1}")`);
  console.log('ready:', await status(c1), '| card still shown under Confirmed:', await kept.count(), '| scroll kept:', (await p.evaluate(() => scrollY)) === y0, '| card moved px:', Math.round((await kept.evaluate((e) => e.getBoundingClientRect().top)) - top0), '| toast:', await toastText());
  await p.click('#toast .toast-act'); await p.waitForTimeout(400);
  console.log('after Undo:', await status(c1), '| toast:', await toastText());
  await p.click('[data-act=kfilter][data-v=""]'); await p.waitForTimeout(200);

  // Double tap on Collected sends one update
  const cc = p.locator('.order:has([data-s=collected])').first(), c2 = await cc.locator('.h .code').innerText();
  const before = await p.evaluate(() => (window.__updates || []).length);
  await cc.locator('[data-s=collected]').evaluate((btn) => { btn.click(); btn.click(); });
  await p.waitForTimeout(500);
  console.log('double tap:', await status(c2), '| updates sent:', (await p.evaluate(() => (window.__updates || []).length)) - before, '| toast:', await toastText());

  // Changed on another phone: tapping a stale button doesn't overwrite it
  const sc = p.locator('.order:has([data-s=ready])').first(), c3 = await sc.locator('.h .code').innerText();
  await p.evaluate((c) => { window.__db.orders.find((o) => o.code === c).status = 'cancelled'; }, c3);
  await sc.locator('[data-s=ready]').click(); await p.waitForTimeout(500);
  console.log('stale tap kept other phone’s change:', await status(c3), '| toast:', await toastText());

  // Cancel asks first
  const xc = p.locator('.order:has([data-act=order-cancel])').first(), c4 = await xc.locator('.h .code').innerText();
  await xc.locator('[data-act=order-cancel]').click(); await p.waitForTimeout(200);
  console.log('cancel asks:', await p.locator('#kc-t').innerText(), '| status still:', await status(c4));
  await p.screenshot({ path: `${OUT}/kitchen-orders-cancel.png` });
  await p.click('[data-kc=no]'); await p.waitForTimeout(100);
  console.log('Keep it:', await status(c4), '| dialog gone:', !(await p.locator('#kc-t').count()));
  await xc.locator('[data-act=order-cancel]').click(); await p.click('[data-kc=go]'); await p.waitForTimeout(400);
  console.log('cancelled:', await status(c4), '| toast:', await toastText());
  await p.click('#toast .toast-act'); await p.waitForTimeout(400); console.log('undo cancel:', await status(c4));

  // Record payment: short amount shown while typing, saved, then undone (payment cleared)
  const pc = p.locator('.order:has([data-act=pay-open])').first(), c5 = await pc.locator('.h .code').innerText();
  await pc.locator('[data-act=pay-open]').click(); await p.waitForTimeout(200);
  await p.fill('#ps-amount', '15'); await p.waitForTimeout(100);
  console.log('pay hint:', await p.locator('#ps-diff').innerText(), '| button:', await p.locator('#ps-go').innerText());
  await p.screenshot({ path: `${OUT}/kitchen-orders-pay.png` });
  await p.click('#ps-go'); await p.waitForTimeout(500);
  const paid = await p.evaluate((c) => { const o = window.__db.orders.find((x) => x.code === c); return [o.status, o.paid_amount, !!o.paid_at]; }, c5);
  console.log('paid:', JSON.stringify(paid), '| sheet closed:', await p.locator('#paysheet').isHidden(), '| card says:', (await p.locator(`.order:has-text("${c5}") .paid-claim`).first().innerText()).replace(/\s+/g, ' '), '| toast:', await toastText());
  await p.click('#toast .toast-act'); await p.waitForTimeout(400);
  console.log('undo payment:', JSON.stringify(await p.evaluate((c) => { const o = window.__db.orders.find((x) => x.code === c); return [o.status, o.paid_amount ?? null, !!o.paid_at]; }, c5)));

  // Edit sheet: adjustment needs a reason; nothing changed closes quietly; saved says what changed
  const ec = p.locator('.order:has([data-act=order-edit])').first(), c6 = await ec.locator('.h .code').innerText();
  await ec.locator('[data-act=order-edit]').click(); await p.waitForTimeout(300);
  await p.click('[data-ed-act=save]'); await p.waitForTimeout(200);
  console.log('no change:', await toastText(), '| sheet closed:', !(await p.locator('#editdlg').count()));
  await ec.locator('[data-act=order-edit]').click(); await p.waitForTimeout(300);
  const rpcs = await p.evaluate(() => (window.__edits || []).length);
  await p.fill('[data-ed=adj]', '-5'); await p.fill('[data-ed=why]', ''); await p.click('[data-ed-act=save]'); await p.waitForTimeout(200);
  console.log('no reason:', await toastText(), '| focus on:', await p.evaluate(() => document.activeElement?.dataset?.ed), '| sent:', (await p.evaluate(() => (window.__edits || []).length)) - rpcs);
  await p.locator('#editdlg .pin-card').screenshot({ path: `${OUT}/kitchen-orders-edit-reason.png` });
  await p.fill('[data-ed=why]', 'Diskon'); await p.click('[data-ed-act=inc][data-i="0"]'); await p.click('[data-ed-act=save]'); await p.waitForTimeout(600);
  console.log('saved:', await toastText(), '| db:', JSON.stringify(await p.evaluate((c) => { const o = window.__db.orders.find((x) => x.code === c); return [o.adjust, o.adjust_reason, o.total, o.lines.map((l) => l.qty + 'x' + l.id + '@' + l.price).join(' ')]; }, c6)));
  await p.waitForTimeout(7200);
  await p.screenshot({ path: `${OUT}/kitchen-orders-phone.png` });
  await ctx.close();

  // Posted order with postage still to set: tag on the card, a bar that jumps to it, a warning in Record payment; setting the box clears them
  { const POST = `;(() => { const o = window.__db.orders.find((x) => x.status === 'new'); Object.assign(o, { fulfilment: 'post', post_size: 'tbc', post_fee: 0, pickup_id: 'post', pickup: 'Post · E1 1AA', address: { line1: '1 Brick Lane', city: 'London', postcode: 'E1 1AA', note: 'Royal Mail Tracked please' } }); })();`;
    const { ctx: c, p: q } = await open(b, { ...devices['iPhone 13'] }, errs, POST);
    const tc = await q.locator('.order:has(.k-tag.tbc)').locator('.h .code').innerText();
    console.log('postage bar:', (await q.locator('.k-tbc-bar b').innerText()), '| codes:', (await q.locator('.k-tbc-codes').innerText()), '| tag on', tc);
    await q.fill('#k-q', 'tom'); await q.click('.k-tbc-codes [data-act=k-jump]'); await q.waitForTimeout(700);
    const box = await q.locator(`.order:has-text("${tc}")`).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { shown: !!e.offsetParent, top: Math.round(r.top) }; });
    console.log('jump clears search and shows card:', box.shown, '| card top in view:', box.top >= 0 && box.top < 400, '| search now:', JSON.stringify(await q.inputValue('#k-q')));
    await q.locator(`.order:has-text("${tc}") [data-act=pay-open]`).click(); await q.waitForTimeout(200);
    console.log('pay sheet warns:', await q.locator('#paysheet .post-warn').innerText());
    await q.screenshot({ path: `${OUT}/kitchen-orders-postage-pay.png` });
    await q.click('[data-act=pay-close]'); await q.waitForTimeout(150);
    await q.locator(`.order:has-text("${tc}") [data-act=order-edit]`).click(); await q.waitForTimeout(300);
    const edSum = (await q.locator('.ed-sum').innerText()).replace(/\s+/g, ' ');
    console.log('edit sheet, postage to set:', edSum, '| says to confirm:', /Postage to confirm/.test(edSum), '| no £ postage:', !/Postage £/.test(edSum));
    await q.click('[data-ed-act=close]'); await q.waitForTimeout(150);
    await q.selectOption(`.order:has-text("${tc}") select[data-act-change=postsize]`, 'medium'); await q.waitForTimeout(600);
    console.log('after Medium box: tag', await q.locator('.k-tag.tbc').count(), '| bar', await q.locator('.k-tbc-bar').count(), '| db', JSON.stringify(await q.evaluate((cd) => { const o = window.__db.orders.find((x) => x.code === cd); return [o.post_size, o.post_fee]; }, tc)));
    await c.close(); }

  for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 950 } }], ['desktop-dark', { viewport: { width: 1440, height: 950 }, colorScheme: 'dark' }], ['phone-dark', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const { ctx: c, p: q } = await open(b, opts, errs);
    await q.locator('.order:has([data-s=ready])').first().locator('[data-s=ready]').click(); await q.waitForTimeout(300);
    console.log(name, 'undo toast visible:', await q.locator('#toast .toast-act').isVisible(), '| no sideways scroll:', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await q.screenshot({ path: `${OUT}/kitchen-orders-${name}.png` }); await c.close();
  }
  console.log('errors', errs); await b.close(); })();
