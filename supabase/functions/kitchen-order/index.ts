// Kitchen order: an admin places an order for a customer (phone, stall, WhatsApp).
// The member is found by email or WhatsApp number, or created, so the Joy Card stamp is theirs.
// Prices, the deal, open/closed and the reward are still decided by the price_order trigger.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (message: string) => json({ result: 'error', message });
// UK numbers typed as 07… or +44 7… or 0044 7… are the same person.
const phoneKey = (p: string) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '44' + d.slice(1); return d; };
const GUEST_DOMAIN = 'members.stirringupjoy.app';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ result: 'error' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('Authorization') || '';

  // Only a signed-in admin may order for someone else.
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: me } = await caller.auth.getUser();
  const { data: isAdmin } = await caller.rpc('is_admin');
  if (!me?.user || isAdmin !== true) return json({ result: 'error', message: 'Only the kitchen can do that' }, 403);

  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* bad body */ }
  const name = String(b.name ?? '').trim().slice(0, 80);
  const phone = String(b.phone ?? '').trim().slice(0, 30);
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 120);
  if (!name) return fail('Add their name');
  if (phoneKey(phone).length < 8) return fail('Add their WhatsApp number');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail('That email doesn’t look right');
  if (email.endsWith('@' + GUEST_DOMAIN)) return fail('That email doesn’t look right');

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: admins } = await admin.from('admins').select('user_id');
  const kitchen = new Set((admins || []).map((a: { user_id: string }) => a.user_id));

  // Find the member: email first, then WhatsApp number. Kitchen accounts never count.
  let memberId: string | null = null;
  if (email) {
    for (let page = 1; page < 50 && !memberId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) { console.error('list users', error.message); return json({ result: 'error' }, 500); }
      const hit = data.users.find((u) => (u.email || '').toLowerCase() === email && !kitchen.has(u.id));
      if (hit) memberId = hit.id;
      if (data.users.length < 1000) break;
    }
  }
  const { data: profiles } = await admin.from('profiles').select('id, name, phone');
  if (!memberId) {
    const key = phoneKey(phone);
    memberId = (profiles || []).find((p: { id: string; phone: string }) => phoneKey(p.phone) === key && !kitchen.has(p.id))?.id ?? null;
  }

  let created = false;
  if (!memberId) {
    // A new member. Without an email they get an address nobody receives mail at; the kitchen can add the real one later.
    const pw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('');
    const { data, error } = await admin.auth.admin.createUser({
      email: email || `guest-${crypto.randomUUID()}@${GUEST_DOMAIN}`, password: pw, email_confirm: true,
      user_metadata: { name, has_pin: false, added_by_kitchen: true },
    });
    if (error || !data?.user) { console.error('create user', error?.message); return fail('Couldn’t start a Joy Card for them'); }
    memberId = data.user.id; created = true;
  }
  // Fill in their profile without overwriting what they chose themselves.
  const prof = (profiles || []).find((p: { id: string }) => p.id === memberId) as { name: string; phone: string } | undefined;
  const pr = prof
    ? await admin.from('profiles').update({ ...(prof.name ? {} : { name }), ...(prof.phone ? {} : { phone }) }).eq('id', memberId)
    : await admin.from('profiles').insert({ id: memberId, name, phone });
  if (pr.error) { console.error('profile', pr.error.message); return json({ result: 'error' }, 500); }

  const lines = Array.isArray(b.lines) ? (b.lines as Array<{ id: unknown; qty: unknown }>).slice(0, 40).map((l) => ({ id: String(l?.id ?? ''), qty: Number(l?.qty) })) : [];
  const { data: order, error: oErr } = await admin.from('orders').insert({
    user_id: memberId, placed_by: me.user.id, lines, pickup_id: String(b.pickup_id ?? ''), name,
    note: String(b.note ?? '').slice(0, 500), use_reward: b.use_reward === true,
  }).select().single();
  if (oErr) return fail(oErr.message);
  return json({ result: 'ok', order, member: { id: memberId, created } });
});
