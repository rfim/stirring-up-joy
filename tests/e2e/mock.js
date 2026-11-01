// In-memory stand-in for supabase-js, enough for UI tests.
(() => {
  const params = new URLSearchParams(location.search);
  const role = params.get('as') || 'anon';
  const UID = role === 'admin' ? 'admin-1' : 'cust-1';
  const db = window.__db = { menu_config: [{ id: 1, data: window.__seed }], profiles: [], orders: [], ratings: [] };
  if (role !== 'anon') db.profiles.push({ id: 'cust-1', name: 'Sari', phone: '+44 7700 900000', hometown: 'Jawa Barat', area: 'North London', wishes: ['Rendang', 'Bakso'], wish_other: '', redeemed: 0 });
  if (role === 'admin') {
    db.profiles.push({ id: 'cust-2', name: 'Tom', phone: '+44 7700 900111', hometown: 'Not Indonesian, I just love the food', area: 'East London', wishes: ['Rendang', 'Sate Ayam'], wish_other: 'Soto Banjar', redeemed: 0 });
    const mk = (u, st, lines, pid) => ({ id: 'o' + Math.random().toString(36).slice(2), user_id: u, code: 'SUJ-' + Math.random().toString(36).slice(2, 7).toUpperCase(), batch: 'b-2026-11-a', batch_title: 'Street food, sambal & martabak manis', lines, subtotal: 24, discount: 1, total: 23, pickup_id: pid, pickup: pid === 'ucl' ? 'UCL · Thu 5 Nov, 3–4 pm' : 'Imperial College · Thu 5 Nov, 12–1 pm', name: u === 'cust-1' ? 'Sari' : 'Tom', note: u === 'cust-2' ? 'Extra sambal please' : '', use_reward: false, status: st, created_at: new Date().toISOString() });
    db.orders.push(mk('cust-1', 'new', [{ id: 'siomay', name: 'Siomay', price: 8, qty: 2 }, { id: 'pempek', name: 'Pempek', price: 10, qty: 1 }], 'ucl'));
    if (params.get('claimed')) db.orders[db.orders.length - 1].paid_claimed_at = new Date().toISOString();
    if (params.get('alg')) db.orders[db.orders.length - 1].note = 'ALLERGIES: Peanuts\nExtra sambal';
    db.orders.push(mk('cust-2', 'confirmed', [{ id: 'batagor', name: 'Batagor', price: 8, qty: 3 }], 'imperial'));
    db.orders.push(mk('cust-2', 'collected', [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }], 'imperial'));
    if (params.get('reward')) for (let i = 0; i < 6; i++) db.orders.push(mk('cust-2', 'collected', [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }], 'imperial'));
    db.ratings.push({ order_id: db.orders[2].id, user_id: 'cust-2', stars: 5, dishes: { cilok: 5 }, comment: 'Tastes like Bandung!', created_at: new Date().toISOString() });
  }
  if (params.get('orders')) {
    const mk2 = (st, lines) => ({ id: 'o-sari-' + db.orders.length, user_id: 'cust-1', code: 'SUJ-' + Math.random().toString(36).slice(2, 7).toUpperCase(), batch: 'b-2026-11-a', batch_title: 'Street food, sambal & martabak manis', lines, subtotal: 18, discount: 0, total: 18, pickup_id: 'ucl', pickup: 'UCL · Thu 5 Nov, 3–4 pm', name: 'Sari', note: '', use_reward: false, status: st, created_at: new Date().toISOString() });
    db.orders.push(mk2('confirmed', [{ id: 'siomay', name: 'Siomay', price: 8, qty: 1 }, { id: 'pempek', name: 'Pempek', price: 10, qty: 1 }]));
    db.orders.push(mk2('ready', [{ id: 'batagor', name: 'Batagor', price: 8, qty: 2 }]));
    db.orders.push(mk2('new', [{ id: 'siomay', name: 'Siomay', price: 8, qty: 1 }, { id: 'cilok', name: 'Cilok', price: 7.5, qty: 2 }]));
    if (params.get('claimed')) db.orders[db.orders.length - 1].paid_claimed_at = new Date().toISOString();
    if (params.get('alg')) db.orders[db.orders.length - 1].note = 'ALLERGIES: Peanuts\nExtra sambal';
    db.orders.push(mk2('collected', [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }]));
    db.orders.push(mk2('collected', [{ id: 'cireng-ayam', name: 'Cireng Ayam', price: 8.5, qty: 1 }]));
    // &stamps=N: N more collected orders, so the Joy Card fills up (6 stamps = the surprise).
    // &rated=1: Sari already rated her first collected order (4 stars), as if saved before this visit.
    if (params.get('rated')) db.ratings.push({ order_id: db.orders.find((o) => o.user_id === 'cust-1' && o.status === 'collected').id, user_id: 'cust-1', stars: 4, dishes: {}, comment: 'Proper good.', created_at: new Date().toISOString() });
    for (let i = 0; i < (+params.get('stamps') || 0); i++) db.orders.push(mk2('collected', [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }]));
    if (params.get('myreward')) for (let i = 0; i < 4; i++) db.orders.push(mk2('collected', [{ id: 'cilok', name: 'Cilok', price: 7.5, qty: 1 }]));
  }
  // Failing network, the way supabase-js reports it. window.__net: 'offline' | 'slow' | 'session' | 'server' (unset = fine).
  // window.__netOnly: a regex on the table, function or RPC name; window.__netWrites = 1 fails only writes.
  // window.__netCalls counts the calls that failed.
  const netFail = (name, write) => {
    const m = window.__net; if (!m) return null;
    if (window.__netOnly && !new RegExp(window.__netOnly).test(name)) return null;
    if (window.__netWrites && !write) return null;
    window.__netCalls = (window.__netCalls || 0) + 1;
    if (m === 'offline') return { data: null, error: { message: 'TypeError: Failed to fetch', details: '', hint: '', code: '' }, status: 0 };
    if (m === 'slow') return { data: null, error: { message: 'TimeoutError: No reply in time', details: '', hint: '', code: '' }, status: 0 };
    if (m === 'session') return { data: null, error: { message: 'JWT expired', code: 'PGRST301', details: null, hint: null }, status: 401 };
    return { data: null, error: { message: 'upstream connect error or disconnect/reset before headers', code: '' }, status: 503 };
  };
  const fnFail = (name) => { const f = netFail(name, true); if (!f) return null;
    const ctx = window.__net === 'offline' ? new TypeError('Failed to fetch') : window.__net === 'slow' ? new DOMException('No reply in time', 'TimeoutError') : { status: f.status };
    return { data: null, error: { name: /offline|slow/.test(window.__net) ? 'FunctionsFetchError' : 'FunctionsHttpError', message: /offline|slow/.test(window.__net) ? 'Failed to send a request to the Edge Function' : 'Edge Function returned a non-2xx status code', context: ctx } }; };
  // ?persist=1 keeps orders in sessionStorage so a test can reload the page and find what it saved.
  const PERSIST = !!params.get('persist');
  if (PERSIST) { try { const kept = JSON.parse(sessionStorage.getItem('__mockdb') || 'null'); if (kept) { db.orders = kept; window.__restored = true; } } catch (e) {} }
  const save = window.__saveDb = () => { if (PERSIST) try { sessionStorage.setItem('__mockdb', JSON.stringify(db.orders)); } catch (e) {} };
  // Packing ticks (orders.packed_at, set_packed()). ?nopack=1 = the column and function aren't on the database yet.
  const PACK = !params.get('nopack');
  if (PACK) db.orders.forEach((o) => { if (!('packed_at' in o)) o.packed_at = null; });
  // Like the database trigger: what's in the bag, where it goes, its note or a cancel clears the tick.
  const unpack = (o, before) => { if (!PACK) return; if (JSON.stringify(o.lines) !== JSON.stringify(before.lines) || o.pickup_id !== before.pickup_id || o.fulfilment !== before.fulfilment || JSON.stringify(o.address) !== JSON.stringify(before.address) || (o.note || '') !== (before.note || '') || o.status === 'cancelled') o.packed_at = null; };
  function q(table) {
    let rows = () => db[table]; const filters = []; let op = 'select', payload, single = false, maybe = false;
    const b = {
      select() { return b; }, order() { return b; }, limit() { return b; },
      eq(k, v) { filters.push((r) => r[k] === v); return b; }, in(k, vs) { filters.push((r) => vs.includes(r[k])); return b; },
      maybeSingle() { maybe = true; return b; }, single() { single = true; return b; },
      insert(p) { op = 'insert'; payload = p; return b; }, update(p) { op = 'update'; payload = p; return b; }, upsert(p) { op = 'upsert'; payload = p; return b; },
      then(res, rej) { const f = netFail(table, op !== 'select'); return Promise.resolve(f || exec()).then(res, rej); },
    };
    function exec() {
      let out;
      if (op === 'insert') {
        let row = { ...payload };
        // window.__orderFail: a database refusal to return instead (e.g. 'Pre-order is closed'), or 'lost' = the order goes in but the reply never arrives.
        if (table === 'orders' && window.__orderFail && window.__orderFail !== 'lost') return { data: null, error: { message: window.__orderFail } };
        if (table === 'orders') { const cfg = db.menu_config[0].data; const lines = row.lines.map((l) => { const m = cfg.menu.find((x) => x.id === l.id); return { id: m.id, name: m.name, price: l.frozen && m.freeze !== false && m.frozenPrice != null && m.frozenPrice !== '' ? +m.frozenPrice : m.price, qty: l.qty }; }); const sub = lines.reduce((a, l) => a + l.price * l.qty, 0); const n = lines.reduce((a, l) => a + l.qty, 0); const post = row.fulfilment === 'post', pc = { enabled: true, ...(cfg.postage || {}), sizes: { normal: 3, medium: 5, large: 8, ...((cfg.postage || {}).sizes || {}) } }, disc = (() => { const dl = db.menu_config[0].data.deal || {}; return +dl.minItems > 0 ? Math.min(Math.floor(n / +dl.minItems) * (+dl.off || 0), sub) : 0; })();
          if (post && (!row.address || !row.address.line1 || !row.address.city || !row.address.postcode)) return { data: null, error: { message: 'Add the postage address' } };
          // Like price_order: a box the customer picked is charged; otherwise postage is 'tbc' (£0) for the kitchen.
          const SZ = { normal: 3, medium: 5, large: 8, ...((cfg.postage || {}).sizes || {}) }, size = post && ['normal', 'medium', 'large'].includes(row.post_size) ? row.post_size : 'tbc';
          const fee = post && size !== 'tbc' ? +SZ[size] : 0;
          const p = post ? null : cfg.pickups.find((x) => x.id === row.pickup_id);
          row = { ...row, id: 'o' + Date.now(), user_id: UID, lines: lines.map((l, i) => { const m = cfg.menu.find((x) => x.id === l.id), fr = !!row.lines[i].frozen && m.freeze !== false; return { ...l, frozen: fr, prep: fr ? 'Frozen' : m.prep || 'Fresh' }; }), subtotal: sub, discount: disc, post_fee: fee, post_size: post ? size : 'normal', kitchen_note: '', total: sub - disc + fee, fulfilment: post ? 'post' : 'pickup', address: post ? row.address : null, pickup_id: post ? 'post' : row.pickup_id, code: 'SUJ-TEST' + db.orders.length, batch: cfg.batchId, batch_title: cfg.title, pickup: post ? 'Post · ' + row.address.postcode : p.label + ' · ' + p.when, status: 'new', created_at: new Date().toISOString() }; }
        if (table === 'profiles') row = { hometown: '', area: '', wishes: [], wish_other: '', redeemed: 0, address: {}, ...row };
        if (table === 'ratings') row = { user_id: UID, created_at: new Date().toISOString(), ...row }; // the real table defaults user_id to auth.uid()
        if (table === 'ratings' && db.ratings.some((r) => r.order_id === row.order_id)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "ratings_pkey"' } }; // order_id is the primary key
        if (table === 'ratings' && window.__slowRate) return new Promise((ok) => setTimeout(() => { db.ratings.push(row); ok({ data: [row], error: null }); }, window.__slowRate));
        db[table].push(row); out = [row];
        if (table === 'orders' && window.__orderFail === 'lost') { window.__orderFail = ''; return { data: null, error: { message: 'TypeError: Failed to fetch' } }; }
      } else if (op === 'update' && table === 'ratings' && window.__noRateEdit) { return { data: null, error: { code: '42501', message: 'permission denied for table ratings' } }; // before "change own rating" is applied
      } else if (op === 'update') { window.__updates = (window.__updates || []).concat({ table, payload }); out = rows().filter((r) => filters.every((f) => f(r))); out.forEach((r) => { const before = JSON.parse(JSON.stringify(r)); Object.assign(r, payload); if (table === 'orders') unpack(r, before); }); }
      else if (op === 'upsert') { const ex = rows().find((r) => r.id === payload.id); if (ex) Object.assign(ex, payload); else rows().push(payload); out = [payload]; }
      else out = rows().filter((r) => filters.every((f) => f(r)));
      if (op !== 'select') save();
      out = JSON.parse(JSON.stringify(out));
      return { data: single || maybe ? (out[0] || null) : out, error: null };
    }
    return b;
  }
  window.supabase = { createClient: () => ({
    from: q,
    rpc: async (name, args) => {
      { const f = netFail(name, !/^(is_admin|admin_member_emails|dish_rating_summary)$/.test(name)); if (f) return f; }
      if (name === 'is_admin') return { data: role === 'admin' || !!window.__kitchen, error: null };
      if (name === 'admin_member_emails') return { data: [{ id: 'cust-1', email: 'sari@example.com', joined_at: '2026-10-20T10:00:00Z', last_sign_in_at: new Date().toISOString() }, { id: 'cust-2', email: 'tom@example.com', joined_at: '2026-10-22T09:00:00Z', last_sign_in_at: null }, { id: 'cust-3', email: 'dewi@example.com', joined_at: '2026-10-26T08:00:00Z', last_sign_in_at: null }, { id: 'admin-1', email: 'kitchen@stirringupjoy.app', joined_at: '2026-10-26T08:00:00Z' }], error: null };
      if (name === 'admin_reset_member_pin') { if (window.__noResetFn) return { data: null, error: { message: 'Could not find the function public.admin_reset_member_pin(target) in the schema cache' } }; window.__resets = (window.__resets || []).concat(args.target); return { data: '048213', error: null }; }
      if (name === 'unlock_admin') return { data: args.pin === '135790' ? 'ok' : 'wrong', error: null };
      if (name === 'dish_rating_summary') return { data: [{ dish_id: 'cilok', avg_stars: 5, ratings: 1 }], error: null };
      if (name === 'admin_edit_order') { const o = db.orders.find((x) => x.id === args.target), cfg = db.menu_config[0].data;
        if (+args.adjust && !String(args.adjust_reason || '').trim()) return { data: null, error: { message: 'Give a reason for the price adjustment' } }; // schema.sql: orders_adjust_reason
        const lines = args.lines.map((l) => { const m = cfg.menu.find((x) => x.id === l.id), fr = !!l.frozen && m.freeze !== false; return { id: m.id, name: m.name, price: fr && m.frozenPrice != null && m.frozenPrice !== '' ? +m.frozenPrice : m.price, qty: l.qty, frozen: fr, prep: fr ? 'Frozen' : m.prep || 'Fresh' }; });
        const sub = lines.reduce((a, l) => a + l.price * l.qty, 0), n = lines.reduce((a, l) => a + l.qty, 0), disc = (() => { const dl = db.menu_config[0].data.deal || {}; return +dl.minItems > 0 ? Math.min(Math.floor(n / +dl.minItems) * (+dl.off || 0), sub) : 0; })(), post = args.fulfilment === 'post', fee = post ? (o.fulfilment === 'post' ? o.post_fee : 0) : 0;
        const p = post ? null : cfg.pickups.find((x) => x.id === args.pickup_id) || { label: String(o.pickup).split(' · ')[0], when: '' };
        const before = JSON.parse(JSON.stringify(o));
        Object.assign(o, { lines, subtotal: sub, discount: disc, fulfilment: post ? 'post' : 'pickup', pickup_id: post ? 'post' : args.pickup_id, pickup: post ? 'Post · ' + args.address.postcode.toUpperCase() : p.label + (p.when ? ' · ' + p.when : ''), address: post ? args.address : null, post_fee: fee, post_size: post ? (o.fulfilment === 'post' ? o.post_size : 'tbc') : 'normal', note: args.note, kitchen_note: args.kitchen_note, adjust: args.adjust, adjust_reason: args.adjust_reason, total: Math.max(0, sub - disc + fee + args.adjust) });
        unpack(o, before); save(); window.__edits = (window.__edits || []).concat(args); return { data: o.total, error: null }; }
      if (name === 'set_postage') { const o = db.orders.find((x) => x.id === args.target); const fee = args.size === 'custom' ? args.custom : { normal: 3, medium: 5, large: 8 }[args.size]; Object.assign(o, { post_size: args.size, post_fee: fee, total: Math.max(0, o.subtotal - o.discount + fee + (+o.adjust || 0)) }); /* like the real set_postage: keeps the kitchen's adjustment */ return { data: o.total, error: null }; }
      if (name === 'admin_restore_orders') { if (role !== 'admin') return { data: null, error: { code: '42501', message: 'Only the kitchen can do that' } };
        let restored = 0, skipped = 0; for (const r of args.rows || []) { if (db.orders.some((x) => x.id === r.id)) continue; if (!db.profiles.some((p) => p.id === r.user_id)) { skipped++; continue; } db.orders.push(JSON.parse(JSON.stringify(r))); restored++; }
        return { data: { restored, skipped }, error: null }; }
      if (name === 'set_packed') { if (!PACK) return { data: null, error: { message: 'Could not find the function public.set_packed(packed, target) in the schema cache' } };
        if (role !== 'admin' && !window.__kitchen) return { data: null, error: { code: '42501', message: 'Only the kitchen can do that' } };
        if (window.__packFail) return { data: null, error: { message: 'Network request failed' } };
        const o = db.orders.find((x) => x.id === args.target && x.status !== 'cancelled'); if (!o) return { data: null, error: { message: 'Order not found or cancelled' } };
        o.packed_at = args.packed ? o.packed_at || new Date().toISOString() : null; window.__packs = (window.__packs || 0) + 1; save(); return { data: o.packed_at, error: null }; }
      if (name === 'redeem_reward') { db.profiles.find((p) => p.id === args.target).redeemed++; return { data: 0, error: null }; }
    },
    auth: {
      onAuthStateChange(cb) { window.__authcb = cb; setTimeout(() => cb('INITIAL_SESSION', role === 'anon' ? null : { user: { id: UID, email: role + '@example.com', app_metadata: { provider: 'email' }, user_metadata: params.get('nopin') ? {} : { has_pin: true } } }), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithOtp: async () => ({ data: {}, error: null }), signOut: async () => { window.__signedOut = (window.__signedOut || 0) + 1; setTimeout(() => window.__authcb('SIGNED_OUT', null), 0); return { error: null }; },
      signInWithPassword: async ({ email, password }) => { if (email === 'kitchen@stirringupjoy.app') return { data: {}, error: { message: 'Invalid login credentials' } }; /* its password is random now: only kitchen-login gets in */ if (password !== 'suj-pin:258147') return { data: {}, error: { message: 'Invalid login credentials' } }; setTimeout(() => window.__authcb('SIGNED_IN', { user: { id: 'cust-1', email, user_metadata: { has_password: true } } }), 0); return { data: {}, error: null }; },
      setSession: async ({ access_token }) => { if (access_token !== 'kitchen-at') return { data: {}, error: { message: 'Invalid session' } }; window.__kitchen = true; setTimeout(() => window.__authcb('SIGNED_IN', { user: { id: 'admin-1', email: 'kitchen@stirringupjoy.app', app_metadata: { provider: 'email' }, user_metadata: { has_pin: true, name: 'Kitchen' } } }), 0); return { data: {}, error: null }; },
      signUp: async (a) => { window.__signup = a; return { data: { user: {}, session: null }, error: null }; },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async ({ password, data }) => { window.__pw = password; return { data: { user: { id: UID, email: role + '@example.com', user_metadata: data } }, error: null }; },
    },
    // The maheera Edge Function. window.__mh: unset = sample data, 'empty' = no Stir data yet, or an HTTP status (502, 503, 403) to fail with.
    // The shared maheera-panel function. window.__mhp: unset = not deployed yet (404, the tab falls back to the
    // older view), 'ok' = window.__mhBundle (a Bundle v1), or an HTTP status to fail with ({ error: code } body).
    functions: { invoke: async (name, opts) => {
      { const f = fnFail(name); if (f) return f; }
      if (name === 'kitchen-login') {
        const body = opts.body;
        window.__kfails = window.__kfails || 0;
        if (window.__kfails >= 10) return { data: { result: 'locked' }, error: null };
        if (body.pin !== '135790') { window.__kfails++; return { data: { result: window.__kfails >= 10 ? 'locked' : 'wrong' }, error: null }; }
        return { data: { result: 'ok', session: { access_token: 'kitchen-at', refresh_token: 'kitchen-rt' } }, error: null };
      }
      if (name === 'kitchen-order') {
      const body = opts.body;
      window.__korders = (window.__korders || []).concat(body);
      const key = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('440')) d = '44' + d.slice(3); else if (d.startsWith('0')) d = '44' + d.slice(1); else if (d.length === 10 && d[0] === '7' && !/^\s*\+/.test(p)) d = '44' + d; return d; };
      const sk = (x) => String(x || '').trim().toLowerCase().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
      if (window.__kofail) return { data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } };
      const addr = body.address && body.address.line1 && body.address.city && body.address.postcode ? body.address : null;
      let m = (body.member_id && db.profiles.find((p) => p.id === body.member_id)) || (key(body.phone).length >= 8 && db.profiles.find((p) => [p.phone, p.phone2].some((x) => key(x) === key(body.phone)))) || (sk(body.social) && db.profiles.find((p) => sk(p.social) === sk(body.social))), created = false;
      if (!m) { m = { id: 'cust-' + (db.profiles.length + 10), name: body.name, phone: body.phone, social: body.social || '', hometown: '', area: '', wishes: [], wish_other: '', redeemed: 0, address: addr || {} }; db.profiles.push(m); created = true; }
      else if (body.action === 'save-customer') Object.assign(m, { name: body.name, phone: body.phone, phone2: body.phone2 || '', social: body.social || '', address: addr || {} });
      else if (addr) m.address = addr;
      if (body.action === 'save-customer') return { data: { result: 'ok', member: { id: m.id, created } }, error: null };
      // Priced like the real price_order trigger: frozen price and the deal; postage starts 'tbc' (£0) until the kitchen sets it.
      const cfg = db.menu_config[0].data, lines = body.lines.map((l) => { const x = cfg.menu.find((y) => y.id === l.id), fr = !!l.frozen && x.freeze !== false; return { id: x.id, name: x.name, price: fr && x.frozenPrice != null && x.frozenPrice !== '' ? +x.frozenPrice : x.price, qty: l.qty, frozen: fr, prep: fr ? 'Frozen' : x.prep || 'Fresh' }; });
      const sub = lines.reduce((a, l) => a + l.price * l.qty, 0), n = lines.reduce((a, l) => a + l.qty, 0), dl = cfg.deal || {}, disc = +dl.minItems > 0 ? Math.min(Math.floor(n / +dl.minItems) * (+dl.off || 0), sub) : 0;
      const post = body.fulfilment === 'post', p = post ? { label: 'Post', when: (addr || {}).postcode } : cfg.pickups.find((x) => x.id === body.pickup_id), psz = post && ['normal', 'medium', 'large'].includes(body.post_size) ? body.post_size : 'tbc', fee = psz === 'tbc' ? 0 : +({ normal: 3, medium: 5, large: 8, ...((cfg.postage || {}).sizes || {}) })[psz];
      const order = { id: 'o' + Date.now(), user_id: m.id, placed_by: 'admin-1', code: 'SUJ-KTCH' + (db.orders.length % 10), batch: cfg.batchId, batch_title: cfg.title, lines, subtotal: sub, discount: disc, post_fee: fee, post_size: post ? psz : 'normal', kitchen_note: body.kitchen_note || '', total: sub - disc + fee, fulfilment: post ? 'post' : 'pickup', address: post ? addr : null, pickup_id: post ? 'post' : body.pickup_id, pickup: p.label + ' · ' + p.when, name: body.name, note: body.note, use_reward: body.use_reward, status: 'new', created_at: new Date().toISOString() };
      db.orders.push(order);
      // Like the function: the kitchen's discount becomes the order's adjustment, with its reason.
      const adj = Math.round(Number(body.adjust) * 100) / 100;
      if (adj < 0 && String(body.adjust_reason || '').trim()) Object.assign(order, { adjust: adj, adjust_reason: String(body.adjust_reason).trim(), total: Math.max(0, order.subtotal - order.discount + order.post_fee + adj) });
      return { data: { result: 'ok', order, member: { id: m.id, created } }, error: null };
      }
      if (name === 'maheera-panel') {
        window.__mhpCalls = (window.__mhpCalls || []).concat({ name, method: opts && opts.method });
        const m = window.__mhp;
        if (m === undefined) return { data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: 404, json: async () => ({ code: 'NOT_FOUND' }) } } };
        await new Promise((r) => setTimeout(r, window.__mhDelay || 300));
        if (m === 'ok') return { data: JSON.parse(JSON.stringify(window.__mhBundle)), error: null };
        const code = { 401: 'not_signed_in', 403: 'not_allowed', 503: 'maheera_unavailable' }[m] || 'maheera_read_failed';
        return { data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: m, json: async () => ({ error: code }) } } };
      }
      window.__mhCalls = (window.__mhCalls || []).concat({ name, body: opts && opts.body });
      await new Promise((r) => setTimeout(r, window.__mhDelay || 300));
      const mode = window.__mh;
      if (typeof mode === 'number') return { data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: mode } } };
      if (mode === 'empty') return { data: { at: new Date().toISOString(), batch: null, shopping: [], stock: [], dishes: [], payments: [], brief: null }, error: null };
      return { data: {
        at: new Date().toISOString(), brief: { summary: 'Batch closes Tuesday. Buy peanuts and tapioca flour first.' },
        batch: { ref: 'b-2026-11-a', title: 'Street food, sambal & martabak manis', closesAt: '2026-11-03T21:00:00Z' },
        shopping: [{ ingredient: 'Tapioca flour', unit: 'g', needed: 4000, onHand: 1500, toBuy: 2500 }, { ingredient: 'Peanuts', unit: 'g', needed: 2000, onHand: 250, toBuy: 1750 }, { ingredient: 'Eggs', unit: 'each', needed: 24, onHand: 30, toBuy: 0 }],
        stock: [{ item: 'Kecap manis', unit: 'ml', category: 'Sauces', onHand: 600, par: 2000, reorderQty: 2000, low: true }, { item: 'Peanuts', unit: 'g', category: 'Dry goods', onHand: 250, par: 1000, reorderQty: 2000, low: true }, { item: 'Rice', unit: 'g', category: 'Dry goods', onHand: 12000, par: 5000, reorderQty: 10000, low: false }],
        dishes: [{ dish: 'Martabak manis', price: 9, cost: null, marginPct: null, sold: 0 }, { dish: 'Pempek', price: 10, cost: 5.6, marginPct: 44, sold: 12 }, { dish: 'Siomay', price: 8, cost: 2.9, marginPct: 63.8, sold: 20 }],
        payments: [{ ref: 'SUJ-7K2QF', method: 'bank_transfer', amount: 23, at: new Date().toISOString() }],
      }, error: null };
    } },
    channel() { const c = { on() { return c; }, subscribe() { return c; } }; return c; },
    storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  }) };
  window.SUJ_CONFIG = { supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'k' };
})();
