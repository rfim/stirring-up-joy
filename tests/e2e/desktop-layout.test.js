const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(opts, q) { const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(1300); return p; }
let p = await open({ viewport: { width: 1552, height: 955 } }, 'as=cust&orders=1');
for (let i = 0; i < 3; i++) await p.click('.pop-add >> nth=0'); await p.click('.pop-add >> nth=1'); await p.waitForTimeout(500);
const r = await p.$eval('#cartbar', e => { const x = e.getBoundingClientRect(); return [getComputedStyle(e).display, Math.round(x.top), Math.round(x.width)]; });
const t = await p.$eval('#tabs', e => { const x = e.getBoundingClientRect(); return [Math.round(x.top), Math.round(x.width)]; });
console.log('desktop home: cartbar', r, 'tabs dock', t, 'labels', await p.$$eval('#tabs button', bs => bs.filter(b => getComputedStyle(b).display !== 'none').map(b => b.innerText.replace(/\s+/g, ' ').trim())));
await p.screenshot({ path: OUT + '/desk2-home.png' });
await p.click('#cartbar [data-act=goto-checkout]'); await p.waitForTimeout(900);
console.log('checkout -> tab', await p.evaluate(() => document.querySelector('#tabs [aria-selected=true]').dataset.v), 'checkout visible', await p.$eval('#checkout', e => { const x = e.getBoundingClientRect(); return x.top < innerHeight && x.bottom > 0; }));
await p.screenshot({ path: OUT + '/desk2-order.png' });
await p.click('#tabs [data-v=vote]'); await p.waitForTimeout(700); console.log('vote tab ok', await p.evaluate(() => document.querySelector('#tabs [aria-selected=true]').dataset.v));
await p.click('#tabs [data-v=home]'); await p.waitForTimeout(500);
await p.click('.ht-batch'); await p.waitForTimeout(500); console.log('Order this batch ->', await p.evaluate(() => document.querySelector('#tabs [aria-selected=true]').dataset.v));
// phone regression
p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
await p.click('.pop-add >> nth=0'); await p.waitForTimeout(400);
await p.screenshot({ path: OUT + '/desk2-phone.png' });
console.log('phone: fab', await p.isVisible('.tab-order .fab'), 'cartbar', await p.isVisible('#cartbar'));
// kitchen desktop still top tabs
p = await open({ viewport: { width: 1400, height: 900 } }, 'as=admin&orders=1');
await p.evaluate(() => { localStorage.setItem('suj.kuntil', String(Date.now() + 9e5)); localStorage.setItem('suj.kuid', 'admin-1'); }); await p.reload(); await p.waitForTimeout(1200);
await p.click('[data-act=view][data-v=kitchen]'); await p.waitForTimeout(500);
console.log('kitchen tabs top:', await p.$eval('#tabs', e => Math.round(e.getBoundingClientRect().top)));
console.log('errors', errs); await b.close(); })();
