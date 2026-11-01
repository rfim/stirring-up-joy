// The kitchen orders for a customer and adds customers without making mistakes:
// numbers in any UK format find the same person, lookalikes are flagged before a second card starts,
// postcodes are checked, the order shows who it goes to, nothing half-typed is lost, and a placed order
// ends on its code with a Message button.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const newCust = async (p) => { if (!(await p.locator('#f-cname').count())) { await p.click('[data-act=cust-new]'); await p.waitForTimeout(150); } };
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const KITCHEN = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}`;
(async () => { const b = await chromium.launch(); const errs = [];
  const open = async (opts) => {
    const ctx = await b.newContext(opts); await ctx.addInitScript(KITCHEN);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?as=admin'); await p.waitForTimeout(1200);
    return { ctx, p };
  };
  const toOrder = async (p) => {
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=customer]')?.click()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
  };
  const toast = (p) => p.locator('#toast').innerText();

  // ---------- kitchen checkout, phone ----------
  { const { ctx, p } = await open({ ...devices['iPhone 13'] });
    await toOrder(p);
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.waitForTimeout(300);
    // Tom's number typed without the 0 still finds Tom; the order line says so before placing.
    await newCust(p); await p.fill('#f-cname', 'Tom'); await p.fill('#f-cphone', '7700900111'); await p.waitForTimeout(150);
    console.log('number without 0 finds Tom:', (await p.locator('#cust-match').innerText()).includes('Joy Card found: Tom'));
    console.log('goes to:', (await p.locator('#cust-to').innerText()).replace(/\s+/g, ' '));
    console.log('button names them:', await p.locator('#checkout [data-act=place]').innerText());
    await p.locator('#f-cphone').blur(); await p.waitForTimeout(100);
    console.log('number tidied on leaving the field:', await p.locator('#f-cphone').inputValue());
    // A different name on Tom's number is called out.
    await newCust(p); await p.fill('#f-cname', 'Ayu'); await p.waitForTimeout(100);
    console.log('name/number mismatch flagged:', await p.locator('.cust-odd').count() === 1);
    // Save bar, leave prompt, and the draft surviving a reload.
    console.log('no save bar over the Place button:', !(await p.locator('#savebar').isVisible()));
    await p.evaluate(() => document.querySelector('#tabs [data-v=home]')?.click()); await p.waitForTimeout(300);
    console.log('leaving asks first:', await p.locator('#leavedlg').count() === 1);
    await p.click('[data-lv=stay]'); await p.waitForTimeout(200);
    await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(1500);
    await toOrder(p);
    console.log('after reload, name and number back:', await p.locator('#f-cname').inputValue(), '|', await p.locator('#f-cphone').inputValue(), '| bag', await p.locator('.sum-line').count());
    // A name very like Sari's with a new number: offered, then asked about before a second card starts.
    await newCust(p); await p.fill('#f-cname', 'Sarii'); await p.fill('#f-cphone', '07700 900333'); await p.waitForTimeout(150);
    console.log('similar name offered:', (await p.locator('.cust-like').innerText()).replace(/\s+/g, ' '));
    await p.check('#f-calgasked');
    // Post with a postcode that isn't one is stopped.
    await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(200);
    await p.fill('#f-a1', '1 Test Road'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'SW1A1A'); await p.locator('#f-apc').blur(); await p.waitForTimeout(100);
    console.log('bad postcode flagged on leaving the field:', await p.locator('#f-apc').getAttribute('aria-invalid'), '|', await toast(p));
    await p.click('#checkout [data-act=place]'); await p.waitForTimeout(200);
    console.log('bad postcode blocks:', await toast(p), '| sent', await p.evaluate(() => (window.__korders || []).length));
    await p.fill('#f-apc', 'sw1a1aa'); await p.locator('#f-apc').blur(); await p.waitForTimeout(100);
    console.log('postcode tidied:', await p.locator('#f-apc').inputValue());
    // A failed request keeps everything typed.
    await p.evaluate(() => { window.__kofail = 1; });
    await p.click('#checkout [data-act=place]'); await p.waitForTimeout(200);
    console.log('lookalike dialog:', (await p.locator('#leavedlg h2').innerText()));
    await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-customers-checkout.png` }).catch(() => {});
    await p.screenshot({ path: `${OUT}/kitchen-customers-dialog.png` });
    await p.click('#leavedlg [data-k=new]'); await p.waitForTimeout(500);
    console.log('failed request:', await toast(p), '| fields kept', await p.locator('#f-cname').inputValue(), await p.locator('#f-apc').inputValue());
    await p.evaluate(() => { window.__kofail = 0; });
    // Double tap places once.
    await p.evaluate(() => { const btn = document.querySelector('#checkout [data-act=place]'); btn.click(); btn.click(); });
    await p.waitForTimeout(200);
    await p.waitForTimeout(600);
    console.log('one dialog at most:', await p.locator('#leavedlg').count() === 0);
    const sent = await p.evaluate(() => (window.__korders || []).filter((x) => x.action === 'order'));
    console.log('orders sent after the failed one:', sent.length - 1, '(1 expected)', '| phone sent', sent.at(-1).phone, '| postcode', sent.at(-1).address.postcode);
    console.log('success panel:', (await p.locator('.kdone').innerText()).replace(/\s+/g, ' '));
    await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-customers-done.png` });
    console.log('draft cleared:', await p.evaluate(() => !localStorage.getItem('suj.kform.admin-1')));
    await p.click('.kdone [data-act=msg-open]'); await p.waitForTimeout(400);
    console.log('Message opens:', await p.locator('#msgdlg').count() === 1);
    await ctx.close(); }

  // ---------- Customers tab: add a lookalike, then reload mid-edit ----------
  for (const [label, opts] of [['phone', { ...devices['iPhone 13'] }], ['desktop-dark', { viewport: { width: 1552, height: 955 }, colorScheme: 'dark' }]]) {
    const { ctx, p } = await open(opts);
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(1000); // past the Customer/Kitchen splash
    await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(500);
    await p.click('[data-act=ce-new]'); await p.waitForTimeout(300);
    await p.fill('#ce-name', 'Sari Dewi'); await p.fill('#ce-phone', '0044 7700 900000'); await p.fill('#ce-social', '@sari.cooks'); await p.waitForTimeout(100);
    console.log(label, 'same number flagged:', (await p.locator('.ce-dupe').innerText()).replace(/\s+/g, ' '));
    await p.locator('#ce-phone').blur(); await p.waitForTimeout(100);
    console.log(label, 'number tidied:', await p.locator('#ce-phone').inputValue());
    await p.screenshot({ path: `${OUT}/kitchen-customers-dupe-${label}.png` });
    if (label === 'phone') {
      await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(1500);
      await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(1000); // past the Customer/Kitchen splash
      console.log('Customers tab shows a dot for the unsaved draft:', await p.locator('#tabs [data-v=members].unsaved').count() === 1);
      await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(500);
      console.log('after reload the half-added customer is back:', await p.locator('#ce-name').inputValue().catch(() => 'gone'));
      await p.click('#savebar [data-act=form-save]'); await p.waitForTimeout(200);
      console.log('save asks first:', await p.locator('#leavedlg h2').innerText(), '| can add as new anyway', await p.locator('#leavedlg [data-k=go]').count() === 1);
      await p.click('#leavedlg [data-k=use]'); await p.waitForTimeout(300);
      console.log('now editing Sari:', await p.locator('#ce-name').inputValue(), '| Instagram carried over', await p.locator('#ce-social').inputValue(), '| nothing sent', await p.evaluate(() => (window.__korders || []).length === 0));
      await p.click('[data-act=ce-save]'); await p.waitForTimeout(500);
      const s = await p.evaluate(() => window.__db.profiles.find((x) => x.id === 'cust-1'));
      console.log('Sari updated, not duplicated:', s.name, s.social, '| profiles', await p.evaluate(() => window.__db.profiles.length));
      // A bad postcode in the editor is stopped.
      await p.click('[data-act=ce-edit]'); await p.waitForTimeout(300);
      await p.fill('#ce-a1', '2 Road'); await p.fill('#ce-aCity', 'London'); await p.fill('#ce-aPc', 'LONDON');
      await p.waitForTimeout(3400);
      await p.click('[data-act=ce-save]'); await p.waitForTimeout(200);
      console.log('editor postcode blocked:', await toast(p), '| still editing', await p.locator('#ce-aPc').count() === 1);
    }
    await ctx.close();
  }
  // ---------- QA: Discard then Log out straight away must not leave the customer on the device ----------
  { const { ctx, p } = await open({ ...devices['iPhone 13'] });
    await toOrder(p);
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.waitForTimeout(200);
    await newCust(p); await p.fill('#f-cname', 'Rina'); await p.fill('#f-cphone', '07700 900444');
    await p.click('[data-act=klock]'); await p.waitForTimeout(50);  // inside the 300 ms typing debounce
    console.log('log out asks first:', await p.locator('#leavedlg').count() === 1);
    await p.click('[data-lv=discard]'); await p.waitForTimeout(300);
    console.log('kitchen locked:', await p.evaluate(() => !localStorage.getItem('suj.kuntil')), '| order draft gone from the device:', await p.evaluate(() => !localStorage.getItem('suj.kform.admin-1')));
    // Open the kitchen again on this phone: nothing comes back.
    await p.evaluate(() => { localStorage.setItem('suj.kuntil', String(Date.now() + 20 * 60e3)); localStorage.setItem('suj.kuid', 'admin-1'); });
    await p.reload(); await p.waitForTimeout(1500); await toOrder(p);
    console.log('next kitchen open has no Rina:', (await p.locator('#f-cname').inputValue().catch(() => '')) === '', '| no number', (await p.locator('#f-cphone').inputValue().catch(() => '')) === '');
    // Same for a half-added customer: Discard from the bar, then Log out at once.
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(1000); // past the Customer/Kitchen splash
    await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(400);
    await p.click('[data-act=ce-new]'); await p.waitForTimeout(200);
    await p.fill('#ce-name', 'Rina'); await p.fill('#ce-phone', '07700 900444');
    await p.click('#savebar [data-act=form-discard]');
    console.log('Discard on the bar lands right after the number is tidied on blur:', await p.locator('#ce-name').count() === 0, '|', await p.locator('#toast').innerText());
    await p.click('[data-act=klock]'); await p.waitForTimeout(300);
    console.log('customer draft gone from the device:', await p.evaluate(() => !localStorage.getItem('suj.cedraft.admin-1')));
    // A draft that was NOT discarded still survives a log out (typed, then logged out within the debounce).
    await p.evaluate(() => { localStorage.setItem('suj.kuntil', String(Date.now() + 20 * 60e3)); localStorage.setItem('suj.kuid', 'admin-1'); });
    await p.reload(); await p.waitForTimeout(1500); await toOrder(p);
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]').catch(() => {}); await p.waitForTimeout(200);
    await newCust(p); await p.fill('#f-cname', 'Budi'); await p.evaluate(() => document.querySelector('[data-act=signout]')?.click() || document.querySelector('[data-act=klock]')?.click());
    await p.waitForTimeout(300);
    if (await p.locator('#leavedlg').count()) await p.click('[data-lv=stay]');
    console.log('undiscarded draft written before sign-out:', await p.evaluate(() => (JSON.parse(localStorage.getItem('suj.kform.admin-1') || '{}').cName)));
    await ctx.close(); }
  console.log('errors', errs); await b.close(); })();
