// Golden path, end to end: a customer pre-orders (pick-up, then post with fresh and frozen and the deal), the
// kitchen sees both, records payment, edits one (extra dish, price adjustment), changes its box size, cooks from
// the Cook list, marks them ready and collected, and the stamp lands on the Joy Card. The kitchen then places an
// order for an existing customer and for a new one. Money, statuses and counts are checked on every page they
// show up on (Orders, Cook list, Recap, Customers, Joy Card), and against what was saved.
//
// One fake database is carried from page to page (customer -> kitchen -> customer), so each step sees what the
// step before it saved. Unlike older tests this one asserts: a failed check is added to the final "errors" line,
// so the runner marks the test FAIL.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const newCust = async (p) => { if (!(await p.locator('#f-cname').count())) { await p.click('[data-act=cust-new]'); await p.waitForTimeout(150); } };
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const { carry, startDb, PHONE, open, money, check, known, report } = require('./golden-kit.js');

(async () => {
  const b = await chromium.launch(); const errs = [];
  let db = startDb();
  const text = async (p, sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const order = (db, code) => db.orders.find((o) => o.code === code);

  // ---------- 1. Sari pre-orders: first for pick-up ----------
  let codeA, codeB;
  { const { ctx, p } = await open(b, errs, { as: 'cust', db, opts: PHONE });
    check('customer: no Maheera button', !(await p.locator('#mhbtn').isVisible().catch(() => false)));
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=qty][data-id=siomay][data-d="1"]');
    await p.click('[data-act=qty][data-id=pempek][data-d="1"]'); await p.waitForTimeout(300);
    const sum = await text(p, '#checkout .sum');
    console.log('A checkout:', sum);
    check('A checkout shows 2× Siomay £16', /2× Siomay.*£16/.test(sum), sum);
    check('A checkout shows no deal (deals are Chef-only)', !/deal|off/i.test(sum), sum);
    check('A checkout total £26', /Total £26\b/.test(sum), sum);
    await p.fill('#f-name', 'Sari'); await p.fill('#f-phone', '+44 7700 900000');
    await p.check('#pk-ucl'); await p.waitForTimeout(100);
    check('A place button says £26', /£26\b/.test(await text(p, '[data-act=place]')), await text(p, '[data-act=place]'));
    await p.click('[data-act=place]'); await p.waitForTimeout(800);
    db = await carry(p);
    const a = db.orders.at(-1); codeA = a.code;
    console.log('A saved:', JSON.stringify({ code: a.code, sub: a.subtotal, disc: a.discount, fee: a.post_fee, total: a.total, pickup: a.pickup, status: a.status }));
    check('A saved subtotal 26, no deal, total 26', a.subtotal === 26 && a.discount === 0 && a.total === 26 && a.post_fee === 0, JSON.stringify(a));
    check('A saved as pick-up at UCL, new', a.fulfilment === 'pickup' && a.pickup_id === 'ucl' && a.status === 'new', a.pickup);

    // ---------- 2. ...then by post: frozen siomay, fresh batagor, two deals ----------
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    for (let i = 0; i < 3; i++) { await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=qty][data-id=batagor][data-d="1"]'); }
    await p.waitForTimeout(200);
    // All three siomay frozen: move them one by one from Fresh to Frozen with the dish's steppers.
    for (let i = 0; i < 3; i++) { await p.click('[data-act=frzq][data-id=siomay][data-k=frozen][data-d="1"]'); await p.click('[data-act=frzq][data-id=siomay][data-k=fresh][data-d="-1"]'); }
    await p.waitForTimeout(200);
    check('B no frozen batagor', (await p.locator('[data-act=frz][data-id=batagor][aria-pressed=true]').count()) === 0);
    await p.click('[data-act=ship][data-v=post]'); await p.waitForTimeout(300);
    await p.fill('#f-a1', '1 Brick Lane'); await p.fill('#f-acity', 'London'); await p.fill('#f-apc', 'e1 6pu'); await p.waitForTimeout(150);
    const sumB = await text(p, '#checkout .sum');
    console.log('B checkout:', sumB);
    check('B frozen siomay at £7 each (3× = £21)', /3× Siomay.*£21/.test(sumB), sumB);
    check('B fresh batagor 3× = £24', /3× Batagor.*£24/.test(sumB), sumB);
    check('B no deal for 6 items', !/deal/i.test(sumB), sumB);
    // Postage is set by the kitchen: checkout says so and totals without it.
    check('B postage "we\u2019ll confirm", no amount', /Postage we\u2019ll confirm/.test(sumB), sumB);
    check('B total before postage £45', /Total before postage £45\b/.test(sumB), sumB);
    check('B place button: £45 + postage', /£45 \+ postage/.test(await text(p, '[data-act=place]')), await text(p, '[data-act=place]'));
    await p.fill('#f-anote', 'Royal Mail Tracked only, please');
    await p.locator('#checkout').screenshot({ path: `${OUT}/golden-checkout-post.png` });
    await p.click('[data-act=place]'); await p.waitForTimeout(800);
    db = await carry(p);
    const o = db.orders.at(-1); codeB = o.code;
    console.log('B saved:', JSON.stringify({ code: o.code, sub: o.subtotal, disc: o.discount, fee: o.post_fee, total: o.total, pickup: o.pickup, lines: o.lines.map((l) => `${l.qty}×${l.id}@${l.price}${l.frozen ? '❄' : ''}`) }));
    check('B saved subtotal 45, no deal, postage tbc at £0, total 45', o.subtotal === 45 && o.discount === 0 && o.post_fee === 0 && o.post_size === 'tbc' && o.total === 45, JSON.stringify(o));
    check('B postage note saved with the address', o.address.note === 'Royal Mail Tracked only, please', JSON.stringify(o.address));
    check('B saved siomay frozen at £7, batagor fresh', o.lines.some((l) => l.id === 'siomay' && l.frozen && l.price === 7 && l.prep === 'Frozen') && o.lines.some((l) => l.id === 'batagor' && !l.frozen && l.price === 8));
    check('B postcode in capitals, address on profile', o.address.postcode === 'E1 6PU' && db.profiles.find((x) => x.id === 'cust-1').address?.postcode === 'E1 6PU');
    check('codes differ', codeA !== codeB, codeA + ' ' + codeB);
    // Her Joy Card already lists both, as new.
    await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(500);
    const mine = await p.locator('#orders').innerText();
    check('Joy Card lists both new orders', mine.includes('£26') && mine.includes('£45'), mine.slice(0, 200));
    check('Joy Card: B says hold on before paying (postage to come)', /Hold on before paying/i.test(mine), mine.slice(0, 300));
    await ctx.close(); }

  // ---------- 3. The kitchen: Orders, payment, edit, box size ----------
  { const { ctx, p } = await open(b, errs, { as: 'admin', db, kitchen: true, opts: PHONE });
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
    // Maheera & insights: one icon-only button at the top right, kitchen only; the bottom bar keeps five tabs.
    const tabsK = await p.locator('#tabs [data-act=tab]').evaluateAll((bs) => bs.map((x) => x.dataset.v));
    check('kitchen bar: Recap, Orders, Cook, Customers, Menu (no Maheera tab)', tabsK.join(',') === 'recap,orders,cook,members,menu', tabsK.join(','));
    const mb = p.locator('#mhbtn');
    check('kitchen: Maheera button visible', await mb.isVisible());
    const mbInfo = await mb.evaluate((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim(), label: e.getAttribute('aria-label') || '', svg: !!e.querySelector('svg'), left: r.left, right: r.right, top: r.top, w: innerWidth }; });
    check('Maheera button: icon only, no text', mbInfo.text === '' && mbInfo.svg, JSON.stringify(mbInfo));
    check('Maheera button: has an accessible name', /maheera/i.test(mbInfo.label), mbInfo.label);
    check('Maheera button: top right, inside the screen', mbInfo.left >= 0 && mbInfo.right <= mbInfo.w && mbInfo.left > mbInfo.w / 2 && mbInfo.top < 200, JSON.stringify(mbInfo));
    await mb.click(); await p.waitForTimeout(600);
    check('Maheera button opens Insights first', (await p.locator('[data-act=ktab-sub][data-v=insights][aria-selected=true]').count()) === 1 && (await mb.getAttribute('aria-pressed')) === 'true');
    await p.click('.mh-seg [data-act=ktab-sub][data-v=insights]'); await p.waitForTimeout(600);
    const ins = (await p.locator('#main').innerText()).replace(/\s+/g, ' ');
    check('Insights switch shows Insights, button still lit', (await p.locator('.mh-seg [data-v=insights][aria-selected=true]').count()) === 1 && (await mb.getAttribute('aria-pressed')) === 'true' && ins.length > 80, ins.slice(0, 120));
    await p.click('.mh-seg [data-act=ktab-sub][data-v=maheera]'); await p.waitForTimeout(400);
    check('switch back to Maheera', (await p.locator('.mh-seg [data-v=maheera][aria-selected=true]').count()) === 1);
    await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(500);
    check('leaving Maheera unlights the button', (await mb.getAttribute('aria-pressed')) === 'false');
    const chips = async () => Object.fromEntries((await p.locator('.chips [data-act=kfilter]').evaluateAll((bs) => bs.map((x) => [x.dataset.v || 'all', +x.querySelector('small').textContent]))));
    let c = await chips(); console.log('Orders chips:', JSON.stringify(c));
    check('Orders: this batch only (2), both new', c.all === 2 && c.new === 2 && c.collected === 0, JSON.stringify(c));
    const card = (code) => p.locator(`.order:has(.code:text-is("${code}"))`);
    const cardA = await card(codeA).innerText();
    check('Order A card shows £26 and no deal', cardA.includes('£26') && !cardA.includes('deal'), cardA.replace(/\s+/g, ' '));
    const cardB0 = (await card(codeB).innerText()).replace(/\s+/g, ' ');
    check('Order B card shows £45 + postage, to confirm', cardB0.includes('£45') && cardB0.includes('+ postage, to confirm'), cardB0);
    check('Order B card warns: set the postage first', /Set the postage before you send payment details/.test(cardB0), cardB0);
    check('Order B card shows the postage note', cardB0.includes('Royal Mail Tracked only'), cardB0);

    // Record payment for A.
    await card(codeA).locator('[data-act=pay-open]').click(); await p.waitForTimeout(300);
    const sheet = await text(p, '#paysheet');
    check('payment sheet shows A total £26', sheet.includes(codeA) && sheet.includes('total £26'), sheet);
    check('payment sheet prefills £26', (await p.inputValue('#ps-amount')) === '26', await p.inputValue('#ps-amount'));
    await p.click('[data-act=pay-method][data-v=bank]').catch(async () => p.locator('[data-act=pay-method]').first().click());
    await p.click('form[data-form=record-pay] button[type=submit]'); await p.waitForTimeout(600);
    db = await carry(p);
    let a = order(db, codeA);
    check('A paid: confirmed, £26 recorded', a.status === 'confirmed' && a.paid_amount === 26 && !!a.paid_at, JSON.stringify({ s: a.status, amt: a.paid_amount, m: a.paid_method }));
    check('A card says Paid £26', (await card(codeA).innerText()).includes('Paid £26'));

    // Edit B: one cilok more and a £2 discount.
    await card(codeB).locator('[data-act=order-edit]').click(); await p.waitForTimeout(400);
    await p.selectOption('[data-ed-act=add]', 'cilok'); await p.waitForTimeout(150);
    await p.locator('[data-ed=adj]').click(); await p.keyboard.type('-2'); await p.fill('[data-ed=why]', 'Loyal customer'); await p.waitForTimeout(150);
    const ed = await text(p, '.ed-sum');
    console.log('edit sheet:', ed);
    check('edit sheet: dishes £52.50, no deal, −£2, total £50.50 (postage not set yet)', /Dishes £52\.50/.test(ed) && !/deal/i.test(ed) && /£50\.50/.test(ed), ed);
    await p.locator('#editdlg .pin-card').screenshot({ path: `${OUT}/golden-edit.png` });
    await p.click('[data-ed-act=save]'); await p.waitForTimeout(700);
    db = await carry(p);
    let o = order(db, codeB);
    check('B saved after edit: sub 52.5, no deal, postage still tbc, adjust −2, total 50.5', o.subtotal === 52.5 && o.discount === 0 && o.post_fee === 0 && o.post_size === 'tbc' && o.adjust === -2 && o.total === 50.5, JSON.stringify({ s: o.subtotal, d: o.discount, f: o.post_fee, a: o.adjust, t: o.total }));
    check('B card shows £50.50 and the reason', /£50\.50/.test(await card(codeB).innerText()) && (await card(codeB).innerText()).includes('Loyal customer'));

    // Medium box: £5 postage, the adjustment stays.
    await card(codeB).locator('[data-act-change=postsize]').selectOption('medium'); await p.waitForTimeout(700);
    db = await carry(p); o = order(db, codeB);
    check('B medium box: fee 5, total 55.5 (adjustment kept)', o.post_size === 'medium' && o.post_fee === 5 && o.total === 55.5, JSON.stringify({ size: o.post_size, fee: o.post_fee, t: o.total }));
    const cb = await card(codeB).innerText();
    check('B card no longer warns about postage once the box is set', !/Set the postage before/.test(cb), cb.replace(/\s+/g, ' '));
    check('B card shows £55.50 incl. £5 postage', cb.includes('£55.50') && cb.includes('incl. £5 postage'), cb.replace(/\s+/g, ' '));
    // Invoice adds up.
    await card(codeB).locator('[data-act=invoice-open]').click(); await p.waitForTimeout(400);
    const inv = (await p.locator('.inv-t tfoot').innerText()).replace(/\s+/g, ' ');
    console.log('B invoice:', inv);
    check('B invoice: subtotal £52.50, postage £5, −£2, total £55.50', inv.includes('£52.50') && /£5\b/.test(inv) && inv.includes('£55.50') && inv.includes('Loyal customer'), inv);
    await p.click('[data-act=invoice-close]'); await p.waitForTimeout(200);
    await card(codeB).locator('[data-act=pay-open]').click(); await p.waitForTimeout(300);
    check('payment sheet prefills B £55.50', (await p.inputValue('#ps-amount')) === '55.5', await p.inputValue('#ps-amount'));
    await p.click('form[data-form=record-pay] button[type=submit]'); await p.waitForTimeout(600);
    db = await carry(p);
    check('B paid: confirmed, £55.50 recorded', order(db, codeB).status === 'confirmed' && order(db, codeB).paid_amount === 55.5);
    c = await chips(); console.log('Orders chips after payment:', JSON.stringify(c));
    check('Orders: 2 confirmed, 0 new', c.confirmed === 2 && c.new === 0, JSON.stringify(c));
    await p.screenshot({ path: `${OUT}/golden-orders.png`, fullPage: true });

    // ---------- 4. Cook list ----------
    await p.evaluate(() => document.querySelector('#tabs [data-v=cook]')?.click()); await p.waitForTimeout(500);
    const tiles = Object.fromEntries(await p.locator('.cook-tiles .ct').evaluateAll((ts) => ts.map((t) => [t.querySelector('span').textContent.replace(/[^a-z ]/gi, ' ').trim().split(/\s+/).slice(0, t.classList.contains('ct-req') ? 2 : 1).join(' '), +t.querySelector('b').dataset.count])));
    console.log('Cook tiles:', JSON.stringify(tiles));
    check('Cook: 2 bags, 10 portions, 7 fresh, 3 frozen', tiles.bags === 2 && tiles.portions === 10 && tiles.fresh === 7 && tiles.frozen === 3, JSON.stringify(tiles));
    const items = Object.fromEntries(await p.locator('.cook-item').evaluateAll((xs) => xs.map((x) => [x.querySelector('.ci-n b').textContent, +x.querySelector('.ci-t').dataset.count])));
    console.log('Cook dishes:', JSON.stringify(items));
    check('Cook: Siomay 5, Batagor 3, Pempek 1, Cilok 1', items.Siomay === 5 && items.Batagor === 3 && items.Pempek === 1 && items.Cilok === 1, JSON.stringify(items));
    const seg = Object.fromEntries(await p.locator('[data-act=cookway]').evaluateAll((bs) => bs.map((x) => [x.dataset.v, +x.querySelector('small').textContent])));
    check('Cook: 1 pick-up, 1 post', seg.pickup === 1 && seg.post === 1 && seg.all === 2, JSON.stringify(seg));
    await p.screenshot({ path: `${OUT}/golden-cook.png`, fullPage: true });
    // Newer builds tick each bag as packed first (an allergy bag asks to confirm its label); older ones don't.
    for (let i = 0; i < 6; i++) {
      const box = p.locator('.bag-card [data-act=pack][aria-checked=false]:not([disabled])').first();
      if (!(await box.count())) break;
      await box.click(); await p.waitForTimeout(400);
      if (await box.count() && (await box.getAttribute('class') || '').includes('ask')) { await box.click(); await p.waitForTimeout(400); }
    }
    if (await p.locator('[data-act=pack]').count()) check('Cook: every bag ticked as packed', (await p.locator('.bag-card [data-act=pack][aria-checked=true]').count()) === 2);
    const readyBtns = await p.locator('[data-act=ready-all]').allInnerTexts();
    check('Cook offers a "Mark … ready/packed" button for each place', readyBtns.length === 2 && readyBtns.every((t) => /^Mark 1 /.test(t)), readyBtns.join(' | '));
    for (let i = 0; i < 4 && (await p.locator('[data-act=ready-all]').count()); i++) { await p.locator('[data-act=ready-all]').first().click(); await p.waitForTimeout(700); }
    db = await carry(p);
    check('Cook "Mark ready/packed": both ready', order(db, codeA).status === 'ready' && order(db, codeB).status === 'ready', order(db, codeA).status + ' ' + order(db, codeB).status);
    check('Cook bags now say Ready', (await p.locator('.bag-card .pill.ready').count()) === 2);

    // ---------- 5. Handed over and posted: stamps ----------
    await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(500);
    await card(codeA).locator('[data-act=status][data-s=collected]').click(); await p.waitForTimeout(600);
    await card(codeB).locator('[data-act=status][data-s=collected]').click(); await p.waitForTimeout(600);
    db = await carry(p);
    check('both collected', order(db, codeA).status === 'collected' && order(db, codeB).status === 'collected');
    c = await chips(); check('Orders: 2 collected', c.collected === 2 && c.all === 2, JSON.stringify(c));
    // Totals don't move when the status does.
    check('totals unchanged after collection', order(db, codeA).total === 26 && order(db, codeB).total === 55.5);

    // ---------- 6. The kitchen orders for Tom (existing) and Ayu (new) ----------
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=customer]')?.click()); await p.waitForTimeout(950);
    check('kitchen in Cashier view: Maheera mark shown, same as Chef', await p.locator('#mhbtn').isVisible());
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(600);
    await p.click('[data-act=qty][data-id=batagor][data-d="1"]'); await p.click('[data-act=qty][data-id=cilok][data-d="1"]'); await p.click('[data-act=qty][data-id=cilok][data-d="1"]'); await p.waitForTimeout(200);
    const sumT = await text(p, '#checkout .sum');
    check('Tom checkout: £23, no deal', !/deal/i.test(sumT) && /Total £23\b/.test(sumT), sumT);
    await newCust(p); await p.fill('#f-cname', 'Tom'); await p.fill('#f-cphone', '07700 900111'); await p.waitForTimeout(150);
    const match = await text(p, '#cust-match');
    console.log('Tom match:', match);
    check('existing customer Tom is recognised', /Tom/.test(match) && !/new/i.test(match.split('.')[0]), match);
    if (await p.locator('#pk-imperial').count()) await p.check('#pk-imperial');
    await p.check('#f-calgasked'); await p.click('[data-act=place]'); await p.waitForTimeout(700);
    db = await carry(p);
    let t = db.orders.at(-1);
    console.log('Tom order:', JSON.stringify({ user: t.user_id, sub: t.subtotal, disc: t.discount, total: t.total, pickup: t.pickup }));
    check('Tom order on his card (cust-2), total 23', t.user_id === 'cust-2' && t.subtotal === 23 && t.discount === 0 && t.total === 23, JSON.stringify(t));
    const profilesBefore = db.profiles.length;
    await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.waitForTimeout(200);
    await newCust(p); await p.fill('#f-cname', 'Ayu'); await p.fill('#f-cphone', '+44 7700 900222'); await p.waitForTimeout(150);
    console.log('Ayu match:', await text(p, '#cust-match'));
    if (await p.locator('#pk-n12').count()) await p.check('#pk-n12');
    await p.check('#f-calgasked'); await p.click('[data-act=place]'); await p.waitForTimeout(700);
    db = await carry(p);
    t = db.orders.at(-1);
    const ayu = db.profiles.find((x) => x.name === 'Ayu');
    check('Ayu gets a new Joy Card', !!ayu && db.profiles.length === profilesBefore + 1);
    check('Ayu order on her card, £8, new', ayu && t.user_id === ayu.id && t.total === 8 && t.status === 'new', JSON.stringify(t));

    // Ayu would rather have it posted: the kitchen edits it. The sheet's estimate must match what's saved.
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
    await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(500);
    await card(t.code).locator('[data-act=order-edit]').click(); await p.waitForTimeout(300);
    await p.click('[data-ed-act=way][data-v=post]'); await p.waitForTimeout(200);
    await p.fill('[data-ed=a1]', '5 Mare St'); await p.fill('[data-ed=aCity]', 'London'); await p.fill('[data-ed=aPc]', 'E8 4RP'); await p.waitForTimeout(150);
    const edAyu = (await p.locator('.ed-sum').innerText()).replace(/\s+/g, ' ');
    await p.click('[data-ed-act=save]'); await p.waitForTimeout(700);
    db = await carry(p); const ay = order(db, t.code);
    console.log('Ayu to post: sheet', edAyu, '| saved', JSON.stringify({ size: ay.post_size, fee: ay.post_fee, total: ay.total }));
    check('Ayu now posted, postage to confirm, total still £8', ay.fulfilment === 'post' && ay.post_size === 'tbc' && ay.post_fee === 0 && ay.total === 8, JSON.stringify(ay));
    check('edit sheet (pick-up -> post) shows the total that gets saved', edAyu.includes(money(ay.total)) && !/Postage £\d/.test(edAyu), edAyu);

    // ---------- 7. Recap and Orders agree ----------
    await p.evaluate(() => document.querySelector('[data-act=view][data-v=kitchen]')?.click()); await p.waitForTimeout(950);
    await p.evaluate(() => document.querySelector('#tabs [data-v=orders]')?.click()); await p.waitForTimeout(500);
    c = await chips(); console.log('Orders chips at the end:', JSON.stringify(c));
    check('Orders: 4 in batch, 2 new, 2 collected', c.all === 4 && c.new === 2 && c.collected === 2, JSON.stringify(c));
    await p.evaluate(() => document.querySelector('#tabs [data-v=recap]')?.click()); await p.waitForTimeout(800);
    const rtext = await p.locator('#recaptext').innerText();
    console.log('Recap text:\n' + rtext.split('\n').map((l) => '  ' + l).join('\n'));
    const live = db.orders.filter((x) => x.batch === 'b-2026-11-a' && x.status !== 'cancelled');
    const rev = live.reduce((s, x) => s + x.total, 0), paid = live.filter((x) => x.status !== 'new').reduce((s, x) => s + x.total, 0);
    check('Recap revenue = sum of saved totals (£112.50)', rev === 112.5 && rtext.includes(`Revenue: ${money(rev)}`), `${money(rev)} | ${rtext.split('\n')[1]}`);
    check('Recap paid £81.50, waiting £31', paid === 81.5 && rtext.includes('Paid: £81.50') && rtext.includes('Waiting for payment: £31'), rtext.split('\n')[2]);
    check('Recap statuses New 2 · Collected 2', rtext.includes('New 2 · Confirmed 0 · Ready 0 · Collected 2'), rtext.split('\n')[3]);
    check('Recap leaves out the October batch', rtext.includes('Orders: 4 '), rtext.split('\n')[1]);
    const st = Object.fromEntries(await p.locator('.rc-status button').evaluateAll((bs) => bs.map((x) => [x.className.replace('st-', ''), +x.querySelector('b').dataset.count])));
    check('Recap status tiles match Orders', st.new === c.new && st.collected === c.collected && st.confirmed === c.confirmed && st.ready === c.ready, JSON.stringify(st));
    const hero = await p.locator('.rc-hero b').getAttribute('data-count');
    check('Recap hero revenue 112.5', +hero === 112.5, hero);
    await p.screenshot({ path: `${OUT}/golden-recap.png`, fullPage: true });
    // Cook list now: Tom and Ayu's bags too (4 bags), still none from October.
    await p.evaluate(() => document.querySelector('#tabs [data-v=cook]')?.click()); await p.waitForTimeout(500);
    const bags = +(await p.locator('.cook-tiles .ct b').first().getAttribute('data-count'));
    check('Cook list: 4 bags', bags === 4, String(bags));

    // ---------- 8. Customers: Sari has her sixth stamp ----------
    await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(500);
    await p.locator('.mem:has-text("Sari") [data-act=member-open]').first().click(); await p.waitForTimeout(500);
    const det = (await p.locator('#main').innerText());
    check('Customers: Sari has a reward ready', /Reward ready/.test(det), det.slice(0, 300).replace(/\s+/g, ' '));
    check('Customers: Sari shows 7 collected', /7/.test(det), det.slice(0, 300).replace(/\s+/g, ' '));
    // Tom (1 stamp) still has the reward stamp to look forward to.
    await p.evaluate(() => document.querySelector('#tabs [data-v=members]')?.click()); await p.waitForTimeout(400);
    if (await p.locator('[data-act=member-back]').count()) { await p.locator('[data-act=member-back]').first().click(); await p.waitForTimeout(300); }
    await p.locator('[data-act=member-open][aria-label="Open Tom"]').first().click(); await p.waitForTimeout(500);
    const gift = await p.locator('.dr-stamps .ds').last().evaluate((e) => e.textContent + ' ' + (e.title || '')).catch(() => '(no stamps found)');
    check('Customers: last stamp is the Surprise, not FREE', /surprise/i.test(gift) && !/free/i.test(gift), gift);
    await ctx.close(); }

  // ---------- 9. Sari's Joy Card ----------
  { const { ctx, p } = await open(b, errs, { as: 'cust', db, opts: PHONE });
    await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(700);
    const joy = (await p.locator('.joy').innerText()).replace(/\s+/g, ' ');
    console.log('Joy Card:', joy);
    check('Joy Card: 6 of 6 stamps, 7 collected (5 in October + 2 today)', /6 of 6 stamps/.test(joy) && /7 orders collected/.test(joy), joy);
    check('Joy Card: reward ready', /reward is ready|Reward ready|card is full/i.test(joy), joy);
    check('Joy Card: reward reads "Surprise"', /surprise/i.test(joy), joy);
    check('Joy Card never says "free"', !/free/i.test(joy), joy.match(/.{0,30}free.{0,30}/i)?.[0]);
    const page = (await p.locator('#main').innerText());
    check('Joy Card page never says "free" once the reward is ready', !/\bfree\b/i.test(page), page.match(/.{0,40}\bfree\b.{0,40}/i)?.[0]);
    const mine = (await p.locator('#orders').innerText()).replace(/\s+/g, ' ');
    check('My orders: A £26 and B £55.50, both collected', mine.includes('£26') && mine.includes('£55.50'), mine.slice(0, 300));
    check('My orders: Tom\'s order not on Sari\'s card', !mine.includes('£23'));
    await p.screenshot({ path: `${OUT}/golden-joycard.png`, fullPage: true });
    // The reward offers itself at checkout.
    await p.evaluate(() => document.querySelector('#tabs [data-v=order], .tab-order')?.click()); await p.waitForTimeout(500);
    await p.click('[data-act=qty][data-id=cilok][data-d="1"]'); await p.waitForTimeout(200);
    check('checkout offers the Joy Card reward', (await p.locator('#f-reward').count()) === 1);
    check('checkout reward hint never says "free"', !/free/i.test(await p.locator('label:has(#f-reward)').innerText().catch(() => '')), await p.locator('label:has(#f-reward)').innerText().catch(() => ''));
    await ctx.close(); }

  report(errs); await b.close();
})();
