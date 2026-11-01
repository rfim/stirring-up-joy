// Posting: the customer picks a box size and pays its postage straight away; "Not sure" leaves it to the kitchen.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  for (const [n, opts] of [['phone', { ...devices['iPhone 13'] }], ['desktop-dark', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }]]) {
    const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
    await p.goto('http://localhost:8765/?as=cust'); await p.waitForTimeout(1100);
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(500);
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=qty][data-id=pempek][data-d="1"]');
    await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(300);
    check(await p.isChecked('#f-psize-tbc'), `${n}: "Not sure" is picked until they choose`);
    await p.click('label.bx:has(#f-psize-medium)'); await p.waitForTimeout(300);
    const sum = (await p.locator('#checkout .sum').innerText()).replace(/\s+/g, ' ');
    check(/Postage \(medium box\) £5/.test(sum) && /Total £23/.test(sum) && !/before postage/.test(sum), `${n}: medium box adds £5 to the total (${sum.slice(-45)})`);
    check(!/\+ postage/.test(await p.textContent('#checkout [data-act=place]')), `${n}: Place button has no "+ postage"`);
    await p.fill('#f-a1', '1 Brick Lane'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'E1 6PU');
    await p.locator('.box-pick').scrollIntoViewIfNeeded(); await p.locator('#checkout').screenshot({ path: `${OUT}/box-size-${n}.png` });
    await p.click('[data-act=place]'); await p.waitForTimeout(700);
    const o = await p.evaluate(() => window.__db.orders.find((x) => x.fulfilment === 'post'));
    check(o && o.post_size === 'medium' && o.post_fee === 5 && o.total === 23, `${n}: saved medium, £5, total £23 (${o && [o.post_size, o.post_fee, o.total]})`);
    check(!/Hold on before paying/.test(await p.textContent('#main')), `${n}: they can pay straight away`);
    await ctx.close();
  }
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
