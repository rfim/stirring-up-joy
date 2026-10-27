const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(q, init = '') { const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');" + init + "}catch(e){}"); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', r => r.abort());
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.clock.install();
  await p.goto('http://localhost:8765/?' + q); await p.clock.runFor(1200); return p; }
const view = (p) => p.evaluate(() => document.body.dataset.view);
// 1. signed out -> Kitchen account via PIN, idle 30 min -> signed out
let p = await open('as=anon');
await p.keyboard.type('opensesame'); await p.clock.runFor(300);
for (const d of '135790') await p.click(`[data-act=pin-key][data-v="${d}"]`); await p.clock.runFor(1200);
console.log('unlocked view:', await view(p), 'timer:', await p.textContent('.kt-t'));
await p.clock.runFor(10 * 60e3); await p.click('#tabs [data-v=orders]'); await p.clock.runFor(1000);
console.log('after 10 min + tap, timer:', await p.textContent('.kt-t'));
await p.clock.runFor(29 * 60e3 + 10e3); console.log('29 min idle: low', await p.$eval('.ktimer', (e) => e.classList.contains('low')), 'toast:', await p.textContent('#toast'));
await p.clock.runFor(60e3); await p.clock.runFor(1500);
console.log('30 min idle: view', await view(p), 'timer gone', !(await p.$('.ktimer')), 'toast:', await p.textContent('#toast'), 'signed out:', await p.evaluate(() => !document.querySelector('.joybtn') && window.__signedOut === 1));
// 2. signed-in admin: no kitchen without PIN; lock button
p = await open('as=admin&orders=1');
console.log('admin without PIN: switch shown', !!(await p.$('[data-act=view][data-v=kitchen]')), 'view', await view(p));
await p.keyboard.type('opensesame'); await p.clock.runFor(300); console.log('pad asks PIN:', await p.isVisible('.pin-keys'));
for (const d of '135790') await p.click(`[data-act=pin-key][data-v="${d}"]`); await p.clock.runFor(1500);
console.log('admin unlocked:', await view(p)); await p.click('[data-act=klock]'); await p.clock.runFor(500);
console.log('log out -> view', await view(p), 'signed out', !(await p.$('.joybtn')) && await p.evaluate(() => window.__signedOut === 1), 'stored unlock cleared', await p.evaluate(() => !localStorage.getItem('suj.kuntil')), 'toast:', await p.textContent('#toast'));
await p.keyboard.type('opensesame'); await p.clock.runFor(300);
console.log('egg after log out -> PIN pad', await p.isVisible('.pin-keys'), 'view', await view(p));
for (const d of '135790') await p.click(`[data-act=pin-key][data-v="${d}"]`); await p.clock.runFor(1500);
console.log('PIN again -> view', await view(p), 'timer', await p.textContent('.kt-t'));
// 3. reload after expiry: stale unlock ignored
p = await open('as=admin&orders=1', "localStorage.setItem('suj.kuntil', String(Date.now()-1000))");
console.log('stale: view', await view(p), 'switch', !!(await p.$('[data-act=view][data-v=kitchen]')));
await p.screenshot({ path: OUT + '/timer.png' });
console.log('errors', errs); await b.close(); })();
