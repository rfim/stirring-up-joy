// The kitchen edits a placed order (dishes, frozen, request, allergies, note, price adjustment, pick-up or post),
// exports the batch's orders to Excel, and keeps a customer's other phone.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}`;
(async () => { const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true }); await ctx.addInitScript(KIT);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=admin'); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
  await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(400);
  console.log('Edit on open orders:', await p.locator('[data-act=order-edit]').count(), 'of', await p.locator('.order').count(), 'orders');
  await p.locator('.order:has-text("Sari") [data-act=order-edit]').click(); await p.waitForTimeout(400);
  console.log('sheet lines:', (await p.locator('.ed-line .ed-n b').allInnerTexts()).join(', '), '| total now', (await p.locator('.ed-sum .tot').innerText()).replace(/\s+/g, ' '));
  await p.click('[data-ed-act=inc][data-i="1"]'); await p.waitForTimeout(150);            // one more pempek
  await p.click('[data-ed-act=frz][data-i="0"]'); await p.waitForTimeout(150);            // siomay frozen
  await p.selectOption('[data-ed-act=add]', 'cilok'); await p.waitForTimeout(150);         // add a dish
  await p.fill('[data-ed=alg]', 'Peanuts'); await p.fill('[data-ed=req]', 'Pempek tanpa kulit'); await p.fill('[data-ed=kn]', 'Ambil Kamis');
  await p.locator('[data-ed=adj]').click(); await p.keyboard.type('-10'); await p.fill('[data-ed=why]', 'Diskon');
  await p.waitForTimeout(150);
  console.log('typing keeps focus:', await p.evaluate(() => document.activeElement?.dataset?.ed), '| live total:', (await p.locator('.ed-sum').innerText()).replace(/\s+/g, ' '));
  await p.locator('#editdlg .pin-card').screenshot({ path: `${OUT}/order-edit.png` });
  await p.click('[data-ed-act=save]'); await p.waitForTimeout(600);
  const sent = await p.evaluate(() => window.__edits.at(-1));
  console.log('sent:', JSON.stringify({ lines: sent.lines, note: sent.note, kn: sent.kitchen_note, adjust: sent.adjust, why: sent.adjust_reason }));
  console.log('card shows:', (await p.locator('.order:has-text("Sari") .adj').innerText()), '| invoice row:', await (async () => { await p.locator('.order:has-text("Sari") [data-act=invoice-open]').click(); await p.waitForTimeout(300); const t = await p.locator('.inv-t tfoot').innerText(); await p.click('[data-act=invoice-close]'); return t.replace(/\s+/g, ' '); })());
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=orders-export]')]);
  const f = path.join(OUT, 'orders-export.csv'); await dl.saveAs(f); const lines = fs.readFileSync(f, 'utf8').replace(/^﻿/, '').split('\r\n');
  console.log('export:', dl.suggestedFilename(), '|', lines.length - 1, 'orders | header:', lines[0]);
  console.log('Sari row:', lines.find((l) => l.includes('Sari')));
  await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(400);
  await p.locator('[data-act=member-open][aria-label="Open Tom"]').click(); await p.waitForTimeout(400);
  await p.click('[data-act=ce-edit]'); await p.waitForTimeout(300); await p.fill('#ce-phone2', '07700 900555'); await p.click('[data-act=ce-save]'); await p.waitForTimeout(600);
  console.log('other phone saved:', await p.evaluate(() => window.__db.profiles.find((x) => x.id === 'cust-2').phone2), '| shown:', (await p.locator('.mem-id').innerText()).includes('Other phone'));
  console.log('errors', errs); await b.close(); })();
