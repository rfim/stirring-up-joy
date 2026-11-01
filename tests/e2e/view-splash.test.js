// Switching between Customer and Kitchen plays a short splash, then the new view; reduced motion skips it.
// Cashier and Chef share one header: Maheera mark at the top right, then the timer, the switch and Instagram.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  const open = async (opts) => {
    const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
    await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(1100); return p;
  };
  for (const [n, opts] of [['phone', { ...devices['iPhone 13'] }], ['phone-dark', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const p = await open(opts);
    await p.click('[data-act=view][data-v=kitchen]'); await p.waitForTimeout(330);
    check(await p.isVisible('#vsplash') && /Dapur/.test(await p.textContent('#vsplash')), `${n}: splash into the kitchen`);
    await p.screenshot({ path: `${OUT}/splash-kitchen-${n}.png` });
    await p.waitForTimeout(700);
    check(!(await p.isVisible('#vsplash')) && await p.evaluate(() => document.body.dataset.view) === 'kitchen', `${n}: splash gone, kitchen showing`);
    const r = await p.$eval('#mhbtn', (e) => { const b = e.getBoundingClientRect(); return [b.right, innerWidth, b.top]; });
    check(r[0] > r[1] - 60 && r[2] < 90, `${n}: Maheera mark at the top right`);
    check(await p.isVisible('#acct .ig'), `${n}: Instagram in the Chef header`);
    const row = () => p.evaluate(() => ['#mhbtn', '#acct .ktimer', '#acct .switch', '#acct .ig'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    const chefRow = await row();
    await p.screenshot({ path: `${OUT}/kitchen-top-${n}.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
    await p.click('[data-act=view][data-v=customer]'); await p.waitForTimeout(330);
    check(/Stirring Up Joy/.test(await p.textContent('#vsplash')), `${n}: splash back to the shop`);
    await p.screenshot({ path: `${OUT}/splash-customer-${n}.png` });
    await p.waitForTimeout(700);
    check(!(await p.isVisible('#vsplash')) && await p.evaluate(() => document.body.dataset.view) === 'customer' && await p.isVisible('#mhbtn'), `${n}: back in Cashier, Maheera mark still there`);
    check(JSON.stringify(await row()) === JSON.stringify(chefRow), `${n}: Cashier header laid out exactly like Chef`);
    await p.screenshot({ path: `${OUT}/cashier-top-${n}.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
    await p.click('#mhbtn'); await p.waitForTimeout(1050);
    check(await p.evaluate(() => document.body.dataset.view) === 'kitchen' && await p.getAttribute('#mhbtn', 'aria-pressed') === 'true' && await p.isVisible('.mh-seg [data-v=insights][aria-selected=true]'), `${n}: Maheera mark in Cashier opens Chef on Insights`);
  }
  const q = await open({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  await q.click('[data-act=view][data-v=kitchen]'); await q.waitForTimeout(80);
  check(!(await q.isVisible('#vsplash')) && await q.evaluate(() => document.body.dataset.view) === 'kitchen', 'reduced motion: no splash, straight in');
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
