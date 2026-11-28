// Aulia's test run (28 Nov 2026): Edit order takes a dish down to 0 (shown as Removed, undo with +, dropped on save);
// the Cook list no longer repeats special requests on every dish card (the notes section above lists them);
// the payment message's {pay} is Name / Sort code / Account on separate lines without a reference;
// a batch deal set in Menu & batch (£1 off every 3) is charged and shows as "Batch deal" in the total and the message.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
  const tab = async (v) => { await p.evaluate((v) => document.querySelector(`#tabs [data-v=${v}]`)?.click(), v); await p.waitForTimeout(500); };

  // Cook list: requests only in the notes section, not on each dish card
  await tab('cook');
  check(await p.locator('.ci-req').count() === 0 && await p.locator('#cook-notes').count() === 1, 'Cook: no special-request box on dish cards; the notes section still lists them');

  // Edit order: a line goes to 0, shows Removed, + brings it back, and a 0 line is dropped on save
  await tab('orders');
  await p.locator('[data-act=order-edit]').first().click(); await p.waitForTimeout(400);
  const n = await p.locator('.ed-line').count(), last = `[data-i="${n - 1}"]`;
  await p.click(`[data-ed-act=frz]${last}`); await p.waitForTimeout(120);
  const q0 = +(await p.locator(`.ed-line >> nth=${n - 1} >> output`).innerText());
  for (let i = 0; i < q0; i++) { await p.click(`[data-ed-act=dec]${last}`); await p.waitForTimeout(80); }
  check(await p.locator('.ed-line.ed-gone').count() === 1 && /Removed/.test(await p.locator('.ed-line.ed-gone').innerText()) && await p.locator(`[data-ed-act=dec]${last}`).isDisabled(), 'Edit order: − goes down to 0 and the line shows Removed');
  await p.click(`[data-ed-act=inc]${last}`); await p.waitForTimeout(80);
  check(await p.locator('.ed-line.ed-gone').count() === 0, 'Edit order: + brings a removed line back');
  await p.click(`[data-ed-act=dec]${last}`); await p.waitForTimeout(80);
  await p.locator('#editdlg .pin-card').screenshot({ path: `${OUT}/edit-order-removed.png` });
  await p.click('[data-ed-act=save]'); await p.waitForTimeout(600);
  const sent = await p.evaluate(() => window.__edits?.at(-1));
  check(sent && sent.lines.length === n - 1 && sent.lines.every((l) => l.qty > 0), `Edit order: saved without the removed line (${JSON.stringify(sent?.lines)})`);

  // Batch deal: set £1 off every 3 in Menu & batch
  await tab('menu');
  await p.click('[data-act=me-sec][data-v=batchdeal]'); await p.waitForTimeout(200);
  await p.fill('#d-min', '3'); await p.fill('#d-off', '1'); await p.waitForTimeout(150);
  await p.locator('#me-batchdeal').screenshot({ path: `${OUT}/batch-deal.png` });
  await p.click('[data-act=form-save]'); await p.waitForTimeout(800);
  const deal = await p.evaluate(() => window.__db.menu_config[0].data.deal);
  check(deal.minItems === 3 && deal.off === 1, `Batch deal saved (${JSON.stringify(deal)})`);

  // The deal shows as a "Batch deal" line in the total (here: Edit order with 3 portions of one dish)
  await tab('orders');
  await p.locator('[data-act=order-edit]').first().click(); await p.waitForTimeout(400);
  while (+(await p.locator('.ed-line >> nth=0 >> output').innerText()) < 3) { await p.click('[data-ed-act=inc][data-i="0"]'); await p.waitForTimeout(80); }
  const dl = p.locator('.ed-sum .deal');
  check(await dl.count() === 1 && /Batch deal/.test(await dl.innerText()) && /−£1/.test(await dl.innerText()), `Total shows "${(await dl.count()) ? (await dl.innerText()).replace(/\s+/g, ' ') : 'no deal line'}"`);
  await p.locator('.ed-sum').screenshot({ path: `${OUT}/batch-deal-total.png` });
  await p.click('[data-ed-act=close]'); await p.waitForTimeout(300);

  // Payment message: {pay} as three lines, no reference
  await p.locator('[data-act=invoice-open]').first().click(); await p.waitForTimeout(400);
  await p.locator('[data-act=msg-open][data-k=invoice]').first().click(); await p.waitForTimeout(500);
  const msg = await p.locator('textarea').first().inputValue();
  check(/\nName: .+\nSort code: .+\nAccount: \d+$/.test(msg) && !/reference|SUJ-/i.test(msg) && /pre-order\./.test(msg), 'Message: {pay} is Name / Sort code / Account on their own lines, no reference');
  // An unpaid order's invoice shows the same lines, without the order code
  await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
  await tab('orders');
  const invOf = async () => { for (let i = 0; i < await p.locator('[data-act=invoice-open]').count(); i++) { await p.locator('[data-act=invoice-open]').nth(i).click(); await p.waitForTimeout(300); const t = await p.evaluate(() => document.querySelector('.inv-pay')?.innerText || ''); if (/UNPAID/.test(t)) return t; await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('[data-act=invoice-close]')?.click()); await p.waitForTimeout(200); } return ''; };
  const inv1 = await invOf();
  check(await p.locator('.inv-no .code').count() === 0, 'Invoice: no order code at the top by default');
  check(/Name: .+\nSort code: .+\nAccount: \d+/.test(inv1) && !/Reference|SUJ-/.test(inv1), `Invoice: Name / Sort code / Account, no order code by default (${inv1.replace(/\s+/g, ' ')})`);
  await p.evaluate(() => document.querySelector('[data-act=invoice-close]')?.click()); await p.waitForTimeout(200);

  // Payment: the account name is editable there, and the reference can be switched on
  await tab('menu'); await p.click('[data-act=me-sec][data-v=payment]'); await p.waitForTimeout(200);
  check(await p.isEditable('#d-pname') && !(await p.isChecked('#d-pref')), 'Payment: account name editable; order-code reference off by default');
  await p.fill('#d-pname', 'Shinta Ajeng Mawarsri'); await p.locator('label:has(#d-pref)').click(); await p.waitForTimeout(150);
  await p.click('[data-act=form-save]'); await p.waitForTimeout(800);
  const pay = await p.evaluate(() => window.__db.menu_config[0].data.payment);
  check(pay.accountName === 'Shinta Ajeng Mawarsri' && pay.showRef === true, `Payment saved (${pay.accountName}, showRef ${pay.showRef})`);
  await tab('orders');
  const inv2 = await invOf();
  check(await p.locator('.inv-no .code').count() === 1, 'Invoice: order code back at the top with the switch on');
  check(/Name: Shinta Ajeng Mawarsri/.test(inv2) && /Reference: SUJ-/.test(inv2), `With the switch on, the invoice adds the order code (${inv2.replace(/\s+/g, ' ')})`);
  console.log('errors', errs); if (errs.length || fails) process.exitCode = 1; await b.close(); })();
