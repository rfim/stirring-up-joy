// Cook list: Pick up / Post filter, notes to read first, one card per dish and preparation, bags with notes.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
const extra = `;(() => { const os = window.__db.orders;
  os[0].note = 'ALLERGIES: Peanuts\\nNo chilli on the siomay please'; os[0].status = 'confirmed';
  os[1].kitchen_note = 'Evri'; Object.assign(os[1], { fulfilment: 'post', pickup_id: 'post', pickup: 'Post · E1 6PU', post_fee: 3, address: { line1: '1 Brick Lane', line2: '', city: 'London', postcode: 'E1 6PU', phone: '', safe: 'Porch' } });
  os[1].lines = [{ id: 'batagor', name: 'Batagor', price: 8, qty: 3, frozen: true, prep: 'Frozen' }];
  os.push({ ...os[0], id: 'o-extra', code: 'SUJ-PEMPK', user_id: 'cust-2', name: 'Tom', note: 'Pempek tanpa kulit', status: 'confirmed', lines: [{ id: 'pempek', name: 'Pempek', price: 10, qty: 2, frozen: false, prep: 'Fresh' }, { id: 'siomay', name: 'Siomay', price: 8, qty: 1, frozen: true, prep: 'Frozen' }] }); })();`;
const mock = base + extra;
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1')}catch(e){}`;
(async () => { const b = await chromium.launch(); const errs = [];
  for (const [label, opts] of [['phone', { ...devices['iPhone 13'] }], ['desktop', { viewport: { width: 1440, height: 1000 } }], ['phone-dark', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const ctx = await b.newContext(opts); await ctx.addInitScript(KIT);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?as=admin'); await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
    await p.evaluate(() => document.querySelector('#tabs [data-v=cook]')?.click()); await p.waitForTimeout(500);
    const seg = await p.locator('.cook-seg button').allInnerTexts();
    console.log(label, '| filter:', seg.map((t) => t.replace(/\s+/g, ' ')).join(' / '), '| read-first cards', await p.locator('.cn-card').count(), '| allergy first:', (await p.locator('.cn-card').first().getAttribute('class')).includes('has-alg'));
    if (label === 'phone') {
      console.log('dish cards:', (await p.locator('.cook-item').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
      await p.click('[data-act=cookfocus][data-v=frozen]'); await p.waitForTimeout(300);
      console.log('frozen only:', (await p.locator('.cook-item').allInnerTexts()).map((t) => t.split('\n')[0] + ' ' + t.match(/\n(\d+)\n/)?.[1]).join(' | '));
      await p.click('[data-act=cookfocus][data-v=req]'); await p.waitForTimeout(300);
      console.log('special requests only, dishes:', await p.locator('.cook-item').count());
      await p.click('[data-act=cookfocus][data-v=all]'); await p.waitForTimeout(300);
      await p.locator('.cook-item [data-act=cookopen]').first().click(); await p.waitForTimeout(300);
      console.log('drill into first dish:', (await p.locator('.ci-orders li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' || '));
      await p.locator('.cook-item.open').screenshot({ path: `${OUT}/cook-drill.png` });
      await p.locator('.cook-item.open [data-act=cookopen]').click({ position: { x: 30, y: 20 } }); await p.waitForTimeout(200);
      console.log('closed again:', await p.locator('.cook-item.open').count() === 0);
      console.log('no sideways scroll:', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await p.click('[data-act=cookway][data-v=post]'); await p.waitForTimeout(300);
      console.log('post only -> bags', await p.locator('.bag-card').count(), '| address shown', await p.locator('.bag-addr').count(), '| notes', (await p.locator('.cn-card').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')));
      await p.click('[data-act=cookway][data-v=pickup]'); await p.waitForTimeout(300);
      console.log('pick up only -> bags', await p.locator('.bag-card').count(), '| any post bag', await p.locator('.bag-addr').count());
      await p.click('[data-act=cookway][data-v=all]'); await p.waitForTimeout(300);
    }
    await p.screenshot({ path: `${OUT}/cook-${label}.png`, fullPage: true });
    await ctx.close();
  }
  console.log('errors', errs); await b.close(); })();
