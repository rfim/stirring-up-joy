// Every customer and kitchen page at phone widths 360 and 390 (light) and 390 dark, plus desktop 1440 light and
// dark: no sideways scroll, nothing wider than the screen, and no page or console error on any of them.
// Runs on the golden-path database with orders in every state (new, confirmed, ready, collected, cancelled; pick-up
// and post; frozen; allergy note; kitchen adjustment), so the busiest version of each page is the one measured.
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const { startDb, open, check, report } = require('./golden-kit.js');

function busyDb() {
  const db = startDb();
  const mk = (i, u, name, status, extra = {}) => ({ id: 'nov-' + i, user_id: u, code: 'SUJ-NOV' + i, batch: 'b-2026-11-a', batch_title: 'Street food, sambal & martabak manis', lines: [{ id: 'siomay', name: 'Siomay', price: 8, qty: 2, frozen: false, prep: 'Fresh' }, { id: 'mm-meses-keju-kacang', name: 'Martabak Manis Meses Keju Kacang', price: 17, qty: 1, frozen: false, prep: 'Fresh' }], subtotal: 33, discount: 1, total: 32, post_fee: 0, post_size: 'normal', pickup_id: 'n12', pickup: 'N12 (North Finchley) · By appointment', fulfilment: 'pickup', name, note: '', kitchen_note: '', adjust: 0, adjust_reason: '', use_reward: false, status, created_at: new Date(Date.now() - i * 36e5).toISOString(), ...extra });
  db.orders.push(
    mk(1, 'cust-1', 'Sari', 'new', { note: 'ALLERGIES: Peanuts, Sesame\nNo chilli on the siomay please, my nan is visiting and she has opinions', paid_claimed_at: new Date().toISOString() }),
    mk(2, 'cust-1', 'Sari', 'confirmed', { fulfilment: 'post', pickup_id: 'post', pickup: 'Post · E1 6PU', post_fee: 5, post_size: 'medium', total: 37, address: { line1: 'Flat 12, Very Long Building Name House', line2: '123 Extraordinarily Long Road Name', city: 'London', postcode: 'E1 6PU', phone: '07700 900999', safe: 'Behind the green bin by the side gate' }, kitchen_note: 'Evri, atas nama Deden', paid_at: new Date().toISOString(), paid_method: 'bank', paid_amount: 37 }),
    mk(3, 'cust-2', 'Tom Wolstenholme-Fairweather', 'ready', { lines: [{ id: 'siomay', name: 'Siomay', price: 7, qty: 4, frozen: true, prep: 'Frozen' }], adjust: -2, adjust_reason: 'Diskon', total: 25 }),
    mk(4, 'cust-2', 'Tom Wolstenholme-Fairweather', 'collected'),
    mk(5, 'cust-1', 'Sari', 'cancelled'),
  );
  return db;
}

(async () => {
  const b = await chromium.launch(); const errs = [];
  const db = busyDb();
  const sizes = [['360', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }], ['390-dark', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, colorScheme: 'dark' }], ['1440', { viewport: { width: 1440, height: 900 } }], ['1440-dark', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }]];
  // Elements sticking out past the right edge (ignoring ones inside something that scrolls sideways on purpose).
  // Waits for running animations first: an entrance mid-slide is not a layout bug.
  const measure1 = (p) => p.evaluate(async () => {
    await Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 2000))]);
    const W = document.documentElement.clientWidth, over = [];
    for (const el of document.querySelectorAll('#main *, #tabs *, #cartbar *')) {
      const r = el.getBoundingClientRect(); if (!r.width || r.right <= W + 1) continue;
      let s = el.parentElement, clipped = false; while (s && s !== document.body) { const cs = getComputedStyle(s); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { clipped = true; break; } s = s.parentElement; }
      if (!clipped) over.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ' "' + (el.textContent || '').trim().slice(0, 30) + '" ' + Math.round(r.right - W) + 'px');
    }
    return { scroll: document.documentElement.scrollWidth - window.innerWidth, over: [...new Set(over)].slice(0, 5) };
  });
  // Something past the edge for a moment on first paint isn't a layout bug; measure again before failing.
  const measure = async (p) => { const m = await measure1(p); if (m.scroll <= 0 && !m.over.length) return m; await p.waitForTimeout(800); const m2 = await measure1(p); if (m2.scroll <= 0 && !m2.over.length) console.log('note: settled after a moment:', JSON.stringify(m)); return m2; };
  // A page that can't be reached fails the test: a renamed tab must not quietly drop out of the sweep.
  const go = async (p, sel) => { const found = await p.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel); if (!found) check(`can reach ${sel}`, false); await p.waitForTimeout(/data-act=view/.test(sel) ? 950 : 500); };
  // Maheera is a button at the top right (#mhbtn) on newer builds, a tab on older ones.
  const kpage = (t) => (t === 'maheera' ? '#mhbtn, #tabs [data-v=maheera]' : `#tabs [data-v=${t}]`);
  for (const [label, opts] of sizes) {
    const shot = label === '390' || label === '1440-dark';
    // Customer pages, with something in the bag.
    { const { ctx, p } = await open(b, errs, { as: 'cust', db, opts });
      for (const t of ['home', 'order', 'card', 'vote']) {
        await go(p, `#tabs [data-v=${t}]`);
        if (t === 'order') { await p.click('[data-act=qty][data-id=mm-meses-keju-kacang][data-d="1"]'); await p.click('[data-act=qty][data-id=siomay][data-d="1"]'); await p.click('[data-act=ship][data-v=post]').catch(() => {}); await p.waitForTimeout(300); }
        if (t === 'home') check(`${label} customer: no Maheera button`, !(await p.locator('#mhbtn').isVisible()));
        const m = await measure(p);
        check(`${label} customer ${t}: no sideways scroll`, m.scroll <= 0 && !m.over.length, JSON.stringify(m));
        if (shot) await p.screenshot({ path: `${OUT}/golden-${label}-cust-${t}.png`, fullPage: true });
      }
      await ctx.close(); }
    // Kitchen pages.
    { const { ctx, p } = await open(b, errs, { as: 'admin', db, kitchen: true, opts });
      await go(p, '[data-act=view][data-v=kitchen]');
      const mh = await p.evaluate(() => { const e = document.querySelector('#mhbtn'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: document.documentElement.clientWidth, h: Math.round(r.height) }; });
      check(`${label} kitchen Maheera button inside the screen`, !!mh && mh.l >= 0 && mh.r <= mh.w && mh.h >= 24, JSON.stringify(mh));
      for (const t of ['maheera', 'recap', 'orders', 'cook', 'members', 'menu']) {
        await go(p, kpage(t));
        if (t === 'cook') { await p.locator('.cook-item [data-act=cookopen]').first().click().catch(() => {}); await p.waitForTimeout(300); }
        const m = await measure(p);
        check(`${label} kitchen ${t}: no sideways scroll`, m.scroll <= 0 && !m.over.length, JSON.stringify(m));
        if (shot) await p.screenshot({ path: `${OUT}/golden-${label}-kit-${t}.png`, fullPage: true });
      }
      // A customer's page and the order edit sheet.
      await go(p, '#tabs [data-v=members]');
      await p.locator('[data-act=member-open][aria-label="Open Tom"]').first().click().catch(() => {}); await p.waitForTimeout(400);
      let m = await measure(p); check(`${label} kitchen customer page: no sideways scroll`, m.scroll <= 0 && !m.over.length, JSON.stringify(m));
      await go(p, '#tabs [data-v=orders]');
      await p.locator('[data-act=order-edit]').first().click(); await p.waitForTimeout(400);
      m = await p.evaluate(() => { const c = document.querySelector('#editdlg .pin-card'); const r = c && c.getBoundingClientRect(); return { scroll: document.documentElement.scrollWidth - window.innerWidth, dlg: r ? Math.round(r.right - document.documentElement.clientWidth) : null }; });
      check(`${label} order edit sheet fits`, m.scroll <= 0 && m.dlg !== null && m.dlg <= 0, JSON.stringify(m));
      if (shot) await p.screenshot({ path: `${OUT}/golden-${label}-kit-edit.png` });
      await ctx.close(); }
  }
  report(errs); await b.close();
})();
