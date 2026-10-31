// Maheera for Stir: the kitchen's read-only window into Maheera, Kenduri's shared back office.
//
// The app is static and public, so it never holds a Maheera credential. This function does:
//   1. The caller must send their Supabase session (JWT) and be a Stir kitchen admin (public.is_admin()).
//   2. It signs in to Neon Auth as Stir's Maheera user (staff of Stir only, so Maheera's row level
//      security returns Stir rows only) and keeps the JWT until shortly before it expires.
//   3. It reads a fixed list of things from the Neon Data API and returns them in one tidy shape.
// The client only says which allowed action it wants; it never sends a query, a path or a filter.
//
// Settings: Edge Function secrets below, or the same values in Stir's Vault (maheera_auth_url,
// maheera_data_api_url, maheera_service_email, maheera_service_password; see rfim/maheera
// adapters/01_config.sql). Secrets win when both are set.
//   MAHEERA_AUTH_URL       Neon Auth base, e.g. https://<endpoint>.neonauth.<region>.aws.neon.tech/maheera/auth
//   MAHEERA_DATA_API_URL   Neon Data API base, e.g. https://<endpoint>.apirest.<region>.aws.neon.tech/maheera/rest/v1
//   MAHEERA_STIR_EMAIL     Stir's Maheera service user
//   MAHEERA_STIR_PASSWORD  its password
//   MAHEERA_AUTH_ORIGIN    optional: the Origin sent to Neon Auth, registered there as a trusted domain
//                          (default https://rfim.github.io)
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';

// Each setting comes from its Edge Function secret if set, otherwise from Stir's Vault through
// public.kenduri_config(), which only this function's built-in service role key can call.
async function fromVault(name: string): Promise<string> {
  const url = env('SUPABASE_URL'), key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return '';
  const res = await fetch(`${url}/rest/v1/rpc/kenduri_config`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_name: name }),
  }).catch(() => null);
  if (!res?.ok) return '';
  const value = await res.json().catch(() => '');
  return typeof value === 'string' ? value : '';
}
const setting = async (secret: string, vault: string) => env(secret) || await fromVault(vault);

const AUTH_URL = (await setting('MAHEERA_AUTH_URL', 'maheera_auth_url')).replace(/\/+$/, '');
const DATA_URL = (await setting('MAHEERA_DATA_API_URL', 'maheera_data_api_url')).replace(/\/+$/, '');
const STIR_EMAIL = await setting('MAHEERA_STIR_EMAIL', 'maheera_service_email');
const STIR_PASSWORD = await setting('MAHEERA_STIR_PASSWORD', 'maheera_service_password');
const ORIGIN = env('MAHEERA_AUTH_ORIGIN') || 'https://rfim.github.io';

const CORS = {
  'Access-Control-Allow-Origin': '*', // safe: access needs the caller's bearer token, never a cookie
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

class Upstream extends Error {}

// ---------- Neon Auth (managed Better Auth): sign in as Stir, keep the JWT until just before it expires ----------
// Sign-in returns a session cookie; /get-session with that cookie hands back the JWT in the set-auth-jwt header.
// JWTs last about 15 minutes.
let cached: { jwt: string; exp: number } | null = null;

function jwtExp(jwt: string): number {
  try {
    const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4))).exp || 0) * 1000;
  } catch { return 0; }
}

// Parallel reads share one sign-in instead of each starting their own.
let signingIn: Promise<string> | null = null;
function maheeraJwt(): Promise<string> {
  if (cached && Date.now() < cached.exp - 60_000) return Promise.resolve(cached.jwt);
  cached = null;
  return (signingIn ??= signIn().finally(() => { signingIn = null; }));
}

async function signIn(): Promise<string> {
  const res = await fetch(`${AUTH_URL}/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ email: STIR_EMAIL, password: STIR_PASSWORD }),
  });
  if (!res.ok) throw new Upstream(`sign-in ${res.status}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  if (!cookie) throw new Upstream('sign-in: no session cookie');
  const session = await fetch(`${AUTH_URL}/get-session`, { headers: { Cookie: cookie, Origin: ORIGIN } });
  const jwt = session.headers.get('set-auth-jwt') || '';
  if (!session.ok || !jwt) throw new Upstream(`get-session ${session.status}`);
  cached = { jwt, exp: jwtExp(jwt) || Date.now() + 10 * 60_000 };
  return jwt;
}

// ---------- Neon Data API: fixed reads only ----------
// Every path is written here, never taken from the request. Maheera's row level security
// already limits each row to Stir, so no restaurant filter is needed.
type Row = Record<string, unknown>;
async function call(path: string, init: RequestInit = {}, retried = false): Promise<unknown> {
  const jwt = await maheeraJwt();
  const res = await fetch(`${DATA_URL}/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${jwt}`, Accept: 'application/json' } });
  if (res.status === 401 && !retried) { cached = null; return call(path, init, true); }
  if (!res.ok) throw new Upstream(`${path.split('?')[0]} ${res.status}`);
  return res.json();
}
const read = async (path: string) => { const d = await call(path); return (Array.isArray(d) ? d : []) as Row[]; };
const londonDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

// ---------- shaping: Maheera's rows -> what the tab shows ----------
const num = (v: unknown) => (v === null || v === undefined || v === '' || isNaN(+v) ? null : +v);
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v)).slice(0, 200);

async function overview() {
  const [open, stock, dishes, payments] = await Promise.all([
    read('batches?select=restaurant_id,batch_ref,title,closes_at&open=eq.true&order=updated_at.desc&limit=1'),
    read('stock_on_hand?select=restaurant_id,name,base_unit,category,par_level,reorder_qty,on_hand,below_par&order=below_par.desc,name.asc'),
    read('dish_performance?select=item_id,name,price,qty,cogs,margin_pct&order=margin_pct.asc.nullsfirst'),
    read('payments?select=source_ref,method,amount,paid_at&reconciled=eq.false&order=paid_at.desc&limit=100'),
  ]);
  const batch = open[0] ?? null;
  const needs = batch ? await read(`batch_requirements?select=ingredient,base_unit,required,on_hand,shortfall&batch_ref=eq.${encodeURIComponent(String(batch.batch_ref))}&order=shortfall.desc,ingredient.asc`) : [];
  // daily_brief wants the restaurant; any of Stir's rows carries it. The brief is a nice-to-have.
  const restaurant = batch?.restaurant_id ?? stock[0]?.restaurant_id;
  const brief = restaurant
    ? await call('rpc/daily_brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_restaurant: restaurant, p_day: londonDay() }) }).catch(() => null)
    : null;
  return {
    at: new Date().toISOString(),
    batch: batch ? { ref: str(batch.batch_ref), title: str(batch.title || batch.batch_ref), closesAt: str(batch.closes_at) } : null,
    shopping: needs.map((r) => ({ ingredient: str(r.ingredient), unit: str(r.base_unit), needed: num(r.required) ?? 0, onHand: num(r.on_hand) ?? 0, toBuy: Math.max(0, num(r.shortfall) ?? 0) })),
    stock: stock.map((r) => ({ item: str(r.name), unit: str(r.base_unit), category: str(r.category), onHand: num(r.on_hand) ?? 0, par: num(r.par_level), reorderQty: num(r.reorder_qty), low: r.below_par === true })),
    // cost to make one portion = cost of goods sold / portions sold; margin_pct is already a percentage (0–100, one decimal), null until every sale is costed
    dishes: dishes.map((r) => {
      const qty = num(r.qty) ?? 0, cogs = num(r.cogs);
      return { dish: str(r.name || r.item_id), price: num(r.price), cost: cogs !== null && qty > 0 ? cogs / qty : null, marginPct: num(r.margin_pct), sold: qty };
    }),
    payments: payments.map((r) => ({ ref: str(r.source_ref), method: str(r.method), amount: num(r.amount) ?? 0, at: str(r.paid_at) })),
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
  if (!AUTH_URL || !DATA_URL || !STIR_EMAIL || !STIR_PASSWORD) return reply(503, { error: 'setup' });

  try {
    return reply(200, await run());
  } catch (e) {
    console.error('maheera', e instanceof Error ? e.message : e);
    return reply(502, { error: 'maheera' });
  }
});
