// No automatic deal by default; discounts are given only in Chef mode (Edit order), not at the Cashier checkout.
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

  // 2. Discounts are Chef-only: the Cashier checkout has no discount field (Edit order -> price adjustment does it).
  const p = await open('http://localhost:8765/?as=admin', ';delete window.__db.menu_config[0].data.deal;');
  await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
  await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.waitForTimeout(300);
  check(await p.locator('#f-cname').count() === 1 && await p.locator('#f-cdisc').count() === 0, 'Cashier checkout: no discount field');
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
