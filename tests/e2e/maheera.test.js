const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(init = '', opts = {}) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], ...opts });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}" + init);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(900);
  await p.click('[data-act=view][data-v=kitchen]'); await p.waitForTimeout(300);
  return p;
}
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);

// 1. Phone: the tab sits in the kitchen bar, shows loading, then the four sections.
let p = await open('window.__mhDelay=900');
console.log('kitchen tabs:', (await p.locator('#tabs button .short').allTextContents()).join(', '));
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(200);
await p.click('[data-act=ktab-sub][data-v=insights]'); await p.waitForTimeout(300);
console.log('insights inside Maheera:', await p.locator('[data-act=ktab-sub][data-v=insights][aria-selected=true]').count(), '| Maheera button lit:', await p.getAttribute('#mhbtn', 'aria-pressed'), '| bottom tabs:', await p.$$eval('#tabs button', (b) => b.map((x) => x.dataset.v).join(',')), '| icon only:', (await p.textContent('#mhbtn')).trim() === '', '| glowing:', await p.$eval('#mhbtn .mh-mark', (e) => getComputedStyle(e).filter.includes('drop-shadow')), '| top right:', await p.$eval('#mhbtn', (e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth - 60 && r.top < 80; }));
await p.screenshot({ path: OUT + '/kitchen-tabs-insights.png' });
await p.click('[data-act=ktab-sub][data-v=maheera]'); await p.waitForTimeout(200);
console.log('loading shown:', await p.isVisible('.skel'), '| refresh disabled while loading:', await p.isDisabled('[data-act=mh-refresh]'));
await p.waitForTimeout(1200);
console.log('called function:', JSON.stringify(await p.evaluate(() => window.__mhCalls)));
console.log('sections:', (await p.locator('.mh-sec h3').allTextContents()).join(' | '));
console.log('shopping rows:', (await p.locator('#mh-batch tbody tr').allTextContents()).map((t) => t.replace(/\s+/g, ' ')).join(' / '));
console.log('stock, low first:', (await p.locator('#mh-stock .mh-row b').allTextContents()).join(', '), '| low pills:', await p.locator('#mh-stock .pill.low').count());
console.log('dish margins:', (await p.locator('#mh-dish tbody tr').allTextContents()).map((t) => t.replace(/\s+/g, ' ')).join(' / '));
console.log('payments:', (await p.locator('#mh-pay .mh-row').allTextContents()).map((t) => t.replace(/\s+/g, ' ')).join(' / '));
console.log('phone scrolls sideways:', await wide(p), '| bar fits 5 tabs:', await p.evaluate(() => [...document.querySelectorAll('#tabs button')].every((x) => x.getBoundingClientRect().right <= innerWidth)));
await p.screenshot({ path: OUT + '/maheera-phone.png', fullPage: true });
// Switching away and back within 5 minutes reuses what came back; Refresh asks again.
await p.click('#tabs [data-v=recap]'); await p.waitForTimeout(300); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(300);
console.log('calls after coming back:', await p.evaluate(() => window.__mhCalls.length));
await p.click('[data-act=mh-refresh]'); await p.waitForTimeout(1300);
console.log('calls after Refresh:', await p.evaluate(() => window.__mhCalls.length), '| still showing data:', await p.locator('.mh-sec').count());
// 2. Log out of the kitchen: the Maheera data goes with it.
await p.click('[data-act=klock]'); await p.waitForTimeout(500);
console.log('after log out: view', await p.evaluate(() => document.body.dataset.view), '| Maheera rows left in page:', await p.locator('.mh-sec').count());

// 3. Maheera has no Stir data yet: clear empty states.
p = await open("window.__mh='empty'");
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(700);
console.log('empty states:', (await p.locator('.mh-sec .empty b').allTextContents()).join(' | '));
await p.screenshot({ path: OUT + '/maheera-empty.png', fullPage: true });

// 4. Maheera unreachable, then setup missing, then not allowed: friendly errors, Try again works.
p = await open('window.__mh=502');
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(700);
console.log('502:', (await p.textContent('.mh-err b')), '| try again button:', await p.isVisible('.mh-err [data-act=mh-refresh]'));
await p.screenshot({ path: OUT + '/maheera-error.png' });
await p.evaluate(() => { window.__mh = undefined; }); await p.click('.mh-err [data-act=mh-refresh]'); await p.waitForTimeout(700);
console.log('after Try again: sections', await p.locator('.mh-sec').count());
await p.evaluate(() => { window.__mh = 502; }); await p.click('[data-act=mh-refresh]'); await p.waitForTimeout(700);
console.log('refresh fails with data on screen: note', await p.textContent('.hint.warn'), '| data kept:', await p.locator('.mh-sec').count());
p = await open('window.__mh=503'); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(700); console.log('503:', await p.textContent('.mh-err b'));
p = await open('window.__mh=403'); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(700); console.log('403:', await p.textContent('.mh-err b'));

// 5. Idle lock while Maheera is still answering: the late reply is dropped, nothing reappears.
p = await open('window.__mhDelay=3000');
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(200);
await p.click('[data-act=klock]'); await p.waitForTimeout(3500);
console.log('late reply after lock: view', await p.evaluate(() => document.body.dataset.view), '| Maheera shown:', await p.locator('.mh-sec, .mh-head').count());

// 6. Desktop and dark mode.
p = await open('', { ...devices['Desktop Chrome'], viewport: { width: 1552, height: 955 }, colorScheme: 'dark', isMobile: false, hasTouch: false });
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(800);
console.log('desktop: sections', await p.locator('.mh-sec').count(), '| sideways scroll', await wide(p));
await p.screenshot({ path: OUT + '/maheera-desktop-dark.png', fullPage: true });
p = await open('', { colorScheme: 'dark' }); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(800);
await p.screenshot({ path: OUT + '/maheera-phone-dark.png', fullPage: true });
console.log('errors', errs); await b.close(); })();
