// Ratings and "Cook next?" votes save once, show they're saved, can be changed and survive a reload.
// Star taps and vote chips repaint in place (no page rebuild); a double tap on Send stores one rating;
// changing a rating updates it; before the database allows changes, the customer is told plainly.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=cust&orders=1'); await p.waitForTimeout(1000);
  const card = async () => { await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(500); await p.click('[data-act=seg][data-v=past]'); await p.waitForTimeout(300); };
  await card();
  // --- rating: stars repaint in place
  await p.evaluate(() => { window.__mark = document.querySelector('.rate-form'); });
  await p.click('.rate-form >> nth=0 >> [data-act=star][data-k="_"][data-n="4"]'); await p.waitForTimeout(150);
  const inPlace = await p.evaluate(() => ({ same: window.__mark === document.querySelector('.rate-form'), on: document.querySelectorAll('.rate-form [data-k="_"].on').length, send: !document.querySelector('.rate-form [data-act=rate]').disabled, bar: !document.querySelector('#savebar').hidden }));
  console.log('stars in place:', JSON.stringify(inPlace));
  if (!inPlace.same || inPlace.on !== 4 || !inPlace.send) errs.push('stars not painted in place');
  // --- double tap on Send while the request is slow: one rating
  await p.evaluate(() => { window.__slowRate = 400; });
  const oid = await p.getAttribute('.rate-form [data-act=rate]', 'data-id');
  await p.evaluate(() => { const s = document.querySelector('.rate-form [data-act=rate]'); s.click(); s.click(); });
  await p.waitForTimeout(250); const busy = await p.evaluate(() => document.querySelector('[data-act=rate]')?.disabled ?? 'gone');
  await p.waitForTimeout(900);
  const saved = await p.evaluate((id) => ({ rows: window.__db.ratings.filter((r) => r.order_id === id).length, toast: document.querySelector('#toast').textContent, shown: document.querySelector('.rated')?.innerText.replace(/\s+/g, ' ') }), oid);
  console.log('double tap -> button disabled while saving:', busy, '| rows', saved.rows, '|', saved.toast, '| shown:', saved.shown);
  if (saved.rows !== 1 || !/Rating saved/.test(saved.shown || '')) errs.push('rating not saved once');
  // --- a saved rating shows after a visit (the fake database starts fresh on each load, so ?rated=1 seeds one), then change it
  await p.goto('http://localhost:8765/?as=cust&orders=1&rated=1'); await p.waitForTimeout(1000); await card();
  console.log('saved rating on a later visit:', await p.evaluate(() => document.querySelector('.rated')?.innerText.replace(/\s+/g, ' ')));
  await p.click('[data-act=rate-edit] >> nth=0'); await p.waitForTimeout(300);
  const ed = await p.evaluate(() => ({ title: document.querySelector('.rate-form b').textContent, on: document.querySelectorAll('.rate-form [data-k="_"].on').length, saveOff: document.querySelector('.rate-form [data-act=rate]').disabled, bar: !document.querySelector('#savebar').hidden }));
  console.log('change form:', JSON.stringify(ed), '(save off until something changes, no save bar)');
  if (!ed.saveOff || ed.bar) errs.push('unchanged edit counts as unsaved');
  await p.click('.rate-form [data-act=star][data-k="_"][data-n="2"]'); await p.fill('.rate-form [data-rc]', 'Bit salty this time.'); await p.waitForTimeout(350);
  // reload mid-edit: the draft comes back
  await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(1000); await card();
  const back = await p.evaluate(() => ({ form: !!document.querySelector('.rate-form'), text: document.querySelector('.rate-form [data-rc]')?.value, on: document.querySelectorAll('.rate-form [data-k="_"].on').length }));
  console.log('edit draft after reload:', JSON.stringify(back));
  await p.click('.rate-form [data-act=rate]'); await p.waitForTimeout(900);
  const rid = await p.evaluate(() => window.__db.ratings[0].order_id);
  const changed = await p.evaluate((id) => ({ db: window.__db.ratings.filter((r) => r.order_id === id).map((r) => [r.stars, r.comment]), toast: document.querySelector('#toast').textContent }), rid);
  console.log('changed:', JSON.stringify(changed));
  if (changed.db.length !== 1 || changed.db[0][0] !== 2) errs.push('rating not changed');
  // before the database allows changes
  await p.evaluate(() => { window.__noRateEdit = 1; });
  await p.click('[data-act=rate-edit] >> nth=0'); await p.click('.rate-form [data-act=star][data-k="_"][data-n="5"]'); await p.click('.rate-form [data-act=rate]'); await p.waitForTimeout(800);
  const locked = await p.evaluate((id) => ({ toast: document.querySelector('#toast').textContent, stars: window.__db.ratings.find((r) => r.order_id === id).stars, form: !!document.querySelector('.rate-form [data-act=rate-cancel]') }), rid);
  console.log('change not allowed yet:', JSON.stringify(locked));
  if (locked.stars !== 2) errs.push('locked rating changed');
  // --- votes: chips repaint in place, state line, save once, survive reload
  await p.evaluate(() => document.querySelector('#tabs [data-v=vote]').click()); await p.waitForTimeout(700);
  const v0 = await p.evaluate(() => ({ state: document.querySelector('#w-state').textContent, saveOff: document.querySelector('[data-act=save-wish]').disabled }));
  await p.evaluate(() => { window.__mark = document.querySelector('.wishes'); });
  const pick = await p.evaluate(() => [...document.querySelectorAll('.wish[aria-pressed=false]')][0].dataset.v);
  await p.click(`.wish[data-v="${pick}"]`); await p.waitForTimeout(400);
  const v1 = await p.evaluate(() => ({ same: window.__mark === document.querySelector('.wishes'), count: document.querySelector('#w-count').textContent, state: document.querySelector('#w-state').textContent, saveOff: document.querySelector('[data-act=save-wish]').disabled, dot: document.querySelector('#tabs [data-v=vote]').classList.contains('unsaved') }));
  console.log('votes start:', JSON.stringify(v0), '| after a pick:', JSON.stringify(v1));
  if (!v1.same || v1.saveOff || !/Not saved/.test(v1.state)) errs.push('vote chip not painted in place');
  await p.reload(); await p.waitForTimeout(1000); await p.evaluate(() => document.querySelector('#tabs [data-v=vote]').click()); await p.waitForTimeout(600);
  console.log('after reload, pick kept:', await p.getAttribute(`.wish[data-v="${pick}"]`, 'aria-pressed'), '|', await p.textContent('#w-state'));
  await p.evaluate(() => { const s = document.querySelector('[data-act=save-wish]'); s.click(); s.click(); }); await p.waitForTimeout(800);
  const v2 = await p.evaluate((d) => ({ db: window.__db.profiles.find((x) => x.id === 'cust-1').wishes.includes(d), state: document.querySelector('#w-state').textContent, saveOff: document.querySelector('[data-act=save-wish]').disabled, toast: document.querySelector('#toast').textContent }), pick);
  console.log('saved:', JSON.stringify(v2));
  if (!v2.db || !/Saved/.test(v2.state) || !v2.saveOff) errs.push('votes not saved');
  await p.screenshot({ path: `${OUT}/votes-saved.png` });
  console.log('errors', errs); await b.close(); })();
