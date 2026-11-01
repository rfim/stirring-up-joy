// Cook list packing and counts: every number adds up against the orders (cancelled and edited ones too), bags are
// ticked as packed in the database and survive a reload, an edit or cancel unticks a bag, an allergy bag needs a
// second tap, "Mark ready" only takes packed bags, filters don't make the page jump, the device fallback works
// while the database update isn't applied, the print view shows only the list, and Recap says what to do next.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
// Same fixture as cook-list.test.js plus a cancelled order full of portions that must never be counted.
// With ?persist=1 a reload keeps the saved orders, so the fixture only runs once.
const extra = `;(() => { if (window.__restored) return; const os = window.__db.orders;
  os[0].note = 'ALLERGIES: Peanuts\\nNo chilli on the siomay please'; os[0].status = 'confirmed'; os[0].name = 'Sari Alg'; os[0].code = 'SUJ-ALGY1';
  os[1].kitchen_note = 'Evri'; Object.assign(os[1], { fulfilment: 'post', pickup_id: 'post', pickup: 'Post · E1 6PU', post_fee: 3, address: { line1: '1 Brick Lane', line2: '', city: 'London', postcode: 'E1 6PU', phone: '', safe: 'Porch' } });
  os[1].lines = [{ id: 'batagor', name: 'Batagor', price: 8, qty: 3, frozen: true, prep: 'Frozen' }];
  os.push({ ...os[0], id: 'o-extra', code: 'SUJ-PEMPK', user_id: 'cust-2', name: 'Tom', note: 'Pempek tanpa kulit', status: 'confirmed', lines: [{ id: 'pempek', name: 'Pempek', price: 10, qty: 2, frozen: false, prep: 'Fresh' }, { id: 'siomay', name: 'Siomay', price: 8, qty: 1, frozen: true, prep: 'Frozen' }] });
  os.push({ ...os[0], id: 'o-cancel', code: 'SUJ-CNCLD', user_id: 'cust-2', name: 'Tom', note: '', status: 'cancelled', lines: [{ id: 'siomay', name: 'Siomay', price: 8, qty: 9, frozen: false, prep: 'Fresh' }] });
  window.__saveDb(); })();`;
const mock = base + extra;
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}`;
const T = (s) => s.replace(/\s+/g, ' ').trim();

async function open(b, opts, q) {
  const ctx = await b.newContext(opts); await ctx.addInitScript(KIT);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  const go = async () => {
    await p.goto('http://localhost:8765/?as=admin&orders=1&persist=1' + (q || '')); await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(300);
  };
  const cook = async () => { await p.evaluate(() => document.querySelector('#tabs [data-v=cook]')?.click()); await p.waitForTimeout(1100); };
  await go(); return { ctx, p, go, cook };
}
// The numbers on screen against the orders themselves.
async function counts(p) {
  return p.evaluate(() => {
    const live = window.__db.orders.filter((o) => o.batch === 'b-2026-11-a' && o.status !== 'cancelled');
    const q = (f) => live.reduce((a, o) => a + o.lines.filter(f).reduce((x, l) => x + l.qty, 0), 0);
    const tile = (sel) => +document.querySelector(sel + ' b').dataset.count;
    const bagQty = [...document.querySelectorAll('.bag-card .bag-lines li b')].reduce((a, b) => a + parseInt(b.textContent, 10), 0);
    const dishQty = [...document.querySelectorAll('.cook-item .ci-t')].reduce((a, b) => a + +b.dataset.count, 0);
    return { orders: live.length, bags: tile('.ct-bags'), bagCards: document.querySelectorAll('.bag-card').length, portions: tile('.ct:nth-child(2)'), fresh: tile('.ct-fresh'), frozen: tile('.ct-frz'),
      wantPortions: q(() => true), wantFrozen: q((l) => l.frozen), bagQty, dishQty, cancelledShown: document.body.innerText.includes('SUJ-CNCLD') };
  });
}
const errs = [];
(async () => { const b = await chromium.launch();
  // ---------- database mode, phone ----------
  let { ctx, p, go, cook } = await open(b, { ...devices['iPhone 13'] });
  await cook();
  // The Cook list is the kitchen's home page: what to do next comes first, and "bags to pack" jumps to a bag (allergy bags first).
  console.log('cook list opens with next up:', await p.evaluate(() => { const n = document.querySelector('#main .rc-next'), t = document.querySelector('#main .cook-tiles'); return !!n && !!(n.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }), '|', T(await p.locator('.rc-next .rc-steps').innerText()));
  await p.click('.rc-next .rs-pack'); await p.waitForTimeout(400);
  console.log('"bags to pack" lands on an allergy bag:', await p.evaluate(() => { const el = document.querySelector(location.hash); return !!el && el.classList.contains('has-alg') && Math.abs(el.getBoundingClientRect().top - 90) < 30; }));
  await p.evaluate(() => { history.replaceState(null, '', location.pathname + location.search); window.scrollTo(0, 0); });
  let c = await counts(p);
  console.log('counts | bags', c.bags, '=', c.orders, 'orders =', c.bagCards, 'cards | portions', c.portions, '=', c.wantPortions, '= fresh', c.fresh, '+ frozen', c.frozen, '| bag lines', c.bagQty, '| dish cards', c.dishQty, '| cancelled shown', c.cancelledShown);
  console.log('all add up:', c.bags === c.orders && c.bagCards === c.orders && c.portions === c.wantPortions && c.fresh + c.frozen === c.portions && c.frozen === c.wantFrozen && c.bagQty === c.portions && c.dishQty === c.portions && !c.cancelledShown);
  for (const f of ['frozen', 'fresh', 'req']) {
    await p.click(`[data-act=cookfocus][data-v=${f}]`); await p.waitForTimeout(200);
    const k = await counts(p), chip = await p.$eval(`[data-act=cookfocus][data-v=${f}] small`, (e) => +e.textContent);
    console.log(`chip ${f}: tiles unchanged`, k.portions === c.portions && k.fresh === c.fresh && k.frozen === c.frozen, '| dish cards add up to the chip', k.dishQty === chip);
  }
  await p.click('[data-act=cookfocus][data-v=all]'); await p.waitForTimeout(200);
  console.log('pick-up header:', T(await p.locator('.way-pickup .way-h').innerText()));
  console.log('collected bags last and dimmed:', await p.$$eval('.way-pickup .bag-group', (gs) => gs.every((g) => { const s = [...g.querySelectorAll('.bag-card')].map((x) => x.classList.contains('done')); return s.indexOf(true) === -1 || s.slice(s.indexOf(true)).every(Boolean); })));
  console.log('allergy bag shows allergies before its dishes:', await p.$eval('.bag-card.has-alg', (e) => { const a = e.querySelector('.cn-alg'), l = e.querySelector('.bag-lines'); return !!a && !!(a.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  console.log('unpaid bag flagged:', await p.locator('.bag-card .bag-unpaid').count());

  // No jump: the chip you tap stays put on screen.
  await p.evaluate(() => { const el = document.querySelector('.cook-focus'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 300); }); await p.waitForTimeout(100);
  const y0 = await p.$eval('[data-act=cookfocus][data-v=frozen]', (e) => e.getBoundingClientRect().top);
  await p.click('[data-act=cookfocus][data-v=frozen]'); await p.waitForTimeout(200);
  const y1 = await p.$eval('[data-act=cookfocus][data-v=frozen]', (e) => e.getBoundingClientRect().top);
  console.log('chip stays put:', Math.abs(y1 - y0) < 2, `(${Math.round(y0)} -> ${Math.round(y1)})`);
  await p.click('[data-act=cookfocus][data-v=all]'); await p.waitForTimeout(200);

  // Tick a plain bag (Tom's PEMPK, confirmed): saved to the database, button shows packed.
  const tom = '.bag-card:has(.code:text("SUJ-PEMPK")) [data-act=pack]';
  await p.locator(tom).scrollIntoViewIfNeeded(); await p.waitForTimeout(100);
  const yt = await p.$eval(tom, (e) => e.getBoundingClientRect().top);
  await p.click(tom); await p.waitForTimeout(400);
  console.log('tick saved:', await p.evaluate(() => !!window.__db.orders.find((o) => o.id === 'o-extra').packed_at), '| button:', await p.getAttribute(tom, 'aria-checked'), '| stays put:', Math.abs(await p.$eval(tom, (e) => e.getBoundingClientRect().top) - yt) < 2);
  // The allergy bag needs two taps.
  const alg = '.bag-card.has-alg [data-act=pack]';
  await p.click(alg); await p.waitForTimeout(250);
  console.log('allergy bag, first tap asks:', T(await p.locator(alg).innerText()), '| saved yet', await p.evaluate(() => window.__db.orders.some((o) => o.code === 'SUJ-ALGY1' && o.packed_at)));
  await p.locator('.bag-card.has-alg').screenshot({ path: `${OUT}/cook-pack-ask.png` });
  await p.click(alg); await p.waitForTimeout(400);
  console.log('second tap packs it:', await p.evaluate(() => window.__db.orders.some((o) => o.code === 'SUJ-ALGY1' && o.packed_at)));
  console.log('UCL progress:', T(await p.locator('.bag-group:has(.bag-gh b:text("UCL")) .bag-prog').innerText()), '| ready button:', T(await p.locator('.bag-group:has(.bag-gh b:text("UCL")) [data-act=ready-all]').innerText()));
  await p.locator('.bag-group:has(.bag-gh b:text("UCL"))').screenshot({ path: `${OUT}/cook-pack-group.png` });
  // A failed save puts the tick back and says so.
  await p.evaluate(() => { window.__packFail = 1; });
  await p.click(tom); await p.waitForTimeout(400);
  console.log('failed untick reverts (still ticked):', await p.getAttribute(tom, 'aria-checked'), '| toast:', T(await p.locator('#toast').innerText()));
  await p.evaluate(() => { window.__packFail = 0; });

  // Reload: ticks come back from the database.
  await go(); await cook();
  console.log('after reload packed:', await p.getAttribute(tom, 'aria-checked'), await p.getAttribute(alg, 'aria-checked'), '| tile:', T(await p.locator('.ct-bags').innerText()));
  // Mark ready takes only the packed bags.
  const confirmedUnpacked = await p.evaluate(() => window.__db.orders.filter((o) => o.pickup_id === 'ucl' && o.status === 'confirmed' && !o.packed_at).map((o) => o.code));
  await p.click('.bag-group:has(.bag-gh b:text("UCL")) [data-act=ready-all]'); await p.waitForTimeout(600);
  console.log('ready-all: packed now ready', await p.evaluate(() => window.__db.orders.filter((o) => ['o-extra'].includes(o.id) || o.code === 'SUJ-ALGY1').map((o) => o.status).join(',')), '| unpacked left confirmed', await p.evaluate((cs) => window.__db.orders.filter((o) => cs.includes(o.code)).every((o) => o.status === 'confirmed'), confirmedUnpacked), confirmedUnpacked.length);
  // An edit to a packed bag unticks it (the database trigger, mirrored in the mock); so does a cancel.
  const editId = await p.evaluate(() => { const o = window.__db.orders.find((x) => x.status === 'confirmed' && x.pickup_id === 'ucl'); o.packed_at = new Date().toISOString(); window.__editId = o.id; window.__saveDb(); return o.id; });
  await p.evaluate(async () => { const sb = window.supabase.createClient(); const o = window.__db.orders.find((x) => x.id === window.__editId); await sb.rpc('admin_edit_order', { target: o.id, lines: [{ id: 'siomay', qty: 4 }], note: o.note, kitchen_note: '', fulfilment: 'pickup', pickup_id: 'ucl', address: null, adjust: 0, adjust_reason: '' }); });
  console.log('edited bag unticked:', await p.evaluate(() => window.__db.orders.find((x) => x.id === window.__editId).packed_at === null));
  await go(); await cook();
  c = await counts(p);
  console.log('after edit, all add up:', c.portions === c.wantPortions && c.fresh + c.frozen === c.portions && c.bagQty === c.portions && c.dishQty === c.portions, `(${c.portions} portions)`);
  await p.evaluate(async (id) => { const sb = window.supabase.createClient(); await sb.from('orders').update({ status: 'cancelled' }).eq('id', id); }, editId);
  await go(); await cook();
  const c2 = await counts(p);
  console.log('after cancel: bags', c.bags, '->', c2.bags, '| portions', c.portions, '->', c2.portions, '| add up', c2.portions === c2.wantPortions && c2.bagQty === c2.portions && c2.dishQty === c2.portions, '| cancelled tick cleared', await p.evaluate((id) => window.__db.orders.find((x) => x.id === id).packed_at === null, editId));
  console.log('no sideways scroll:', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.screenshot({ path: `${OUT}/cook-packing-phone.png`, fullPage: true });

  // Print view: only the list, no tabs or buttons.
  await p.evaluate(() => document.body.classList.add('printing-cook')); await p.emulateMedia({ media: 'print' });
  console.log('print: header', await p.locator('.cook-print-h').isVisible(), '| tabs hidden', !(await p.locator('#tabs').isVisible()), '| filters hidden', !(await p.locator('.cook-seg').isVisible()), '| bags', await p.locator('.bag-card').count());
  await p.screenshot({ path: `${OUT}/cook-print.png`, fullPage: true });
  await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('printing-cook'));

  // Recap: what to do next, each count straight from the orders.
  await p.evaluate(() => document.querySelector('#tabs [data-v=recap]')?.click()); await p.waitForTimeout(1100);
  const steps = await p.$$eval('.rc-step', (els) => els.map((e) => e.querySelector('b').dataset.count + ' ' + e.querySelector('span').textContent + ' (' + e.querySelector('small').textContent + ')'));
  const want = await p.evaluate(() => { const live = window.__db.orders.filter((o) => o.batch === 'b-2026-11-a' && o.status !== 'cancelled'); return { unpaid: live.filter((o) => o.status === 'new').length, toPack: live.filter((o) => ['new', 'confirmed'].includes(o.status) && !o.packed_at).length, toHand: live.filter((o) => o.status === 'ready').length }; });
  console.log('next up:', steps.join(' | '), '| want', JSON.stringify(want));
  await p.locator('.rc-next').screenshot({ path: `${OUT}/recap-next.png` });
  await p.click('.rc-step.rs-pack'); await p.waitForTimeout(500);
  console.log('"to pack" opens the Cook list:', await p.locator('.cook-tiles').count() === 1);
  await ctx.close();

  // ---------- device fallback: the database update isn't applied yet ----------
  ({ ctx, p, go, cook } = await open(b, { viewport: { width: 1440, height: 1000 } }, '&nopack=1'));
  await cook();
  await p.click(tom); await p.waitForTimeout(300);
  console.log('device mode: ticked', await p.getAttribute(tom, 'aria-checked'), '| nothing sent to the database', await p.evaluate(() => !window.__packs));
  await go(); await cook();
  console.log('device mode: survives reload', await p.getAttribute(tom, 'aria-checked'));
  await p.evaluate(() => { const o = window.__db.orders.find((x) => x.id === 'o-extra'); o.lines[0].qty = 5; window.__saveDb(); });
  await go(); await cook();
  console.log('device mode: edited bag unticked', (await p.getAttribute(tom, 'aria-checked')) === 'false');
  await p.screenshot({ path: `${OUT}/cook-packing-desktop.png`, fullPage: true });
  await ctx.close();
  console.log('errors', errs); await b.close(); })();
