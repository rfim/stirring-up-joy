// One dish, some fresh and some frozen: the dish card's two steppers make it two lines in the bag and the order.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const mock = base + ";(() => { const m = window.__db.menu_config[0].data.menu.find((x) => x.id === 'pempek'); m.frozenPrice = 9; })();";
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
    await p.click('[data-act=qty][data-id=pempek][data-d="1"]'); await p.waitForTimeout(150);
    check(await p.isVisible('.frz-split'), `${n}: adding a dish shows Fresh and Frozen counts`);
    await p.click('[data-act=frzq][data-id=pempek][data-k=frozen][data-d="1"]'); await p.waitForTimeout(200);
    const outs = await p.$$eval('.frz-split output', (o) => o.map((x) => x.textContent));
    check(outs.join('/') === '1/1' && (await p.$eval('[data-act=qty][data-id=pempek] + output, .step output', (o) => o.textContent)) !== '', `${n}: 1 fresh, 1 frozen on the card (${outs.join('/')})`);
    const sum = (await p.locator('#checkout .sum').innerText()).replace(/\s+/g, ' ');
    check(/1× Pempek Fresh £10/.test(sum) && /1× Pempek ❄ Frozen £9/.test(sum) && /Total £19/.test(sum), `${n}: two lines in the bag, frozen at its own price (${sum.slice(0, 90)})`);
    await p.locator('.dish:has(.frz-split)').first().screenshot({ path: `${OUT}/split-${n}.png` });
    // Main − takes a fresh one first
    await p.click('[data-act=qty][data-id=pempek][data-d="-1"]'); await p.waitForTimeout(150);
    check((await p.$$eval('.frz-split output', (o) => o.map((x) => x.textContent))).join('/') === '0/1', `${n}: the main − removes a fresh one first`);
    await p.click('[data-act=frzq][data-id=pempek][data-k=fresh][data-d="1"]'); await p.waitForTimeout(150);
    await p.click('[data-act=place]'); await p.waitForTimeout(700);
    const o = await p.evaluate(() => window.__db.orders.at(-1));
    check(o && o.lines.length === 2 && o.lines.some((l) => l.id === 'pempek' && !l.frozen && l.qty === 1) && o.lines.some((l) => l.id === 'pempek' && l.frozen && l.qty === 1 && l.price === 9) && o.total === 19, `${n}: saved as two lines, total £19`);
    await ctx.close();
  }
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
