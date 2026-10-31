// Allergies, like Bija: "Any allergies? Tell us once", every dish flagged (the kitchen list applies to all
// dishes for now), a confirm tick at checkout, and the allergies first in the order note for the kitchen.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  async function open(opts, q, init = '') {
    const ctx = await b.newContext(opts); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');" + init + "}catch(e){}");
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(1300); return p;
  }
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) errs.push(what); };
  let p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  check(/Any allergies\?/.test(await p.textContent('.alg-nudge')), 'Home shows "Any allergies? Tell us once"');
  await p.locator('.alg-nudge').first().screenshot({ path: OUT + '/allergy-nudge.png' });
  await p.click('.alg-nudge'); await p.waitForSelector('#allergydlg');
  await p.click('[data-alg="Peanuts"]'); await p.click('[data-alg="Celery"]');
  await p.locator('#allergydlg .share-dlg').screenshot({ path: OUT + '/allergy-picker.png' });
  await p.click('[data-al=save]'); await p.waitForTimeout(300);
  check(/Peanuts/.test(await p.textContent('.alg-nudge')), 'summary shows the saved allergies');
  await p.click('#tabs [data-v=order]'); await p.waitForTimeout(700);
  const dishes = await p.$$eval('.menu .dish', (d) => d.length), flagged = await p.$$eval('.menu .dish .alg.hit', (d) => d.length);
  check(dishes > 0 && flagged === dishes, `every dish flagged (${flagged}/${dishes}) "May contain Peanuts"`);
  await p.locator('.menu .dish').first().screenshot({ path: OUT + '/allergy-dish.png' });
  await p.click('[data-act=qty][data-d="1"] >> nth=0'); await p.waitForTimeout(200);
  await p.fill('#f-name', 'Sari'); await p.fill('#f-phone', '+44 7700 900111');
  check(await p.isVisible('.alg-warn'), 'checkout shows the allergy warning');
  const before = await p.evaluate(() => window.__db.orders.length);
  await p.click('[data-act=place]'); await p.waitForTimeout(400);
  check(/allergy note/.test(await p.textContent('#toast')) && (await p.evaluate(() => window.__db.orders.length)) === before, 'cannot place without the tick');
  await p.locator('.alg-warn').screenshot({ path: OUT + '/allergy-checkout.png' });
  await p.check('#f-algok'); await p.click('[data-act=place]'); await p.waitForTimeout(900);
  const note = await p.evaluate(() => window.__db.orders.at(-1).note);
  check(/^ALLERGIES: Celery, Peanuts/.test(note), `order note for the kitchen: ${JSON.stringify(note)}`);
  // the quick ask on the first dish added, once per visit
  p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  await p.click('#tabs [data-v=order]'); await p.waitForTimeout(500);
  await p.click('[data-act=qty][data-d="1"] >> nth=0'); await p.waitForTimeout(500);
  check(await p.isVisible('#algask'), 'first dish added: quick "any allergies?" pops up');
  await p.locator('#algask').screenshot({ path: OUT + '/allergy-quick-ask.png' });
  const clear = async () => p.evaluate(() => { const a = document.querySelector('#algask').getBoundingClientRect(), c = document.querySelector('#cartbar [data-act=goto-checkout]')?.getBoundingClientRect(); return !c || a.bottom <= c.top || a.top >= c.bottom; });
  check(await clear(), 'pop-up does not cover Checkout (phone)');
  await p.click('#algask [data-aa=later]'); await p.waitForTimeout(400);
  await p.click('[data-act=qty][data-d="1"] >> nth=1'); await p.waitForTimeout(400);
  check(!(await p.isVisible('#algask')), '"Later" means not again this visit');
  await p.reload(); await p.waitForTimeout(1200); await p.click('#tabs [data-v=order]'); await p.waitForTimeout(400);
  await p.click('[data-act=qty][data-d="1"] >> nth=2'); await p.waitForTimeout(400);
  check(!(await p.isVisible('#algask')), 'not again after a reload in the same visit');
  p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  await p.click('[data-act=qty][data-d="1"] >> nth=0'); await p.waitForTimeout(500);
  await p.click('#algask [data-aa=yes]'); await p.waitForTimeout(300);
  check(await p.isVisible('#allergydlg'), '"Yes, pick them" opens the picker');
  await p.click('#allergydlg [data-al=close]');
  // desktop: the pop-up sits above the cart pill too
  p = await open({ viewport: { width: 1552, height: 955 } }, 'as=cust&orders=1');
  await p.click('.pop-add >> nth=0'); await p.waitForTimeout(600);
  check(await p.evaluate(() => { const a = document.querySelector('#algask').getBoundingClientRect(), c = document.querySelector('#cartbar [data-act=goto-checkout]').getBoundingClientRect(); return a.bottom <= c.top; }), 'pop-up does not cover Checkout (desktop)');
  await p.click('#cartbar [data-act=goto-checkout]'); await p.waitForTimeout(300);
  // "I have no allergies" path
  p = await open({ ...devices['iPhone 13'] }, 'as=cust&orders=1');
  await p.click('.alg-nudge'); await p.click('[data-al=none]'); await p.waitForTimeout(300);
  check(/No allergies/.test(await p.textContent('.alg-nudge')), '"No allergies" is remembered');
  await p.click('#tabs [data-v=order]'); await p.waitForTimeout(600);
  check((await p.$$eval('.menu .dish .alg.hit', (d) => d.length)) === 0, 'no red flags without clashing allergies');
  // kitchen: the allergy note stands out; the kitchen list is editable
  p = await open({ viewport: { width: 1440, height: 900 } }, 'as=admin&orders=1&alg=1', "localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')");
  await p.click('[data-act=view][data-v=kitchen]'); await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(500);
  check((await p.$$('.alg-quote')).length > 0, 'kitchen order card highlights the allergies');
  await p.click('#tabs [data-v=menu]'); await p.waitForTimeout(400);
  await p.click('[data-act=me-sec][data-v=allergens]');
  check(/Peanuts/.test(await p.inputValue('#d-alg')), `kitchen allergen list prefilled: ${await p.inputValue('#d-alg')}`);
  console.log('errors', errs); await b.close(); })();
