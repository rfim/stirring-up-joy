// The Maheera tab with Kenduri's shared <maheera-panel> v3: kitchen only, Stir's own look ("Joy Kitchen", sambal)
// from the settings in the bundle, Maheera's own type from the vendored font kit, no Busy hours for a pre-order
// kitchen, still under reduced motion, the font kit linked only once the Maheera tab opens (never for customers), gone on log out, and the older view when the shared function isn't deployed yet.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const bundle = fs.readFileSync(__dirname + '/maheera-bundle.json', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(init = '', opts = devices['iPhone 13']) {
  const ctx = await b.newContext(opts);
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}window.__mhBundle=" + bundle + ";" + init);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(900);
  await p.click('[data-act=view][data-v=kitchen]'); await p.waitForTimeout(300);
  return p;
}
// The vendored file is the released one: its hash matches the SRI in the README (rfim/maheera docs/embed.md).
{ const sri = 'sha384-' + require('crypto').createHash('sha384').update(fs.readFileSync(__dirname + '/../../vendor/maheera-panel.js')).digest('base64');
  const readme = (fs.readFileSync(__dirname + '/../../README.md', 'utf8').match(/sha384-[A-Za-z0-9+/=]+/) || [])[0];
  console.log('vendored panel SRI:', sri, '| matches README:', sri === readme); }
const shadow = (p, sel) => p.evaluate((s) => [...(document.querySelector('maheera-panel')?.shadowRoot?.querySelectorAll(s) || [])].map((e) => e.textContent.trim()), sel);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);

const fontLinks = (p) => p.evaluate(() => document.querySelectorAll('link[href*="vendor/maheera-fonts/fonts.css"]').length);
// 0. A customer never loads the Maheera font kit.
{ const ctx = await b.newContext(devices['iPhone 13']);
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}");
  const c = await ctx.newPage(); c.on('pageerror', (e) => errs.push(e.message)); const fontReqs = [];
  c.on('request', (r) => { if (r.url().includes('maheera-fonts')) fontReqs.push(r.url()); });
  await c.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await c.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await c.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await c.goto('http://localhost:8765/?as=cust&orders=1'); await c.waitForTimeout(1200);
  console.log('customer: font kit links', await fontLinks(c), '| font kit requests', fontReqs.length); await ctx.close(); }

// 1. Phone: the panel, with Stir's own name and colour from its settings in Maheera.
let p = await open("window.__mhp='ok'");
console.log('kitchen before the Maheera tab: font kit links', await fontLinks(p));
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(1200);
console.log('panel shown:', await p.locator('#mh-slot maheera-panel').count(), '| state:', await p.evaluate(() => document.querySelector('maheera-panel').state));
console.log('called:', JSON.stringify(await p.evaluate(() => window.__mhpCalls)), '| old function called:', await p.evaluate(() => (window.__mhCalls || []).length));
console.log('header name:', (await shadow(p, '.name, .title, h2')).slice(0, 1).join(''), '| tabs:', (await shadow(p, '[role=tab]')).join(' | '));
console.log('accent (light):', await p.evaluate(() => document.querySelector('maheera-panel').theme?.light?.accent || JSON.stringify(document.querySelector('maheera-panel').theme).slice(0, 80)));
console.log('phone scrolls sideways:', await wide(p));
console.log('press and pill easing in the panel (no overshoot):', await p.evaluate(() => { const r = document.querySelector('maheera-panel').shadowRoot.querySelector('.mh'); return r ? getComputedStyle(r).getPropertyValue('--mh-ease-settle').trim() : 'no .mh'; }));
console.log('panel version:', await p.evaluate(() => window.MaheeraPanel && window.MaheeraPanel.version), '| busy hours shown (heatmap is [] for Stir):', (await shadow(p, '.mh-terraces')).length);
// The font kit is linked in the page (an @font-face inside the shadow root would not apply) and the panel's text uses it.
console.log('font kit links after the Maheera tab opens:', await fontLinks(p), '| in <head>:', await p.evaluate(() => !!document.head.querySelector('link[href*="vendor/maheera-fonts/fonts.css"]')), '| Inter loaded:', await p.evaluate(async () => { await document.fonts.ready; await document.fonts.load('14px Inter'); return document.fonts.check('14px Inter') && [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Inter' && f.status === 'loaded'); }),
  '| panel text in:', await p.evaluate(() => { const r = document.querySelector('maheera-panel').shadowRoot; const t = r.querySelector('[role=tab]') || r.firstElementChild; return getComputedStyle(t).fontFamily.split(',')[0]; }));
await p.waitForTimeout(1200);
await p.screenshot({ path: OUT + '/maheera-panel-390.png', fullPage: true });
// A redraw of the kitchen keeps the same panel (no reload); leaving and coming back within 5 minutes doesn't ask again.
await p.click('#tabs [data-v=recap]'); await p.waitForTimeout(300); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(400);
console.log('font kit links after leaving and coming back:', await fontLinks(p));
console.log('calls after coming back:', await p.evaluate(() => window.__mhpCalls.length), '| still ready:', await p.evaluate(() => document.querySelector('maheera-panel')?.state));
// 2. Log out of the kitchen: the panel and its data go.
await p.click('[data-act=klock]'); await p.waitForTimeout(500);
console.log('after log out: view', await p.evaluate(() => document.body.dataset.view), '| panels left:', await p.locator('maheera-panel').count());

// 3. The function says no (not an admin): the panel's own "no access" state.
p = await open('window.__mhp=403');
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(900);
console.log('403: state', await p.evaluate(() => document.querySelector('maheera-panel')?.state), '| message:', (await shadow(p, '[role=alert], .error h3, .error b')).slice(0, 1).join(''));

// 4. Shared function not deployed yet (404): the older Maheera view, read through `maheera`.
p = await open('');
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(900);
console.log('404 fallback: panels', await p.locator('maheera-panel').count(), '| old sections', await p.locator('.mh-sec').count(), '| old function called:', await p.evaluate(() => (window.__mhCalls || []).length));

// 5. Locked while the panel is still loading: the late reply is dropped.
p = await open("window.__mhp='ok';window.__mhDelay=2500");
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(200);
await p.click('[data-act=klock]'); await p.waitForTimeout(2800);
console.log('late reply after lock: view', await p.evaluate(() => document.body.dataset.view), '| panels:', await p.locator('maheera-panel').count());

// 6. Reduced motion: the panel's v3 motion (rising sections, drawn charts, sliding tab pill) stays still.
p = await open("window.__mhp='ok'", { ...devices['iPhone 13'], reducedMotion: 'reduce' });
await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]'));
let moving = 0; // the most animations running at once while it arrives (about 28 without reduced motion)
for (let i = 0; i < 8; i++) { await p.waitForTimeout(150); moving = Math.max(moving, await p.evaluate(() => document.querySelector('maheera-panel')?.shadowRoot?.getAnimations().filter((a) => a.playState === 'running').length || 0)); }
console.log('reduced motion: state', await p.evaluate(() => document.querySelector('maheera-panel')?.state), '| most animations running in the panel:', moving);

// 7. Desktop, light and dark.
for (const scheme of ['light', 'dark']) {
  p = await open("window.__mhp='ok'", { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(2400);
  console.log(`desktop ${scheme}: state`, await p.evaluate(() => document.querySelector('maheera-panel')?.state), '| sideways scroll', await wide(p));
  await p.screenshot({ path: OUT + `/maheera-panel-1440-${scheme}.png`, fullPage: true });
}
p = await open("window.__mhp='ok'", { ...devices['iPhone 13'], colorScheme: 'dark' }); await p.click('#mhbtn').then(() => p.click('[data-act=ktab-sub][data-v=maheera]')); await p.waitForTimeout(2400);
await p.screenshot({ path: OUT + '/maheera-panel-390-dark.png', fullPage: true });
console.log('errors', errs); await b.close(); })();
