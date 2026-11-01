// Pick up or post, frozen dishes, the kitchen's customer picker and the Customers tab.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const newCust = async (p) => { if (!(await p.locator('#f-cname').count())) { await p.click('[data-act=cust-new]'); await p.waitForTimeout(150); } };
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
// Siomay is frozen with a note; Tom has a saved address.
const extra = `;(() => { const m = window.__db.menu_config[0].data.menu.find((x) => x.id === 'siomay'); m.prep = 'Steamed'; m.frozenPrice = 7; m.note = 'Keep frozen. Steam 10 min.'; window.__db.menu_config[0].data.menu.find((x) => x.id === 'martabak-manis' || /martabak/i.test(x.name)).freeze = false;
  const t = window.__db.profiles.find((p) => p.id === 'cust-2'); if (t) t.address = { line1: '12 Fournier St', line2: '', city: 'London', postcode: 'E1 6QE' };
  const o = /as=admin/.test(location.search) && window.__db.orders[0]; if (o) Object.assign(o, { fulfilment: 'post', post_size: 'normal', post_fee: 3, total: o.subtotal - o.discount + 3, address: { line1: '1 Brick Lane', line2: '', city: 'London', postcode: 'E1 6PU', phone: '07700 900999', safe: 'Porch' }, pickup: 'Post · E1 6PU' }); })();`;
const mock = base + extra;
const KIT = `try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}`;
(async () => { const b = await chromium.launch(); const errs = [];
  const page = async (opts, init, url) => {
    const ctx = await b.newContext(opts); await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
    await p.goto(url); await p.waitForTimeout(1200); return { ctx, p };
  };

  // 1) A customer orders by post.
  { const { ctx, p } = await page({ ...devices['iPhone 13'] }, "try{localStorage.setItem('suj.welcomed','1');sessionStorage.setItem('suj.algAsked','1')}catch(e){}", 'http://localhost:8765/?as=cust');
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    console.log('dish shows its preparation:', (await p.locator('.dish .frz').first().innerText()).trim(), '| a no-freeze dish:', await p.evaluate(() => [...document.querySelectorAll('.dish')].filter((d) => /martabak/i.test(d.innerText)).map((d) => d.querySelector('.frz')?.innerText)[0]), '| note shown:', (await p.locator('.dish-note').first().innerText()).trim());
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=qty][data-id=pempek][data-d="1"]'); await p.waitForTimeout(300);
    console.log('dish card offers Fresh/Frozen:', (await p.locator('.frz-split').first().innerText()).replace(/\s+/g, ' '));
    await p.click('[data-act=frzq][data-id=siomay][data-k=frozen][data-d="1"]'); await p.click('[data-act=frzq][data-id=siomay][data-k=fresh][data-d="-1"]'); await p.waitForTimeout(200);
    await p.locator('.frz-split').first().screenshot({ path: `${OUT}/frozen-pick.png` });
    console.log('frozen siomay priced at £7 in the bag:', (await p.locator('#checkout .sum').innerText()).includes('£7'), '| siomay switched to:', (await p.locator('[data-act=frz][data-id=siomay]').innerText()).trim());
    await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(300);
    console.log('postage line:', (await p.locator('#checkout .sum').innerText()).replace(/\s+/g, ' '));
    await p.click('[data-act=place]'); await p.waitForTimeout(300);
    console.log('no address -> blocked:', await p.evaluate(() => window.__db.orders.filter((o) => o.fulfilment === 'post').length === 0));
    await p.fill('#f-a1', '1 Brick Lane'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'e1 6pu');
    await p.locator('#checkout').screenshot({ path: `${OUT}/post-checkout.png` });
    await p.click('[data-act=place]'); await p.waitForTimeout(600);
    const o = await p.evaluate(() => window.__db.orders.find((x) => x.fulfilment === 'post'));
    console.log('post order:', o && o.pickup, '| fee', o && o.post_fee, '| total', o && o.total, '| siomay', JSON.stringify(o && o.lines.find((l) => l.id === 'siomay')), '| sent frozen flag', JSON.stringify(o && o.lines.map((l) => l.frozen)));
    console.log('address saved on profile:', await p.evaluate(() => JSON.stringify(window.__db.profiles.find((x) => x.id === 'cust-1').address)));
    await ctx.close(); }

  // 2) Kitchen: typing a name suggests Tom; picking him fills his number and address; the order goes to him by post.
  { const { ctx, p } = await page({ ...devices['iPhone 13'] }, KIT, 'http://localhost:8765/?as=admin');
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=customer]')?.click()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    await p.click('[data-act=qty][data-id=batagor][data-d="1"]'); await p.waitForTimeout(300);
    await p.locator('#f-cfind').click(); await p.keyboard.type('to', { delay: 60 }); await p.waitForTimeout(150);
    console.log('suggestions for "to":', await p.locator('.who-hit b').allInnerTexts());
    await p.locator('#checkout').screenshot({ path: `${OUT}/kitchen-suggest.png` });
    await p.click('[data-act=cust-pick]'); await p.waitForTimeout(300);
    console.log('picked ->', (await p.locator('.who-card').innerText()).replace(/\s+/g, ' '));
    await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(300);
    console.log('address prefilled:', await p.inputValue('#f-a1'), await p.inputValue('#f-apc'));
    await p.fill('#f-asafe', 'Leave with neighbour at 14'); await p.fill('#f-cnote', 'Evri');
    await p.check('#f-calgasked'); await p.click('[data-act=place]'); await p.waitForTimeout(600);
    const sent = await p.evaluate(() => window.__korders.at(-1));
    console.log('sent member_id', sent.member_id, '| fulfilment', sent.fulfilment, '| postcode', sent.address && sent.address.postcode, '| safe', sent.address && sent.address.safe, '| kitchen note', sent.kitchen_note);
    // A customer reached only by Instagram.
    await p.click('[data-act=qty][data-id=cilok][data-d="1"]'); await p.waitForTimeout(200);
    await newCust(p); await p.fill('#f-cname', 'Rara'); await p.fill('#f-csocial', '@rara.eats'); await p.check('#f-calgasked');
    await p.click('[data-act=ship][data-v=pickup]'); await p.waitForTimeout(200);
    await p.click('[data-act=place]'); await p.waitForTimeout(600);
    console.log('Instagram-only customer accepted:', await p.evaluate(() => window.__korders.at(-1).social), '| new profile', await p.evaluate(() => window.__db.profiles.some((x) => x.name === 'Rara')));
    await ctx.close(); }

  // 3) Customers tab: add a customer, then edit them; menu editor has Frozen, note and postage settings.
  { const { ctx, p } = await page({ viewport: { width: 1440, height: 900 } }, KIT, 'http://localhost:8765/?as=admin');
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(400);
    console.log('tab label:', (await p.locator('#tabs [data-v=members]').innerText()).trim());
    await p.click('#tabs [data-v=members]'); await p.waitForTimeout(400);
    await p.click('[data-act=ce-new]'); await p.waitForTimeout(300);
    await p.fill('#ce-name', 'Ayu Lestari'); await p.fill('#ce-phone', '07700 900333');
    console.log('save bar while typing:', await p.isVisible('#savebar'));
    await p.fill('#ce-a1', '5 Mare St'); await p.fill('#ce-aCity', 'London'); await p.fill('#ce-aPc', 'E8 4RP');
    await p.screenshot({ path: `${OUT}/customer-add.png` });
    await p.click('[data-act=ce-save]'); await p.waitForTimeout(700);
    const ayu = await p.evaluate(() => window.__db.profiles.find((x) => x.name === 'Ayu Lestari'));
    console.log('added:', !!ayu, '| address', ayu && ayu.address.postcode, '| detail open', (await p.locator('.mem-id h2').innerText()).trim());
    await p.click('[data-act=ce-edit]'); await p.waitForTimeout(300);
    await p.fill('#ce-phone', '07700 900334'); await p.click('[data-act=ce-save]'); await p.waitForTimeout(700);
    console.log('edited phone:', await p.evaluate(() => window.__db.profiles.find((x) => x.name === 'Ayu Lestari').phone));
    await p.click('#tabs [data-v=menu]'); await p.waitForTimeout(500);
    await p.click('[data-act=me-sec][data-v=postage]'); await p.click('[data-act=me-dish][data-i="1"]'); await p.waitForTimeout(200);
    console.log('menu editor: dishes listed', await p.locator('.dish-row').count(), '| open dish has freeze + prep', await p.locator('[data-k=freeze]').count(), await p.locator('[data-k=prep]').count(), '| box sizes', await p.inputValue('#d-pnormal'), await p.inputValue('#d-pmedium'), await p.inputValue('#d-plarge'));
    await p.fill('#d-pmedium', '5.5'); await p.uncheck('#m-fr-1'); await p.fill('#m-prep-1', 'Fried'); await p.waitForTimeout(200);
    await p.click('[data-act=form-save]'); await p.waitForTimeout(700);
    const cfg = await p.evaluate(() => window.__db.menu_config[0].data);
    console.log('saved postage', JSON.stringify(cfg.postage), '| dish 2', JSON.stringify({ freeze: cfg.menu[1].freeze, prep: cfg.menu[1].prep }));
    // The kitchen changes a posted order's box size, and adds a kitchen note.
    await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(500);
    await p.selectOption('[data-act-change=postsize]', 'large'); await p.waitForTimeout(600);
    console.log('box -> large:', await p.evaluate(() => { const o = window.__db.orders[0]; return o.post_size + ' fee ' + o.post_fee + ' total ' + o.total; }));
    await p.click('[data-act=kn-open]'); await p.waitForTimeout(200); await p.fill('[data-kn]', 'Evri, atas nama Deden'); await p.click('[data-act=kn-save]'); await p.waitForTimeout(500);
    console.log('kitchen note saved:', await p.evaluate(() => window.__db.orders[0].kitchen_note), '| shown', (await p.locator('.kn').first().innerText()).replace(/\s+/g, ' '));
    await p.locator('.order').first().screenshot({ path: `${OUT}/kitchen-post-order.png` });
    await ctx.close(); }
  console.log('errors', errs); await b.close(); })();
