// Postage is extra and set by the kitchen: the customer leaves a postage note, waits for the cost before
// paying, and the kitchen sees the note and must choose the postage.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  const page = async (opts, init, url, extra = '') => {
    const ctx = await b.newContext(opts); await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock + extra }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
    await p.goto(url); await p.waitForTimeout(1200); return p;
  };
  const p = await page({ ...devices['iPhone 13'] }, "try{localStorage.setItem('suj.welcomed','1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}", 'http://localhost:8765/?as=cust');
  await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
  await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=qty][data-id=pempek][data-d="1"]'); await p.waitForTimeout(300);
  await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(300);
  check(/Post · postage extra/.test(await p.textContent('[data-act=ship][data-v=post]')), 'Post button says postage is extra, no fixed price');
  const sum = (await p.locator('#checkout .sum').innerText()).replace(/\s+/g, ' ');
  check(/Postage we’ll confirm/.test(sum) && /Total before postage £18/.test(sum), `checkout: postage to confirm, total before postage (${sum.slice(-60)})`);
  check(/Postage is extra/.test(await p.textContent('.post-extra')), 'checkout explains postage is extra and comes before paying');
  await p.fill('#f-a1', '1 Brick Lane'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'e1 6pu');
  await p.fill('#f-anote', 'Royal Mail Tracked only, please');
  await p.locator('#checkout').screenshot({ path: `${OUT}/postage-tbc-checkout.png` });
  await p.click('[data-act=place]'); await p.waitForTimeout(700);
  const o = await p.evaluate(() => window.__db.orders.find((x) => x.fulfilment === 'post'));
  check(o && o.post_size === 'tbc' && o.post_fee === 0 && o.total === 18, `order saved with postage to confirm (${o && [o.post_size, o.post_fee, o.total]})`);
  check(o && o.address.note === 'Royal Mail Tracked only, please', 'postage note saved on the order');
  const body = await p.textContent('#main');
  check(/Hold on before paying/.test(body) && !(await p.isVisible('[data-act=paid]')), 'customer is asked to wait for postage before paying');
  await p.screenshot({ path: `${OUT}/postage-tbc-customer.png`, fullPage: true });

  // Kitchen: note and warning on the order; choosing a box sets the fee and clears the warning.
  const k = await page({ ...devices['iPhone 13'] }, "try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}", 'http://localhost:8765/?as=admin', `;window.__db.orders.push(${JSON.stringify({ ...o, user_id: 'cust-2' })});`);
  await k.click('[data-act=view][data-v=kitchen]'); await k.click('#tabs [data-v=orders]'); await k.waitForTimeout(600);
  check(/Royal Mail Tracked only/.test(await k.textContent('.post-note')), 'kitchen sees the postage note');
  check(await k.isVisible('.post-warn'), 'kitchen is told to set the postage');
  await k.screenshot({ path: `${OUT}/postage-tbc-kitchen.png`, fullPage: true });
  await k.selectOption('[data-act-change=postsize]', 'medium'); await k.waitForTimeout(700);
  const o2 = await k.evaluate((id) => window.__db.orders.find((x) => x.id === id), o.id);
  check(o2.post_size === 'medium' && o2.post_fee === 5 && o2.total === 23, `kitchen sets postage, total follows (${[o2.post_size, o2.post_fee, o2.total]})`);
  check(!(await k.isVisible('.post-warn')), 'warning goes once postage is set');
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
