// Kitchen login: the only way into the shared Kitchen account.
// The account's password is a long random value nobody knows, so a PIN can't be tried against
// Supabase sign-in directly. This function checks the PIN in the database (global lockout:
// kitchen_pin_check) and only then mints a session for the Kitchen account via a one-time link.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const KITCHEN_EMAIL = 'kitchen@stirringupjoy.app';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ result: 'error' }, 405);
  let pin = '';
  try { pin = String((await req.json())?.pin ?? ''); } catch { /* bad body */ }
  if (!/^[0-9]{4,8}$/.test(pin)) return json({ result: 'wrong' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: verdict, error } = await admin.rpc('kitchen_pin_check', { pin });
  if (error) { console.error('pin check', error.message); return json({ result: 'error' }, 500); }
  if (verdict !== 'ok') return json({ result: verdict });

  // PIN is right: make a one-time sign-in link for the Kitchen account (no email is sent) and redeem it here.
  const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email: KITCHEN_EMAIL });
  if (linkErr || !link?.properties?.hashed_token) { console.error('link', linkErr?.message); return json({ result: 'error' }, 500); }
  const pub = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: v, error: vErr } = await pub.auth.verifyOtp({ type: 'magiclink', token_hash: link.properties.hashed_token });
  if (vErr || !v?.session) { console.error('verify', vErr?.message); return json({ result: 'error' }, 500); }
  return json({ result: 'ok', session: { access_token: v.session.access_token, refresh_token: v.session.refresh_token } });
});
