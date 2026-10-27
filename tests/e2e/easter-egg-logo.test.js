const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open() { const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}"); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', r => r.abort());
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=cust'); await p.waitForTimeout(800); return p; }
let p = await open(); const bx = await p.locator('img.logo').boundingBox(); const x = bx.x + bx.width / 2, y = bx.y + bx.height / 2;
const cdp = await p.context().newCDPSession(p);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
await p.waitForTimeout(1100);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await p.waitForTimeout(300);
console.log('touch long-press opens pad:', await p.isVisible('.pin-card'));
p = await open();
for (let i = 0; i < 5; i++) { await p.touchscreen.tap(x, y); await p.waitForTimeout(120); }
await p.waitForTimeout(300); console.log('5 taps open pad:', await p.isVisible('.pin-card'));
for (const d of '135790') await p.click(`[data-act=pin-key][data-v="${d}"]`);
await p.waitForTimeout(500); console.log('PIN -> kitchen:', await p.evaluate(() => document.body.dataset.view));
p = await open(); for (let i = 0; i < 3; i++) { await p.touchscreen.tap(x, y); await p.waitForTimeout(120); } await p.waitForTimeout(200);
console.log('3 taps do nothing:', !(await p.isVisible('.pin-card')));
console.log('errors', errs); await b.close(); })();
