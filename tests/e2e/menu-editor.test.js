// Menu & batch: folding sections, compact dish list, pick-up rows, checks before publishing.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  async function open(ctxOpts) { const ctx = await b.newContext(ctxOpts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1');}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.route('**/fonts.googleapis.com/**', r => r.abort());
    await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(1200);
    await p.click('[data-act=view][data-v=kitchen]'); await p.click('#tabs [data-v=menu]'); await p.waitForTimeout(500); return p; }
  const p = await open({ ...devices['iPhone 13'], colorScheme: 'light' });
  const n = await p.locator('.dish-row').count();
  check(n > 3 && await p.locator('[data-k=prep]').count() === 0, `dishes listed compactly (${n}), no editor open`);
  check(await p.isVisible('.me-ok') || await p.isVisible('.me-check'), 'checks shown at the top');
  check(!(await p.isVisible('#d-title')), 'This batch folded by default');
  await p.screenshot({ path: OUT + '/menu-editor-list.png', fullPage: true });

  // Search filters the list without a redraw (focus stays)
  await p.fill('#me-q', 'batagor'); await p.waitForTimeout(150);
  const shown = await p.$$eval('.dish-row', (r) => r.filter((x) => !x.hidden).length);
  check(shown === 1 && await p.evaluate(() => document.activeElement.id) === 'me-q', `search shows 1 dish (${shown}) and keeps focus`);
  await p.fill('#me-q', '');

  // Tap a dish: labelled editor; clear its price -> check flags it, Fix jumps back
  await p.click('.dish-row[data-i="0"] [data-act=me-dish]'); await p.waitForTimeout(200);
  check(await p.isVisible('#m-name-0') && await p.isVisible('#m-fr-0'), 'dish editor opens with labelled fields');
  await p.fill('#m-price-0', '0'); await p.waitForTimeout(150);
  check(/no price/.test(await p.textContent('#me-checks')), 'check flags a dish with no price');
  check((await p.textContent('.dish-row[data-i="0"] .dr-price')) === 'No price', 'row updates while typing');
  await p.click('.dish-row[data-i="0"] [data-act=me-dish]'); await p.click('#me-checks [data-act=me-fix][data-i="0"]'); await p.waitForTimeout(250);
  check(await p.evaluate(() => document.activeElement.id) === 'm-price-0', 'Fix opens the dish on its price');
  await p.fill('#m-price-0', '7');

  // Duplicate and move
  const name0 = await p.inputValue('#m-name-0');
  await p.click('[data-act=me-dup][data-i="0"]'); await p.waitForTimeout(200);
  check((await p.inputValue('#m-name-1')) === name0 + ' (copy)', 'duplicate inserts a copy below, open to rename');
  await p.click('[data-act=me-move][data-i="1"][data-v="-1"]'); await p.waitForTimeout(150);
  check((await p.textContent('.dish-row[data-i="0"] .dr-name')) === name0 + ' (copy)', 'move up swaps dishes');

  // Pick-up points as rows
  await p.click('[data-act=me-sec][data-v=pickups]'); await p.waitForTimeout(150);
  const rows = await p.locator('.pk-row').count();
  await p.click('[data-act=pk-add]'); await p.waitForTimeout(150);
  await p.fill(`[data-pk="${rows}"][data-pf=label]`, 'Canary Wharf'); await p.fill(`[data-pk="${rows}"][data-pf=when]`, 'Sat 7 Nov, 1–2 pm');
  await p.screenshot({ path: OUT + '/menu-editor-open.png', fullPage: true });

  // Save: the new pick-up point and the copy are published
  await p.click('[data-act=form-save]'); await p.waitForTimeout(800);
  const cfg = await p.evaluate(() => window.__db.menu_config[0].data);
  check(cfg.pickups.some((x) => x.label === 'Canary Wharf' && /Sat 7 Nov/.test(x.when)), 'pick-up point saved with its time');
  check(cfg.menu[0].name === name0 + ' (copy)' && cfg.menu.length === n + 1, 'copy saved first');

  // Remove a pick-up point
  await p.click('[data-act=pk-del][data-i="0"]'); await p.waitForTimeout(150);
  check(await p.locator('.pk-row').count() === rows, 'pick-up row removed');

  // Publishing with a serious problem asks first
  await p.click('[data-act=me-dish][data-i="2"]'); await p.waitForTimeout(150); await p.fill('#m-name-2', '');
  let asked = ''; p.once('dialog', async (d) => { asked = d.message(); await d.dismiss(); });
  await p.click('[data-act=form-save]'); await p.waitForTimeout(500);
  check(/Before you publish/.test(asked) && /no name/.test(asked), 'saving with a serious problem asks first');
  check(await p.isVisible('#savebar'), 'cancelled publish keeps the changes');

  // Desktop, dark
  const d = await open({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await d.click('[data-act=me-dish][data-i="1"]'); await d.waitForTimeout(200);
  await d.screenshot({ path: OUT + '/menu-editor-desktop-dark.png', fullPage: true });
  const over = await d.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, 'no sideways scroll on desktop');
  check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no sideways scroll on phone');
  console.log('errors', errs); if (errs.length || fails) process.exitCode = 1; await b.close(); })();
