// Maheera for Stir: the kitchen's read-only window into Maheera, Kenduri's shared back office.
//
// The app is static and public, so it never holds a Maheera credential. This function does:
//   1. The caller must send their Supabase session (JWT) and be a Stir kitchen admin (public.is_admin()).
//   2. It signs in to Neon Auth as Stir's Maheera user (staff of Stir only, so Maheera's row level
//      security returns Stir rows only) and keeps the JWT until shortly before it expires.
//   3. It reads a fixed list of things from the Neon Data API and returns them in one tidy shape.
// The client only says which allowed action it wants; it never sends a query, a path or a filter.
//
// Secrets (set in Stir's Supabase: Edge Functions -> Secrets):
//   MAHEERA_AUTH_URL       Neon Auth base, e.g. https://<endpoint>.neonauth.<region>.aws.neon.tech/maheera/auth
//   MAHEERA_DATA_API_URL   Neon Data API base, e.g. https://<endpoint>.apirest.<region>.aws.neon.tech/maheera/rest/v1
//   MAHEERA_STIR_EMAIL     Stir's Maheera service user
//   MAHEERA_STIR_PASSWORD  its password
//   MAHEERA_ORIGIN         optional: an origin Neon Auth trusts, sent on sign-in (default https://rfim.github.io)
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
const AUTH_URL = env('MAHEERA_AUTH_URL').replace(/\/+$/, '');
const DATA_URL = env('MAHEERA_DATA_API_URL').replace(/\/+$/, '');
const ORIGIN = env('MAHEERA_ORIGIN') || 'https://rfim.github.io';

const CORS = {
  'Access-Control-Allow-Origin': '*', // safe: access needs the caller's bearer token, never a cookie
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// ---------- Neon Auth: sign in as Stir, keep the JWT until a minute before it expires ----------
let cached: { jwt: string; exp: number } | null = null;

function jwtExp(jwt: string): number {
  try {
    const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4))).exp || 0) * 1000;
  } catch { return 0; }
}
const cookiesOf = (res: Response) =>
  (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).filter(Boolean).join('; ');

async function maheeraJwt(): Promise<string> {
  if (cached && Date.now() < cached.exp - 60_000) return cached.jwt;
  cached = null;
  // Neon Auth (Better Auth): email sign-in sets a session cookie; the JWT comes from /token
  // (or the set-auth-jwt header). The JWT is what the Data API accepts.
  const signIn = await fetch(`${AUTH_URL}/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ email: env('MAHEERA_STIR_EMAIL'), password: env('MAHEERA_STIR_PASSWORD') }),
  });
  if (!signIn.ok) throw new Upstream(`sign-in ${signIn.status}`);
  const body = await signIn.json().catch(() => ({}));
  const cookie = cookiesOf(signIn);
  let jwt = signIn.headers.get('set-auth-jwt') || '';
  if (!jwt) {
    const headers: Record<string, string> = { Origin: ORIGIN };
    if (cookie) headers.Cookie = cookie;
    if (body?.token) headers.Authorization = `Bearer ${body.token}`;
    const tok = await fetch(`${AUTH_URL}/token`, { headers });
    if (!tok.ok) throw new Upstream(`token ${tok.status}`);
    jwt = (await tok.json().catch(() => ({})))?.token || tok.headers.get('set-auth-jwt') || '';
  }
  if (!jwt) throw new Upstream('no jwt');
  cached = { jwt, exp: jwtExp(jwt) || Date.now() + 10 * 60_000 };
  return jwt;
}

class Upstream extends Error {}

// ---------- Neon Data API: fixed reads only ----------
// Paths are written here, never taken from the request. Where a filter names a column Maheera may
// not have, the read falls back to the unfiltered path and the filter runs below in code.
async function read(path: string, fallback?: string, retried = false): Promise<Record<string, unknown>[]> {
  const jwt = await maheeraJwt();
  const res = await fetch(`${DATA_URL}/${path}`, { headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/json' } });
  if (res.status === 401 && !retried) { cached = null; return read(path, fallback, true); }
  if (res.status === 400 && fallback) return read(fallback, undefined, retried);
  if (res.status === 404) return []; // a view that isn't there yet reads as empty, not as an outage
  if (!res.ok) throw new Upstream(`${path.split('?')[0]} ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data : data ? [data] : [];
}
async function rpc(name: string): Promise<unknown> {
  const jwt = await maheeraJwt();
  const res = await fetch(`${DATA_URL}/rpc/${name}`, {
    method: 'POST', headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: '{}',
  });
  if (!res.ok) return null; // the brief is a nice-to-have; the tab still works without it
  return res.json().catch(() => null);
}

// ---------- shaping: Maheera's rows -> what the tab shows ----------
type Row = Record<string, unknown>;
const pick = (r: Row, ...keys: string[]) => { for (const k of keys) if (r[k] !== undefined && r[k] !== null && r[k] !== '') return r[k]; return null; };
const num = (v: unknown) => (v === null || v === undefined || v === '' || isNaN(+v) ? null : +v);
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v)).slice(0, 200);

const OPEN = ['open', 'planned', 'planning', 'active', 'cooking', 'in_progress', 'draft'];
function openBatch(rows: Row[]): Row | null {
  const open = rows.filter((b) => !b.closed_at && !b.completed_at && OPEN.includes(String(b.status ?? 'open').toLowerCase()));
  const when = (b: Row) => String(pick(b, 'cook_date', 'cooks_on', 'date', 'starts_on', 'created_at') ?? '');
  return open.sort((a, b) => when(a).localeCompare(when(b)))[0] ?? null;
}

async function overview() {
  const batches = await read('batches?select=*');
  const batch = openBatch(batches);
  const bid = batch ? encodeURIComponent(String(batch.id)) : '';
  const [needs, stock, dishes, payments, brief] = await Promise.all([
    batch ? read(`batch_requirements?select=*&batch_id=eq.${bid}`, 'batch_requirements?select=*') : Promise.resolve([]),
    read('stock_on_hand?select=*'),
    read('dish_performance?select=*'),
    read('payments?select=*&reconciled=is.false', 'payments?select=*'),
    rpc('daily_brief'),
  ]);
  return {
    at: new Date().toISOString(),
    batch: batch ? { id: str(batch.id), title: str(pick(batch, 'title', 'name', 'label', 'code') ?? batch.id), date: str(pick(batch, 'cook_date', 'cooks_on', 'date', 'starts_on')), status: str(batch.status) } : null,
    shopping: needs
      .filter((r) => !batch || r.batch_id === undefined || String(r.batch_id) === String(batch.id))
      .map((r) => {
        const needed = num(pick(r, 'qty_needed', 'needed', 'required_qty', 'quantity_needed', 'required')) ?? 0;
        const onHand = num(pick(r, 'qty_on_hand', 'on_hand', 'stock_on_hand', 'in_stock')) ?? 0;
        const toBuy = num(pick(r, 'qty_to_buy', 'to_buy', 'shortfall', 'shortage')) ?? Math.max(0, needed - onHand);
        return { ingredient: str(pick(r, 'ingredient_name', 'ingredient', 'item_name', 'name')), unit: str(pick(r, 'unit', 'uom')), needed, onHand, toBuy };
      })
      .sort((a, b) => b.toBuy - a.toBuy || a.ingredient.localeCompare(b.ingredient)),
    stock: stock
      .map((r) => {
        const onHand = num(pick(r, 'qty_on_hand', 'on_hand', 'quantity', 'qty')) ?? 0;
        const reorderAt = num(pick(r, 'reorder_level', 'reorder_point', 'par_level', 'min_qty'));
        const low = r.is_low === true || r.low === true || (reorderAt !== null ? onHand <= reorderAt : onHand <= 0);
        return { item: str(pick(r, 'item_name', 'ingredient_name', 'name', 'ingredient', 'item')), unit: str(pick(r, 'unit', 'uom')), onHand, reorderAt, low };
      })
      .sort((a, b) => Number(b.low) - Number(a.low) || a.item.localeCompare(b.item)),
    dishes: dishes
      .map((r) => {
        const cost = num(pick(r, 'unit_cost', 'cost_to_make', 'cost_per_portion', 'cogs_per_unit', 'cost'));
        const price = num(pick(r, 'price', 'unit_price', 'sell_price', 'avg_price'));
        let margin = num(pick(r, 'margin_pct', 'gross_margin_pct', 'margin'));
        if (margin !== null && Math.abs(margin) > 1.5) margin = margin / 100; // 62 -> 0.62
        if (margin === null && cost !== null && price) margin = (price - cost) / price;
        return { dish: str(pick(r, 'dish_name', 'product_name', 'name', 'dish')), cost, price, margin, sold: num(pick(r, 'units_sold', 'qty_sold', 'sold')) };
      })
      .sort((a, b) => (a.margin ?? 9) - (b.margin ?? 9)),
    payments: payments
      .filter((r) => r.reconciled !== true && !r.reconciled_at && !r.matched_at && !['reconciled', 'matched'].includes(String(r.status ?? '').toLowerCase()))
      .map((r) => ({
        id: str(r.id), amount: num(pick(r, 'amount', 'amount_gbp', 'total')) ?? 0,
        at: str(pick(r, 'received_at', 'paid_at', 'booked_at', 'created_at')),
        method: str(pick(r, 'method', 'channel', 'source')), reference: str(pick(r, 'reference', 'ref', 'description', 'memo')),
        payer: str(pick(r, 'payer_name', 'payer', 'counterparty', 'from_name')),
      }))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 100),
    brief,
  };
}

const ACTIONS: Record<string, () => Promise<unknown>> = { overview };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });

  // 1. Only a signed-in Stir kitchen admin, checked by Stir's own database.
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^Bearer\s+\S+/.test(auth)) return reply(401, { error: 'signin' });
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who, error: whoErr } = await sb.auth.getUser();
  if (whoErr || !who?.user) return reply(401, { error: 'signin' });
  const { data: admin, error: adminErr } = await sb.rpc('is_admin');
  if (adminErr || admin !== true) return reply(403, { error: 'kitchen' });

  // 2. Only an allowed action; nothing else from the body is used.
  const { action } = await req.json().catch(() => ({ action: '' }));
  const run = ACTIONS[String(action || 'overview')];
  if (!run) return reply(400, { error: 'action' });
  if (!AUTH_URL || !DATA_URL || !env('MAHEERA_STIR_EMAIL') || !env('MAHEERA_STIR_PASSWORD')) return reply(503, { error: 'setup' });

  try {
    return reply(200, await run());
  } catch (e) {
    console.error('maheera', e instanceof Error ? e.message : e);
    return reply(502, { error: 'maheera' });
  }
});
