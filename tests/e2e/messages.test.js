// Messages: the composer is always there (even without a WhatsApp number), templates fill in, the preview is
// editable, WhatsApp/Instagram/Threads/Copy send it, and the kitchen can edit the templates.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
// Tom has no WhatsApp number but an Instagram handle; Sari's order is ready.
const extra = `;(() => { const t = window.__db.profiles.find((p) => p.id === 'cust-2'); t.phone = ''; t.social = '@tom.eats'; window.__db.orders[0].status = 'ready'; })();`;
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}`;
(async () => { const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] }); await ctx.addInitScript(KIT);
  await ctx.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: base + extra }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=admin'); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
  await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(400);
  console.log('message buttons on orders (one per order):', await p.locator('[data-act=msg-open]').count(), 'of', await p.locator('.order').count());
  // Sari's ready order: ready template, edit, WhatsApp to her number
  await p.click('.order:has-text("Sari") [data-act=msg-open]'); await p.waitForTimeout(300);
  console.log('ready template:', JSON.stringify((await p.inputValue('#mg-text')).split('\n')[0]));
  await p.locator('#msgdlg').screenshot({ path: `${OUT}/message-composer.png` });
  await p.fill('#mg-text', 'Halo Sari! Edited by hand.'); await p.click('[data-mg=wa]');
  console.log('WhatsApp opened:', decodeURIComponent(await p.evaluate(() => window.__opened.at(-1))));
  await p.click('[data-mg=close]'); await p.waitForTimeout(200);
  // Tom: no WhatsApp number, Instagram only
  await p.click('.order:has-text("Tom") [data-act=msg-open]'); await p.waitForTimeout(300);
  console.log('no number -> WhatsApp button:', (await p.locator('[data-mg=wa]').innerText()).trim(), '| Instagram/Threads shown:', await p.locator('[data-mg=ig]').count(), await p.locator('[data-mg=th]').count());
  await p.click('[data-mg=wa]'); console.log('WhatsApp without number opens:', (await p.evaluate(() => window.__opened.at(-1))).split('?')[0]);
  await p.click('[data-mg=ig]'); await p.waitForTimeout(200);
  console.log('Instagram:', await p.evaluate(() => window.__opened.at(-1)), '| copied:', JSON.stringify((await p.evaluate(() => navigator.clipboard.readText())).slice(0, 30)));
  await p.click('[data-mg=th]'); await p.waitForTimeout(100); console.log('Threads:', await p.evaluate(() => window.__opened.at(-1)));
  await p.click('[data-mg=tpl][data-v=invoice]'); await p.waitForTimeout(100);
  console.log('payment template has total:', /Total £/.test(await p.inputValue('#mg-text')));
  await p.click('[data-mg=close]');
  // Pictures ride along: their Joy Card (from Customers) and the invoice (from an order)
  await p.click('#tabs [data-v=members]'); await p.waitForTimeout(400);
  await p.click('.mem:has-text("Tom") [data-act=msg-open]'); await p.waitForTimeout(300);
  console.log('from Customers, attachable:', (await p.locator('[data-mg=att]').allInnerTexts()).join(', '));
  await p.click('[data-mg=att][data-v=joy]'); await p.waitForFunction(() => document.querySelector('.msg-pics img'), null, { timeout: 15000 });
  console.log('Joy Card attached, WhatsApp button:', (await p.locator('[data-mg=wa]').innerText()).trim());
  await p.click('[data-mg=close]');
  await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(400);
  await p.click('.order:has-text("Tom") [data-act=msg-open]'); await p.waitForTimeout(300);
  console.log('from an order, attachable:', (await p.locator('[data-mg=att]').allInnerTexts()).join(', '));
  await p.click('[data-mg=att][data-v=invoice]'); await p.waitForFunction(() => document.querySelectorAll('.msg-pics img').length === 1, null, { timeout: 15000 });
  await p.click('[data-mg=att][data-v=joy]'); await p.waitForFunction(() => document.querySelectorAll('.msg-pics img').length === 2, null, { timeout: 15000 });
  const sizes = await p.evaluate(() => [...document.querySelectorAll('.msg-pics img')].map((i) => i.naturalWidth + 'x' + i.naturalHeight));
  await p.click('.pic-x[data-v=joy]'); await p.waitForTimeout(200);
  console.log('Joy Card removed with ✕:', await p.locator('.msg-pics img').count() === 1); await p.click('[data-mg=att][data-v=joy]'); await p.waitForFunction(() => document.querySelectorAll('.msg-pics img').length === 2, null, { timeout: 15000 });
  console.log('attached:', sizes.join(' + '), '| button:', (await p.locator('[data-mg=wa]').innerText()).trim());
  await p.locator('#msgdlg .pin-card').screenshot({ path: `${OUT}/message-with-pictures.png` });
  const shot = await p.evaluate(() => { const i = [...document.querySelectorAll('.msg-pics img')].find((x) => x.alt === 'Invoice'); return i.src; });
  const inv = await p.evaluate(async (src) => { const r = await fetch(src); const b = await r.blob(); return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); }, shot);
  require('fs').writeFileSync(`${OUT}/invoice-picture.png`, Buffer.from(inv.split(',')[1], 'base64'));
  const dls = []; p.on('download', (d) => dls.push(d.suggestedFilename()));
  await p.click('[data-mg=wa]'); await p.waitForTimeout(1200);
  console.log('no share sheet here -> saved:', dls.join(', '), '| WhatsApp opened:', (await p.evaluate(() => window.__opened.at(-1))).split('?')[0]);
  await p.click('[data-mg=close]');
  // Edit a template in Menu & batch, then the composer uses it
  await p.click('#tabs [data-v=menu]'); await p.waitForTimeout(400);
  await p.click('[data-act=me-sec][data-v=templates]');
  await p.fill('#d-tplReady', 'Oi {name}, {code} is waiting at {pickup}. Bring a bag!');
  await p.click('[data-act=form-save]'); await p.waitForTimeout(600);
  console.log('template saved:', await p.evaluate(() => window.__db.menu_config[0].data.templates.ready));
  await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(400);
  await p.click('.order:has-text("Sari") [data-act=msg-open]'); await p.waitForTimeout(300);
  console.log('custom template used:', JSON.stringify(await p.inputValue('#mg-text')));
  console.log('errors', errs); await b.close(); })();
