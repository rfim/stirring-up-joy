const { chromium } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(q) { const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}"); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', r => r.abort());
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(800); return p; }
let p = await open('as=cust');
await p.keyboard.type('open sesame', { delay: 40 }); await p.waitForTimeout(300);
console.log('typed open sesame -> pad:', await p.isVisible('.pin-card'));
await p.keyboard.type('135790', { delay: 60 }); await p.waitForTimeout(500);
console.log('PIN typed -> view:', await p.evaluate(() => document.body.dataset.view));
p = await open('as=cust'); await p.click('#tabs [data-v=order]'); await p.click('[data-act=qty][data-id=siomay][data-d="1"] >> nth=0'); await p.waitForTimeout(200);
await p.click('#f-note'); await p.keyboard.type('open sesame please', { delay: 20 }); await p.waitForTimeout(300);
console.log('typing in a form field does not open:', !(await p.isVisible('.pin-card')));
console.log('errors', errs); await b.close(); })();
