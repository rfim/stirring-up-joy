const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
for (const [n, opts] of [['phone', { ...devices['Pixel 7'] }], ['desktop', { viewport: { width: 1366, height: 900 } }]]) {
  const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}"); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', r => r.abort());
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=cust&orders=1'); await p.waitForTimeout(800);
  console.log(n, 'header btn:', (await p.textContent('.joybtn')).replace(/\s+/g, ' ').trim(), 'sign out in header:', await p.isVisible('#acct [data-act=signout]'));
  await p.click('.joybtn'); await p.waitForTimeout(500);
  console.log(' panel:', await p.isVisible('.dr-panel'), 'orders', await p.locator('.dr-order').count(), 'apk', await p.isVisible('.dr-app a'));
  await p.screenshot({ path: OUT + `/panel-${n}.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); console.log(' esc closes:', !(await p.isVisible('.dr-panel')));
  await p.click('.joybtn'); await p.waitForTimeout(300); await p.click('.dr-order >> nth=0'); await p.waitForTimeout(400);
  console.log(' order tap -> tab', await p.evaluate(() => document.querySelector('#tabs [aria-selected=true]').textContent.trim()), 'panel closed', !(await p.isVisible('.dr-panel')));
}
console.log('errors', errs); await b.close(); })();
