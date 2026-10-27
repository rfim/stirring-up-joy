// Share cards: the batch, my Joy Card, my order and my review open a share sheet with a picture,
// a WhatsApp message and a link that lands on the menu; nothing private (code, price, phone) is in it.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  async function open(opts, q) {
    const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1')}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(1300); return p;
  }
  async function sheet(p, name) {
    await p.waitForSelector('#sharedlg .share-prev img', { timeout: 15000 });
    const info = await p.evaluate(() => {
      const wa = decodeURIComponent((document.querySelector('#sharedlg .wa')?.getAttribute('href') || '').replace('https://wa.me/?text=', ''));
      return { title: document.querySelector('#sh-t').textContent, wa, img: document.querySelector('#sharedlg img').naturalWidth + 'x' + document.querySelector('#sharedlg img').naturalHeight };
    });
    await p.locator('#sharedlg .share-dlg').screenshot({ path: `${OUT}/share-${name}.png` });
    const leaks = /SUJ-|£\d|\+44|7700/.test(info.wa.replace(/£\d+ off/g, ''));
    console.log(`${name}: "${info.title}" ${info.img} link ${/\?go=order&via=\w+/.test(info.wa)} private-data-free ${!leaks}`);
    console.log(`   ${info.wa.slice(0, 140)}`);
    if (leaks) errs.push(`${name} message has private data`);
    await p.click('#sharedlg [data-sh=close]'); await p.waitForTimeout(150);
  }
  let p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  await p.click('[data-act=share][data-k=menu]'); await sheet(p, 'menu');
  await p.click('.joybtn'); await p.waitForTimeout(400); await p.click('[data-act=share][data-k=joy]'); await sheet(p, 'joy');
  await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(400);
  await p.click('[data-act=share][data-k=order] >> nth=0'); await sheet(p, 'order');
  // rate a collected order 5 stars, then share the review
  const seg = await p.$('[data-act=seg][data-v=past]'); if (seg) { await seg.click(); await p.waitForTimeout(300); }
  await p.click('[data-act=star][data-k="_"][data-n="5"] >> nth=0'); await p.fill('[data-rc] >> nth=0', 'Tasted like home. Annoyingly good.'); await p.click('#savebar [data-act=form-save]'); await p.waitForTimeout(900);
  console.log('toast after 5 stars:', await p.textContent('#toast'));
  await p.click('[data-act=share][data-k=review] >> nth=0'); await sheet(p, 'review');
  // a friend opens the shared link: straight to the menu
  p = await open({ ...devices['iPhone 13'] }, 'as=anon&go=order&via=menu');
  console.log('deep link ?go=order opens tab:', await p.evaluate(() => document.querySelector('#tabs [aria-selected=true]')?.dataset.v));
  // desktop: no file sharing, WhatsApp becomes the main button
  p = await open({ viewport: { width: 1440, height: 900 } }, 'as=cust&orders=1');
  await p.click('[data-act=share][data-k=menu]'); await p.waitForSelector('#sharedlg .share-prev img', { timeout: 15000 });
  console.log('desktop: share button', !!(await p.$('[data-sh=share]')), 'WhatsApp main', await p.$eval('#sharedlg .wa', (e) => !e.classList.contains('ghost')));
  console.log('errors', errs); await b.close(); })();
