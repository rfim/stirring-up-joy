// The Joy Card reward is a surprise: customers see "🎁 Surprise", never "free" (Joy Card page, header panel,
// welcome, share card and toasts). The card says how many stamps to go and what earns one; the stamp moment
// plays once (not on a redraw or a reload); "Use it on my next order" ticks the reward and opens the menu.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  const free = (t) => /\bfree\b/i.test(t);
  for (const [n, opts] of [['phone', { ...devices['iPhone 13'] }], ['desktop', { viewport: { width: 1440, height: 950 }, colorScheme: 'dark' }]]) {
    const ctx = await b.newContext(opts);
    // Seen 2 stamps before: the 4 extra collected orders are new, and fill the card.
    await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1'); localStorage.setItem('suj.stamps.cust-1','2')}}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    // 1. Partly filled card (2 of 6): the last stamp is the surprise, the next step is spelt out.
    await p.goto('http://localhost:8765/?as=cust&orders=1'); await p.waitForTimeout(1000);
    await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(900);
    const part = await p.evaluate(() => ({ gift: document.querySelector('.joy .stamp.gift')?.innerText.replace(/\s+/g, ' ').trim(), next: document.querySelector('.joy-next')?.innerText.trim(), main: document.querySelector('#main').innerText }));
    console.log(n, 'gift stamp:', part.gift, '| next step:', part.next.replace(/\s+/g, ' '), '| "free" on page:', free(part.main));
    await p.click('.joybtn'); await p.waitForTimeout(500);
    const dr = await p.evaluate(() => document.querySelector('.dr-joy').innerText.replace(/\s+/g, ' '));
    console.log(' panel:', dr, '| "free":', free(dr));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (free(part.main) || free(dr) || !/surprise/i.test(part.gift || '')) errs.push('free shown or no surprise stamp');
    // 2. Four more collected orders arrive: the card fills. Toast once, the stamps pop once.
    await p.goto('http://localhost:8765/?as=cust&orders=1&stamps=4'); await p.waitForTimeout(400);
    const toast = await p.textContent('#toast'); await p.waitForTimeout(700);
    await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(300);
    const first = await p.evaluate(() => ({ fresh: document.querySelectorAll('.stamp.fresh').length, unlock: !!document.querySelector('.joy .ready.unlock'), ready: document.querySelector('.joy .ready')?.innerText, cta: !!document.querySelector('.joy-next [data-reward]'), main: document.querySelector('#main').innerText }));
    console.log(' toast:', toast, '| first draw: fresh stamps', first.fresh, 'unlock', first.unlock, '| banner:', first.ready, '| CTA', first.cta, '| "free":', free(first.main) || free(toast));
    await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/surprise-${n}.png` });
    await p.click('[data-act=seg][data-v=past]'); await p.waitForTimeout(300);
    const redraw = await p.evaluate(() => ({ fresh: document.querySelectorAll('.stamp.fresh').length, unlock: !!document.querySelector('.joy .ready.unlock') }));
    await p.reload(); await p.waitForTimeout(1000);
    await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(400);
    const reload = await p.evaluate(() => document.querySelectorAll('.stamp.fresh').length);
    console.log(' after a redraw: fresh', redraw.fresh, 'unlock', redraw.unlock, '| after reload: fresh', reload);
    if (!first.fresh || redraw.fresh || redraw.unlock || reload || free(first.main)) errs.push('stamp moment not once');
    // 3. Share my Joy Card: no "free" in the message.
    await p.click('.joybtn'); await p.waitForTimeout(400); await p.click('[data-act=share][data-k=joy]');
    await p.waitForSelector('#sharedlg .share-prev img', { timeout: 15000 });
    const wa = await p.evaluate(() => decodeURIComponent(document.querySelector('#sharedlg .wa').getAttribute('href')));
    await p.locator('#sharedlg .share-dlg').screenshot({ path: `${OUT}/surprise-share-${n}.png` });
    console.log(' share message "free":', free(wa)); if (free(wa)) errs.push('free in share');
    await p.click('#sharedlg [data-sh=close]'); await p.waitForTimeout(200);
    // 4. Use it: ticks the reward and opens the menu.
    await p.click('.dr-use'); await p.waitForTimeout(700);
    const use = await p.evaluate(() => ({ tab: document.querySelector('#tabs [aria-selected=true]')?.dataset.v, toast: document.querySelector('#toast').textContent }));
    await p.evaluate(() => document.querySelector('[data-act=add], [data-act=inc], .pop-add, .step button:last-child')?.click()); await p.waitForTimeout(400);
    const box = await p.evaluate(() => { const c = document.querySelector('#f-reward'); return c ? { checked: c.checked, hint: c.closest('label').innerText.replace(/\s+/g, ' ') } : null; });
    console.log(' use it -> tab', use.tab, '|', use.toast, '| checkout box:', JSON.stringify(box));
    if (use.tab !== 'order') errs.push('use it did not open the menu');
    await ctx.close();
  }
  // 5. The kitchen still sees the real reward in words, and the gift stamp as 🎁 (never "FREE").
  { const ctx = await b.newContext({ ...devices['Pixel 7'] });
    await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?as=admin'); await p.waitForTimeout(1200);
    if (await p.$('[data-act=view][data-v=kitchen]')) await p.click('[data-act=view][data-v=kitchen]');
    await p.click('#tabs [data-v=members]'); await p.waitForTimeout(500);
    const tile = await p.evaluate(() => [...document.querySelectorAll('.tile')].find((t) => /Rewards ready/.test(t.textContent))?.textContent.replace(/\s+/g, ' '));
    await p.click('.mem-open >> nth=0'); await p.waitForTimeout(600);
    const st = await p.evaluate(() => ({ gift: document.querySelector('.mem-joy .ds.gift')?.textContent, text: document.querySelector('#main').innerText }));
    console.log('kitchen tile:', tile, '| member gift stamp:', st.gift, '| "FREE" in kitchen:', /\bFREE\b/.test(st.text));
    if (!/street-food/.test(tile || '') || /\bFREE\b/.test(st.text) || (st.gift && st.gift !== '🎁')) errs.push('kitchen reward wording');
    await ctx.close(); }
  console.log('errors', errs); await b.close(); })();
