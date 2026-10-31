// The kitchen places an order for a customer: their name and number find their Joy Card or start one.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  for (const [label, opts] of [['phone', { ...devices['iPhone 13'] }], ['desktop', { viewport: { width: 1552, height: 955 } }], ['dark', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const ctx = await b.newContext(opts);
    await ctx.addInitScript(`try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}`);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto('http://localhost:8765/?as=admin&reward=1'); await p.waitForTimeout(1200);
    await p.evaluate(() => { const v = document.querySelector('[data-act=view][data-v=customer]'); v && v.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    for (const id of ['siomay', 'batagor']) await p.click(`[data-act=qty][data-id=${id}][data-d="1"]`);
    await p.waitForTimeout(300);
    console.log(label, 'customer mode shown', await p.locator('#f-cname').count() === 1, '| own name field hidden', await p.locator('#f-name').count() === 0);
    if (label === 'phone') {
      await p.click('[data-act=place]'); await p.waitForTimeout(200);
      console.log('empty name blocked', await p.evaluate(() => (window.__korders || []).length === 0));
      // An existing member (Tom, typed with a 0 instead of +44) is found as you type.
      await p.fill('#f-cname', 'Tom'); await p.fill('#f-cphone', '07700 900111'); await p.waitForTimeout(150);
      console.log('existing member found:', await p.locator('#cust-match').innerText());
      await p.check('#f-creward'); await p.fill('#f-calg', 'Sesame');
      await p.click('[data-act=place]'); await p.waitForTimeout(200);
      console.log('allergy question required', await p.evaluate(() => (window.__korders || []).length === 0));
      await p.check('#f-calgasked');
      await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-order-existing.png` });
      await p.click('[data-act=place]'); await p.waitForTimeout(500);
      const sent = await p.evaluate(() => window.__korders[0]);
      console.log('sent:', sent.name, sent.phone, 'reward', sent.use_reward, '| note', JSON.stringify(sent.note));
      console.log('order on Tom', await p.evaluate(() => window.__db.orders.at(-1).user_id === 'cust-2'), '| form cleared', await p.evaluate(() => !document.querySelector('#f-cname')));
      // A new customer starts a new Joy Card.
      await p.click(`[data-act=qty][data-id=cilok][data-d="1"]`); await p.waitForTimeout(200);
      await p.fill('#f-cname', 'Ayu'); await p.fill('#f-cphone', '+44 7700 900222'); await p.waitForTimeout(150);
      console.log('new member line:', await p.locator('#cust-match').innerText());
      await p.check('#f-calgasked');
      await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-order-new.png` });
      await p.click('[data-act=place]'); await p.waitForTimeout(500);
      console.log('new profile made', await p.evaluate(() => window.__db.profiles.some((x) => x.name === 'Ayu')));
      await p.click(`[data-act=qty][data-id=cilok][data-d="1"]`); await p.waitForTimeout(200);
      await p.click('[data-act=forwho][data-v=me]'); await p.waitForTimeout(200);
      console.log('"For me" shows own fields', await p.locator('#f-name').count() === 1);
    } else {
      await p.fill('#f-cname', 'Ayu'); await p.fill('#f-cphone', '+44 7700 900222');
      await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-order-${label}.png` });
    }
    await ctx.close();
  }
  console.log('errors', errs); await b.close(); })();
