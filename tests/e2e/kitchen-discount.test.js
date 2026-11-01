// No automatic deal by default; the kitchen can give a discount (with a reason) at its own checkout.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  const open = async (url, extra = '') => {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.addInitScript(`try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}`);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: base + extra }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
    await p.goto(url); await p.waitForTimeout(1200); return p;
  };
  // 1. A batch with no deal set: no meter, no discount line.
  const c = await open('http://localhost:8765/?as=cust', ';delete window.__db.menu_config[0].data.deal;');
  await c.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await c.waitForTimeout(500);
  for (let i = 0; i < 3; i++) await c.click('[data-act=qty][data-id=siomay][data-d="1"]');
  await c.waitForTimeout(300);
  check(!(await c.isVisible('.deal-meter')) && !/off/.test(await c.locator('#checkout .sum').innerText()), 'no deal by default: no meter, nothing off');

  // 2. The kitchen's checkout: discount needs a reason, then it comes off and is saved on the order.
  const p = await open('http://localhost:8765/?as=admin', ';delete window.__db.menu_config[0].data.deal;');
  await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
  for (const id of ['siomay', 'batagor']) await p.click(`[data-act=qty][data-id=${id}][data-d="1"]`);
  await p.fill('#f-cname', 'Ayu'); await p.fill('#f-cphone', '+44 7700 900222'); await p.check('#f-calgasked');
  await p.fill('#f-cdisc', '3'); await p.waitForTimeout(150);
  const sum = (await p.locator('#checkout .sum').innerText()).replace(/\s+/g, ' ');
  check(/Kitchen discount −£3/.test(sum) && /Total £13/.test(sum), `discount shows in the bag as you type (${sum.slice(-50)})`);
  check(/· £13$/.test((await p.textContent('#checkout [data-act=place]')).trim()) && (await p.textContent('#cartbar .cb b')) === '£13', 'place button and cart pill show the discounted total');
  const n0 = await p.evaluate(() => window.__db.orders.length);
  await p.click('[data-act=place]'); await p.waitForTimeout(400);
  check(await p.evaluate((n) => window.__db.orders.length === n, n0) && await p.evaluate(() => document.activeElement.id) === 'f-cdiscwhy', 'no reason -> not placed, reason field focused');
  await p.fill('#f-cdiscwhy', 'Regular'); await p.waitForTimeout(100);
  await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-discount.png` });
  await p.click('[data-act=place]'); await p.waitForTimeout(700);
  const o = await p.evaluate(() => window.__db.orders.at(-1));
  check(o.adjust === -3 && o.adjust_reason === 'Regular' && o.total === 13, `saved: adjust ${o.adjust}, "${o.adjust_reason}", total ${o.total}`);
  check(!(await p.isVisible('#f-cdisc')) || (await p.inputValue('#f-cdisc')) === '', 'discount cleared after placing');
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
