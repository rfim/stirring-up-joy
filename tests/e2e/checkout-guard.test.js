// Customer checkout: says what's missing next to each field, UK numbers and postcodes, friendly words for the
// database's refusals, no double orders (double tap, lost reply), the bag survives reload and failures,
// and adding a dish doesn't move the page.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  const check = (ok, what) => { console.log((ok ? 'ok  ' : 'BAD ') + what); if (!ok) errs.push(what); };
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  const orders = () => p.evaluate(() => window.__db.orders.length);
  const openOrder = async () => { await p.evaluate(() => document.querySelector('#tabs [data-v=order]').click()); await p.waitForTimeout(700); };
  await p.goto('http://localhost:8765/?as=cust'); await p.waitForTimeout(1200);
  await openOrder();

  // Adding a dish keeps its + under the finger (Joy's tip above it changes height).
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(150);
  const plus = p.locator('[data-act=qty][data-id=cilok][data-d="1"]');
  const y0 = (await plus.boundingBox()).y; await plus.click(); await p.waitForTimeout(300);
  const y1 = (await plus.boundingBox()).y;
  check(Math.abs(y1 - y0) < 2, `+ stays put after adding (moved ${Math.round(y1 - y0)} px)`);
  await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.waitForTimeout(200);

  // Wrong inputs: told next to the field, and Place doesn't send.
  await p.fill('#f-name', ''); await p.fill('#f-phone', '7700 900');
  check((await p.textContent('#place-why')).includes('your name'), 'Place says what is missing: ' + (await p.textContent('#place-why')));
  check(await p.isHidden('#err-f-name'), 'no red text before they try');
  await p.click('[data-act=place]'); await p.waitForTimeout(400);
  check(await orders() === 0, 'nothing sent with problems');
  check((await p.textContent('#err-f-name')).includes('name'), 'name error by the field: ' + await p.textContent('#err-f-name'));
  check(/Start with 07/.test(await p.textContent('#err-f-phone')), 'phone error by the field: ' + await p.textContent('#err-f-phone'));
  check(await p.evaluate(() => document.activeElement.id) === 'f-name', 'focus on the first problem');
  for (const [v, ok] of [['07700 900123', true], ['+44 7700 900123', true], ['0044 (0)7700-900123', true], ['+62 812 3456 7890', true], ['0770090012', false], ['+44 7700 90012', false]]) {
    await p.fill('#f-phone', v);
    check((await p.isHidden('#err-f-phone')) === ok, `phone ${v} ${ok ? 'accepted' : 'refused'}`);
  }
  await p.fill('#f-name', 'Sari'); await p.fill('#f-phone', '07700 900123');
  check(await p.isHidden('#err-f-name'), 'error clears as they type');
  await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(200);
  await p.fill('#f-a1', '1 Brick Lane'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'E1 6P');
  await p.click('[data-act=place]'); await p.waitForTimeout(300);
  check(/postcode/.test(await p.textContent('#err-f-apc')) && await orders() === 0, 'bad postcode stops the order: ' + await p.textContent('#err-f-apc'));
  await p.fill('#f-apc', 'e16pu');
  check(await p.isHidden('#err-f-apc'), 'postcode without a space is fine');
  check((await p.textContent('#sum-where')) === 'Post to E1 6PU', 'summary says where it goes: ' + await p.textContent('#sum-where'));
  await p.click('[data-act=ship][data-v=pickup]'); await p.click('label[for=pk-ucl], #pk-ucl'); await p.waitForTimeout(200);
  check((await p.textContent('#sum-where')).startsWith('Pick up · UCL'), 'summary shows the pick-up: ' + await p.textContent('#sum-where'));
  await p.locator('#checkout').screenshot({ path: `${OUT}/checkout-guard.png` });

  // The database says no: plain words, bag kept.
  for (const [fail, want] of [['Pre-order is closed', 'just closed'], ['Unknown pick-up point', 'pick-up point has changed'], ['Postage is not available this batch', 'not posting']]) {
    await p.evaluate((f) => (window.__orderFail = f), fail);
    if (fail === 'Unknown pick-up point') await p.click('#pk-ucl');
    if (fail.startsWith('Postage')) { await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(200); }
    await p.click('[data-act=place]'); await p.waitForTimeout(500);
    const msg = await p.textContent('.order-err').catch(() => '');
    check(msg.includes(want) && await orders() === 0 && (!fail.startsWith('Postage') || await p.isVisible('#pk-ucl')), `"${fail}" -> ${msg.replace(/\s+/g, ' ')}`);
  }
  await p.evaluate(() => (window.__orderFail = 'Dish is not available: siomay')); await p.click('#pk-ucl'); await p.click('[data-act=place]'); await p.waitForTimeout(500);
  check((await p.textContent('.order-err')).includes('Siomay has just sold out') && !(await p.evaluate(() => JSON.parse(localStorage.getItem('suj.cart')).cart.siomay)), 'sold-out dish named and taken out of the bag');
  check(await p.evaluate(() => JSON.parse(localStorage.getItem('suj.cart')).cart.cilok) === 1, 'rest of the bag kept on the device');

  // Reload keeps the bag.
  await p.reload(); await p.waitForTimeout(1200); await openOrder();
  check(await p.locator('#checkout .sum-line').count() === 1, 'bag survives a reload');

  // Lost reply: the order went in; we find it instead of letting them order twice.
  await p.click('#pk-ucl').catch(() => {});
  await p.evaluate(() => { window.__orderFail = 'lost'; window.__db.menu_config[0].data.open = true; });
  await p.click('[data-act=place]'); await p.waitForTimeout(800);
  check(await orders() === 1 && /Terima/.test(await p.textContent('#main')), 'lost reply -> one order, confirmation shown');
  check(!(await p.evaluate(() => localStorage.getItem('suj.cart'))), 'bag emptied after it went through');

  // Double tap: one order.
  await p.click('[data-act=again]'); await p.waitForTimeout(300);
  await p.click('[data-act=qty][data-id=cilok][data-d="1"]'); await p.waitForTimeout(200);
  await p.locator('[data-act=place]').dblclick(); await p.waitForTimeout(800);
  check(await orders() === 2, 'double tap places one order (total ' + await orders() + ')');
  console.log('errors', errs); await b.close(); })();
