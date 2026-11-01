// Postage on a posted order starts 'to be confirmed'; the kitchen sets it with set_postage.
// Kitchen order: an admin places an order for a customer (phone, stall, WhatsApp), or adds/edits a customer.
//   { action: 'order', member_id?, name, phone, social?, email?, address?, fulfilment, pickup_id, lines, note, kitchen_note, use_reward, adjust?, adjust_reason? }
//   { action: 'save-customer', member_id?, name, phone, phone2?, social?, email?, address? }
// A customer is reached by WhatsApp or by a social handle (Instagram): one of the two is needed.
// The member is the one picked (member_id), else found by email or WhatsApp number, else created,
// so the Joy Card stamp is theirs. Prices, postage, the deal, open/closed and the reward are still
// decided by the price_order trigger.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (message: string) => json({ result: 'error', message });
// UK numbers typed as 07…, 7…, +44 7…, +44 (0)7… or 0044 7… are the same person (same rule as app.js).
const phoneKey = (p: string) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('440')) d = '44' + d.slice(3); else if (d.startsWith('0')) d = '44' + d.slice(1); else if (d.length === 10 && d[0] === '7' && !/^\s*\+/.test(p)) d = '44' + d; return d; };
// Stored tidily: UK mobiles as +44 7700 900111, anything else as typed.
const fmtPhone = (p: string) => { const s = String(p || '').trim(), k = phoneKey(s); return /^447\d{9}$/.test(k) ? `+44 ${k.slice(2, 6)} ${k.slice(6)}` : s; };
// UK postcodes, stored as SW1A 1AA.
const pcParts = (v: string) => String(v || '').replace(/\s+/g, '').toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
const GUEST_DOMAIN = 'members.stirringupjoy.app';
const socialKey = (s: string) => String(s || '').trim().toLowerCase().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');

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
  const phone = fmtPhone(String(b.phone ?? '').trim().slice(0, 30));
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 120);
  const social = String(b.social ?? '').trim().slice(0, 60);
  const phone2 = fmtPhone(String(b.phone2 ?? '').trim().slice(0, 30));
  if (!name) return fail('Add their name');
  if (phoneKey(phone).length < 8 && !socialKey(social)) return fail('Add their WhatsApp number or Instagram');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail('That email doesn’t look right');
  if (email.endsWith('@' + GUEST_DOMAIN)) return fail('That email doesn’t look right');
  const action = b.action === 'save-customer' ? 'save-customer' : 'order';
  const a = (b.address && typeof b.address === 'object' ? b.address : {}) as Record<string, unknown>;
  const address = Object.fromEntries((['line1', 'line2', 'city', 'postcode', 'phone', 'safe'] as const).map((k) => [k, String(a[k] ?? '').trim().slice(0, k === 'postcode' ? 12 : k === 'phone' ? 30 : 120)]));
  // The postage note ("Royal Mail Tracked only") belongs to this order, not to the customer's saved address.
  const postNote = String(a.note ?? '').trim().slice(0, 200);
  if (address.postcode) { const m = pcParts(address.postcode); if (!m) return fail('That postcode doesn’t look right'); address.postcode = `${m[1]} ${m[2]}`; }
  if (address.phone) address.phone = fmtPhone(address.phone);
  const hasAddress = !!(address.line1 && address.city && address.postcode);
  if (action === 'order' && b.fulfilment === 'post' && !hasAddress) return fail('Add the address to post it to');

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: admins } = await admin.from('admins').select('user_id');
  const kitchen = new Set((admins || []).map((a: { user_id: string }) => a.user_id));

  // Find the member: the one picked, then email, then WhatsApp number. Kitchen accounts never count.
  let memberId: string | null = null;
  const picked = String(b.member_id ?? '');
  if (picked) {
    const { data } = await admin.from('profiles').select('id').eq('id', picked).maybeSingle();
    if (!data) return fail('That customer isn’t on the list any more');
    // A kitchen account can have its details edited, but the kitchen doesn't place orders on it from here.
    if (kitchen.has(picked) && action !== 'save-customer') return fail('That’s a kitchen account. To order for yourself, use Cashier → For me');
    memberId = picked;
  }
  if (!memberId && email) {
    for (let page = 1; page < 50 && !memberId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) { console.error('list users', error.message); return json({ result: 'error' }, 500); }
      const hit = data.users.find((u) => (u.email || '').toLowerCase() === email && !kitchen.has(u.id));
      if (hit) memberId = hit.id;
      if (data.users.length < 1000) break;
    }
  }
  const { data: profiles } = await admin.from('profiles').select('id, name, phone, phone2, social');
  type P = { id: string; name: string; phone: string; phone2: string; social: string };
  if (!memberId && phoneKey(phone).length >= 8) {
    // Their WhatsApp number, or the other phone the kitchen saved for them.
    const key = phoneKey(phone);
    memberId = ((profiles || []) as P[]).find((p) => [p.phone, p.phone2].some((x) => phoneKey(x) === key) && !kitchen.has(p.id))?.id ?? null;
  }
  if (!memberId && socialKey(social)) {
    const key = socialKey(social);
    memberId = ((profiles || []) as P[]).find((p) => socialKey(p.social) === key && !kitchen.has(p.id))?.id ?? null;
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
  // Saving a customer overwrites what the kitchen typed. Placing an order only fills in what's missing,
  // except the postage address, which is kept as the latest one they gave.
  const prof = ((profiles || []) as P[]).find((p) => p.id === memberId);
  const edit = action === 'save-customer'
    ? { name, phone, phone2, social, ...(hasAddress || !Object.values(address).some(Boolean) ? { address: hasAddress ? address : {} } : {}) }
    : { ...(prof?.name ? {} : { name }), ...(prof?.phone || !phone ? {} : { phone }), ...(prof?.social || !social ? {} : { social }), ...(hasAddress ? { address } : {}) };
  const pr = prof
    ? (Object.keys(edit).length ? await admin.from('profiles').update(edit).eq('id', memberId) : { error: null })
    : await admin.from('profiles').insert({ id: memberId, name, phone, social, ...(hasAddress ? { address } : {}) });
  if (pr.error) { console.error('profile', pr.error.message); return json({ result: 'error' }, 500); }
  if (action === 'save-customer') return json({ result: 'ok', member: { id: memberId, created } });

  const lines = Array.isArray(b.lines) ? (b.lines as Array<{ id: unknown; qty: unknown; frozen: unknown }>).slice(0, 40).map((l) => ({ id: String(l?.id ?? ''), qty: Number(l?.qty), frozen: l?.frozen === true })) : [];
  const { data: order, error: oErr } = await admin.from('orders').insert({
    user_id: memberId, placed_by: me.user.id, lines, pickup_id: String(b.pickup_id ?? ''), name,
    fulfilment: b.fulfilment === 'post' ? 'post' : 'pickup', address: b.fulfilment === 'post' ? { ...address, note: postNote } : null,
    note: String(b.note ?? '').slice(0, 500), kitchen_note: String(b.kitchen_note ?? '').slice(0, 500), use_reward: b.use_reward === true,
    // The box the kitchen picked at its checkout (price_order charges it); otherwise postage stays to confirm.
    post_size: b.fulfilment === 'post' && ['normal', 'medium', 'large'].includes(String(b.post_size)) ? String(b.post_size) : 'tbc',
  }).select().single();
  if (oErr) return fail(oErr.message);
  // A discount the kitchen gave at its checkout: saved as the order's adjustment with its reason, and the
  // total follows (never below £0). Customers can't set this; only this function, as the kitchen, does.
  const adjust = Math.round(Number(b.adjust) * 100) / 100, reason = String(b.adjust_reason ?? '').trim().slice(0, 120);
  if (Number.isFinite(adjust) && adjust < 0 && adjust >= -1000 && reason) {
    const { data: adj, error: aErr } = await admin.from('orders')
      .update({ adjust, adjust_reason: reason, total: Math.max(0, Number(order.subtotal) - Number(order.discount) + Number(order.post_fee) + adjust) })
      .eq('id', order.id).select().single();
    if (aErr) { console.error('adjust', aErr.message); return json({ result: 'ok', order, member: { id: memberId, created }, warning: 'Order placed, but the discount wasn’t saved. Add it with Edit order.' }); }
    return json({ result: 'ok', order: adj, member: { id: memberId, created } });
  }
  return json({ result: 'ok', order, member: { id: memberId, created } });
});
