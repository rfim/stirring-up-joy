// The maheera Edge Function itself, run in Node with Deno, Supabase and the network stubbed.
// Maheera's rows below use the live column names; Neon Auth follows the managed Better Auth flow
// (sign-in cookie, then the JWT in get-session's set-auth-jwt header).
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const src = fs.readFileSync(path.join(__dirname, '../../supabase/functions/maheera/index.ts'), 'utf8')
  .replace(/^import \{ createClient \} from .*$/m, 'const createClient = (globalThis as any).__createClient;');
fs.writeFileSync(path.join(OUT, 'maheera-fn.mts'), src);
fs.writeFileSync(path.join(OUT, 'maheera-fn-harness.mjs'), String.raw`
let handler; const envs = { SUPABASE_URL: 'x', SUPABASE_ANON_KEY: 'k', MAHEERA_AUTH_URL: 'https://auth.test/maheera/auth', MAHEERA_DATA_API_URL: 'https://data.test/maheera/rest/v1', MAHEERA_STIR_EMAIL: 'stir@example.com', MAHEERA_STIR_PASSWORD: 'not-a-real-password' };
globalThis.Deno = { env: { get: (k) => envs[k] }, serve: (h) => { handler = h; } };
globalThis.__createClient = (u, k, o) => { const tok = o.global.headers.Authorization; return { auth: { getUser: async () => tok === 'Bearer bad' ? { data: null, error: { message: 'bad' } } : { data: { user: { id: 'u' } }, error: null } }, rpc: async (n) => ({ data: n === 'is_admin' && tok === 'Bearer admin', error: null }) }; };
const R = '7d1e0c52-0000-4000-8000-000000000001', exp = Math.floor(Date.now() / 1000) + 900;
const jwt = 'h.' + Buffer.from(JSON.stringify({ exp })).toString('base64url') + '.s';
const rows = {
  batches: [{ restaurant_id: R, batch_ref: 'b-2026-11-a', title: 'Street food, sambal & martabak manis', open: true, closes_at: '2026-11-03T21:00:00Z', updated_at: '2026-10-30T10:00:00Z' }],
  batch_requirements: [{ restaurant_id: R, batch_ref: 'b-2026-11-a', ingredient_id: 'i1', ingredient: 'Peanuts', base_unit: 'g', required: 2000, on_hand: 250, shortfall: 1750 }, { restaurant_id: R, batch_ref: 'b-2026-11-a', ingredient_id: 'i2', ingredient: 'Eggs', base_unit: 'each', required: 24, on_hand: 30, shortfall: 0 }],
  stock_on_hand: [{ restaurant_id: R, ingredient_id: 'i1', name: 'Peanuts', base_unit: 'g', category: 'Dry goods', avg_cost: 0.006, par_level: 1000, reorder_qty: 2000, on_hand: 250, value_gbp: 1.5, below_par: true }],
  dish_performance: [{ restaurant_id: R, item_id: 'martabak', name: 'Martabak manis', category: 'Sweet', price: 9, qty: 0, gross: 0, net: 0, cogs: null, margin_pct: null, avg_stars: null, ratings: 0 }, { restaurant_id: R, item_id: 'pempek', name: 'Pempek', category: 'Street food', price: 10, qty: 12, gross: 120, net: 120, cogs: 41.52, margin_pct: 65.4, avg_stars: 4.8, ratings: 5 }],
  payments: [{ restaurant_id: R, source_ref: 'SUJ-7K2QF', method: 'bank_transfer', amount: 23, paid_at: '2026-10-30T09:00:00Z', reconciled: false }],
};
const log = []; let down = false, signIns = 0;
globalThis.fetch = async (url, init = {}) => {
  const short = (init.method || 'GET') + ' ' + url.replace(/https:\/\/[^/]+/, ''); log.push(short);
  const J = (b, s = 200, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', ...h } });
  if (down) return J({}, 500);
  const origin = init.headers?.Origin;
  if (url.endsWith('/sign-in/email')) { signIns++; const b = JSON.parse(init.body); if (origin !== 'https://rfim.github.io' || b.email !== envs.MAHEERA_STIR_EMAIL) return J({}, 403); return J({ user: {} }, 200, { 'set-cookie': '__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure' }); }
  if (url.endsWith('/get-session')) return init.headers?.Cookie?.includes('session_token=abc') && origin ? J({ session: {} }, 200, { 'set-auth-jwt': jwt }) : J(null, 401);
  if (init.headers?.Authorization !== 'Bearer ' + jwt) return J({}, 401);
  const u = new URL(url), view = u.pathname.split('/').pop();
  if (view === 'daily_brief') { const a = JSON.parse(init.body); return J(a.p_restaurant === R && /^\d{4}-\d{2}-\d{2}$/.test(a.p_day) ? { summary: 'Buy peanuts.' } : null, a.p_restaurant === R ? 200 : 400); }
  let out = rows[view]; if (!out) return J({ message: 'not allowed' }, 404);
  for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit'].includes(k)) continue; const [op, val] = v.split(/\.(.*)/s); if (op !== 'eq') return J({}, 400); out = out.filter((r) => String(r[k]) === val); }
  return J(out);
};
await import('./maheera-fn.mts');
const call = async (tok, body = { action: 'overview' }) => { const r = await handler(new Request('https://f/maheera', { method: 'POST', headers: tok ? { Authorization: tok } : {}, body: JSON.stringify(body) })); return [r.status, await r.json()]; };
console.log('no token ->', (await call())[0], '| bad token ->', (await call('Bearer bad'))[0], '| customer ->', (await call('Bearer cust'))[0], '| unknown action ->', (await call('Bearer admin', { action: 'sql', q: 'select 1' }))[0]);
const [st, d] = await call('Bearer admin');
console.log('admin ->', st, '| batch', JSON.stringify(d.batch));
console.log('shopping', JSON.stringify(d.shopping));
console.log('stock', JSON.stringify(d.stock));
console.log('dishes', JSON.stringify(d.dishes.map((x) => [x.dish, x.cost && +x.cost.toFixed(2), x.marginPct])));
console.log('payments', JSON.stringify(d.payments), '| brief', JSON.stringify(d.brief));
console.log('Neon Auth sign-ins for 6 parallel reads:', signIns, '| requests', log.join(' | '));
log.length = 0; await call('Bearer admin'); console.log('second call reuses the JWT (no new sign-in):', signIns === 1, '| requests', log.length);
down = true; console.log('Maheera down ->', JSON.stringify(await call('Bearer admin')));
`);
const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', path.join(OUT, 'maheera-fn-harness.mjs')], { encoding: 'utf8' });
const lines = (r.stdout + r.stderr).trim();
console.log(lines.split('\n').filter((l) => !/^maheera /.test(l)).join('\n'));
console.log('errors', r.status === 0 ? [] : [r.stderr.trim().split('\n').slice(0, 3).join(' ')]);
