// Shared kit for the golden-path tests (not a test itself: the runner only picks up *.test.js).
// - startDb(): the fake database the journey starts from.
// - open(): a page on the fake Supabase with that database loaded, failing on page errors AND console errors.
// - carry(p): the database as the page left it, to hand to the next page (customer -> kitchen -> customer).
// - check()/known(): assertions. A failed check() fails the test; a known() is a bug already reported on main
//   that a sprint branch is fixing: it prints KNOWN BUG while it fails and FIXED once it passes, so flip it to
//   check() when the fix lands.
const { devices } = require('playwright'); const fs = require('fs');
const base = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
// After the mock builds its own sample data, swap in the carried database (in place: the mock keeps a reference).
const swap = `;(() => { const c = window.__carry; if (!c) return; const d = window.__db; for (const k of Object.keys(c)) { if (Array.isArray(d[k])) { d[k].length = 0; d[k].push(...c[k]); } else d[k] = c[k]; } })();`;
const PHONE = { ...devices['iPhone 13'] };
const money = (n) => '£' + (Math.round((+n || 0) * 100) / 100).toFixed(2).replace(/\.00$/, '');

function startDb() {
  const seed = new Function(fs.readFileSync(__dirname + '/seed.js', 'utf8').replace('window.__seed=', 'return '))();
  seed.menu.find((m) => m.id === 'siomay').frozenPrice = 7; // frozen siomay is cheaper
  const old = (u, name, i) => ({ id: `oct-${u}-${i}`, user_id: u, code: `SUJ-OCT${i}${u.slice(-1)}`, batch: 'b-2026-10-a', batch_title: 'October', lines: [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }], subtotal: 7.5, discount: 0, total: 7.5, post_fee: 0, pickup_id: 'ucl', pickup: 'UCL · Thu 8 Oct', fulfilment: 'pickup', name, note: '', use_reward: false, status: 'collected', created_at: new Date(Date.now() - (30 - i) * 864e5).toISOString() });
  return {
    menu_config: [{ id: 1, data: seed }],
    profiles: [
      { id: 'cust-1', name: 'Sari', phone: '+44 7700 900000', hometown: 'Jawa Barat', area: 'North London', wishes: ['Rendang'], wish_other: '', redeemed: 0 },
      { id: 'cust-2', name: 'Tom', phone: '+44 7700 900111', hometown: 'Not Indonesian, I just love the food', area: 'East London', wishes: [], wish_other: '', redeemed: 0 },
    ],
    // Sari has 5 stamps from October, so collecting today's pick-up order earns her the 6th and the reward.
    orders: [...[0, 1, 2, 3, 4].map((i) => old('cust-1', 'Sari', i)), old('cust-2', 'Tom', 9)],
    ratings: [],
  };
}

async function open(b, errs, { as, db, kitchen, opts, q = '' }) {
  const ctx = await b.newContext(opts || PHONE);
  await ctx.addInitScript(`window.__carry = ${JSON.stringify(db || null)};try{localStorage.setItem('suj.welcomed','1');sessionStorage.setItem('suj.algAsked','1');${kitchen ? "localStorage.setItem('suj.kuntil',String(Date.now()+20*60e3));localStorage.setItem('suj.kuid','admin-1');" : ''}}catch(e){}`);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' }));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: base + swap }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto(`http://localhost:8765/?as=${as}${q}`); await p.waitForTimeout(1200);
  return { ctx, p };
}
const carry = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__db)));

const fails = [];
function check(name, ok, detail) {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${!ok && detail !== undefined ? '  <- ' + String(detail).slice(0, 400) : ''}`);
  if (!ok) fails.push(name);
}
function known(name, ok, detail) {
  console.log(`${ok ? 'FIXED' : 'KNOWN BUG on main'}  ${name}${!ok && detail !== undefined ? '  <- ' + String(detail).slice(0, 200) : ''}`);
}
function report(errs) {
  console.log(`${fails.length} failed check${fails.length === 1 ? '' : 's'}`);
  console.log('errors', [...errs, ...fails.map((f) => 'check: ' + f)]);
}
module.exports = { base, swap, PHONE, money, startDb, open, carry, check, known, report };
