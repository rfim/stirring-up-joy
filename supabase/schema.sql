-- Stirring Up Joy: database schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Then run seed.sql for the first menu.
--
-- Who can do what (enforced by row level security, not by the web page):
--   anyone            reads the menu and the per-dish rating summary
--   signed-in person  reads and edits their own profile, places orders at the
--                     server's prices, cancels their own order while it is new,
--                     rates their own collected orders
--   admin             reads everything, changes order status, edits the menu,
--                     marks Joy Card rewards used, uploads dish photos

-- ---------- admins ----------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- menu and batch settings (one row) ----------
create table public.menu_config (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create trigger menu_config_touch before update on public.menu_config
  for each row execute function public.touch_updated_at();

-- ---------- customers ----------
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  phone text not null default '' check (char_length(phone) <= 30),
  hometown text not null default '' check (char_length(hometown) <= 60),
  area text not null default '' check (char_length(area) <= 60),
  wishes text[] not null default '{}' check (cardinality(wishes) <= 5),
  wish_other text not null default '' check (char_length(wish_other) <= 200),
  redeemed int not null default 0 check (redeemed >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  code text not null default '',
  batch text not null default '',
  batch_title text not null default '',
  lines jsonb not null,
  subtotal numeric(8, 2) not null default 0,
  discount numeric(8, 2) not null default 0,
  total numeric(8, 2) not null default 0,
  pickup_id text not null,
  pickup text not null default '',
  name text not null default '' check (char_length(name) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  use_reward boolean not null default false,
  status text not null default 'new' check (status in ('new', 'confirmed', 'ready', 'collected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id);
create index orders_batch_idx on public.orders (batch);
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- Joy Card: stamps not yet turned into a used reward.
create or replace function public.rewards_ready(target uuid) returns int
language sql stable security definer set search_path = public as $$
  with s as (
    select
      (select count(*) from public.orders o where o.user_id = target and o.status = 'collected') as stamps,
      (select redeemed from public.profiles p where p.id = target) as redeemed,
      greatest(2, coalesce((select (data -> 'reward' ->> 'stamps')::int from public.menu_config where id = 1), 6)) as need
  )
  select greatest(0, ((stamps - coalesce(redeemed, 0) * need) / need)::int) from s;
$$;

-- The server prices every order from the published menu, so a customer
-- cannot send their own prices, a sold-out dish or a closed batch.
create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  q int;
  min_items int;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', (item ->> 'price')::numeric, 'qty', q));
    sub := sub + q * (item ->> 'price')::numeric;
    n := n + q;
  end loop;

  select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
  if pk is null then
    raise exception 'Unknown pick-up point';
  end if;

  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.user_id := auth.uid();
  new.lines := priced;
  new.subtotal := sub;
  new.discount := case when min_items > 0 and n >= min_items
                       then least(coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;
  new.total := sub - new.discount;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  new.use_reward := new.use_reward and public.rewards_ready(auth.uid()) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;
create trigger orders_price before insert on public.orders
  for each row execute function public.price_order();

-- ---------- ratings ----------
create table public.ratings (
  order_id uuid primary key references public.orders (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  dishes jsonb not null default '{}'::jsonb check (jsonb_typeof(dishes) = 'object'),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index ratings_user_idx on public.ratings (user_id);

-- Public average per dish, without exposing who rated what.
create or replace function public.dish_rating_summary()
returns table (dish_id text, avg_stars numeric, ratings int)
language sql stable security definer set search_path = public as $$
  select d.key, round(avg(d.value::int), 1), count(*)::int
  from public.ratings r, jsonb_each_text(r.dishes) d
  where d.value ~ '^[1-5]$'
  group by d.key;
$$;

-- Admin hands over a Joy Card reward.
create or replace function public.redeem_reward(target uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  left_over int;
begin
  if not public.is_admin() then
    raise exception 'Only admins can mark rewards used';
  end if;
  perform 1 from public.profiles where id = target for update;
  if public.rewards_ready(target) < 1 then
    raise exception 'No reward ready for this customer';
  end if;
  update public.profiles set redeemed = redeemed + 1 where id = target;
  select public.rewards_ready(target) into left_over;
  return left_over;
end $$;

-- ---------- privileges ----------
revoke all on public.admins, public.menu_config, public.profiles, public.orders, public.ratings from anon, authenticated;

grant select on public.menu_config to anon, authenticated;
grant insert, update on public.menu_config to authenticated;

grant select on public.admins to authenticated;

grant select on public.profiles to authenticated;
grant insert (id, name, phone, hometown, area, wishes, wish_other) on public.profiles to authenticated;
grant update (name, phone, hometown, area, wishes, wish_other) on public.profiles to authenticated;

grant select on public.orders to authenticated;
grant insert (lines, pickup_id, name, note, use_reward) on public.orders to authenticated;
grant update (status) on public.orders to authenticated;

grant select, insert on public.ratings to authenticated;

-- Internal helpers: only triggers and other functions call these.
revoke all on function public.price_order(), public.rewards_ready(uuid), public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.is_admin(), public.redeem_reward(uuid), public.dish_rating_summary() from public, anon;
grant execute on function public.is_admin(), public.redeem_reward(uuid) to authenticated;
grant execute on function public.dish_rating_summary() to anon, authenticated;

-- ---------- row level security ----------
alter table public.admins enable row level security;
alter table public.menu_config enable row level security;
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.ratings enable row level security;

create policy "see own admin row" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create policy "menu is public" on public.menu_config for select to anon, authenticated using (true);
create policy "admins create menu" on public.menu_config for insert to authenticated with check (public.is_admin());
create policy "admins edit menu" on public.menu_config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own orders or admin" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "place own order" on public.orders for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "cancel own new order" on public.orders for update to authenticated
  using (user_id = (select auth.uid()) and status = 'new')
  with check (user_id = (select auth.uid()) and status = 'cancelled');
create policy "admins change status" on public.orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "own ratings or admin" on public.ratings for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "rate own collected order" on public.ratings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.orders o
                where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'collected')
  );

-- ---------- live updates ----------
do $$
begin
  alter publication supabase_realtime add table public.orders, public.menu_config;
exception when undefined_object then
  raise notice 'supabase_realtime publication not found; live updates are off';
end $$;

-- ---------- dish photos ----------
insert into storage.buckets (id, name, public)
values ('dish-photos', 'dish-photos', true)
on conflict (id) do nothing;

create policy "admins upload dish photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'dish-photos' and public.is_admin());

-- ---------- kitchen PIN (hold the logo on the site) ----------
-- Only a bcrypt hash is stored; set or change the PIN with:
--   insert into public.admin_pin (id, pin_hash) values (1, extensions.crypt('<PIN>', extensions.gen_salt('bf', 10)))
--   on conflict (id) do update set pin_hash = excluded.pin_hash, updated_at = now();
-- A signed-in person who enters it becomes an admin. Five wrong tries lock them out for 15 minutes.
create table public.admin_pin (
  id int primary key default 1 check (id = 1),
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
create table public.admin_pin_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  ok boolean not null,
  at timestamptz not null default now()
);
create index admin_pin_attempts_user_at on public.admin_pin_attempts (user_id, at);
alter table public.admin_pin enable row level security;
alter table public.admin_pin_attempts enable row level security;
revoke all on public.admin_pin, public.admin_pin_attempts from anon, authenticated;

create or replace function public.unlock_admin(pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid();
  h text;
  fails int;
begin
  if uid is null then return 'signin'; end if;
  if exists (select 1 from public.admins where user_id = uid) then return 'ok'; end if;
  select count(*) into fails from public.admin_pin_attempts
    where user_id = uid and not ok and at > now() - interval '15 minutes';
  if fails >= 5 then return 'locked'; end if;
  select pin_hash into h from public.admin_pin where id = 1;
  if h is null or pin is null or pin !~ '^[0-9]{4,8}$' or extensions.crypt(pin, h) <> h then
    insert into public.admin_pin_attempts (user_id, ok) values (uid, false);
    return case when fails + 1 >= 5 then 'locked' else 'wrong' end;
  end if;
  insert into public.admin_pin_attempts (user_id, ok) values (uid, true);
  insert into public.admins (user_id) values (uid) on conflict do nothing;
  return 'ok';
end $$;
revoke all on function public.unlock_admin(text) from public, anon;
grant execute on function public.unlock_admin(text) to authenticated;

-- ---------- "I've paid" from the order screen ----------
-- A customer may stamp paid_claimed_at on their own order while it is new;
-- only the kitchen moves it to confirmed after checking the payment.
alter table public.orders add column paid_claimed_at timestamptz;
grant update (paid_claimed_at) on public.orders to authenticated;
create policy "mark own new order paid" on public.orders for update to authenticated
  using (user_id = (select auth.uid()) and status = 'new')
  with check (user_id = (select auth.uid()) and status = 'new');

-- ---------- payments recorded by the kitchen ----------
alter table public.orders
  add column paid_at timestamptz,
  add column paid_method text check (paid_method in ('bank', 'cash', 'revolut', 'link')),
  add column paid_amount numeric(8, 2) check (paid_amount >= 0);
grant update (paid_at, paid_method, paid_amount) on public.orders to authenticated;

create or replace function public.guard_payment_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.paid_at is distinct from old.paid_at or new.paid_method is distinct from old.paid_method or new.paid_amount is distinct from old.paid_amount)
     and not public.is_admin() then
    raise exception 'Only the kitchen can record payments';
  end if;
  return new;
end $$;
revoke all on function public.guard_payment_fields() from public, anon, authenticated;
create trigger orders_guard_payment before update on public.orders
  for each row execute function public.guard_payment_fields();

-- ---------- member directory (admin) ----------
create or replace function public.admin_member_emails()
returns table (id uuid, email text, joined_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see member emails';
  end if;
  return query select u.id, u.email::text, u.created_at, u.last_sign_in_at from auth.users u;
end $$;
revoke all on function public.admin_member_emails() from public, anon;
grant execute on function public.admin_member_emails() to authenticated;
-- Emergency PIN for a member who forgot theirs: an admin gets a one-time 6-digit PIN to pass on.
-- The old PIN stops working, every device is signed out, and the member must choose a new PIN
-- right after signing in (has_pin = false triggers the app's "choose a new PIN" step).
create table if not exists public.pin_resets (
  id bigint generated always as identity primary key,
  member uuid not null references auth.users (id) on delete cascade,
  reset_by uuid references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
alter table public.pin_resets enable row level security;
drop policy if exists "admins read pin resets" on public.pin_resets;
create policy "admins read pin resets" on public.pin_resets for select to authenticated using (public.is_admin());

create or replace function public.admin_reset_member_pin(target uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  pin text;
begin
  if not public.is_admin() then
    raise exception 'Only the kitchen can do that' using errcode = '42501';
  end if;
  if exists (select 1 from public.admins where user_id = target) then
    raise exception 'Kitchen accounts can''t get an emergency PIN' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = target) then
    raise exception 'Member not found';
  end if;
  -- 6 random digits from a cryptographic source
  pin := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update auth.users
     set encrypted_password = extensions.crypt('suj-pin:' || pin, extensions.gen_salt('bf', 10)),
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('has_pin', false, 'pin_reset_at', now()),
         updated_at = now()
   where id = target;
  delete from auth.sessions where user_id = target;          -- signs the member out everywhere
  delete from auth.refresh_tokens where user_id = target::text;
  insert into public.pin_resets (member, reset_by) values (target, auth.uid());
  return pin;
end;
$$;
revoke all on function public.admin_reset_member_pin(uuid) from public, anon;
grant execute on function public.admin_reset_member_pin(uuid) to authenticated;


-- =====================================================================================================
-- Maheera (Kenduri's shared back office) — live since 2026-10-30 as Supabase migrations kenduri_outbox,
-- kenduri_stir_adapter and kenduri_config. Source of truth: rfim/maheera adapters/00_outbox.sql,
-- adapters/stir.sql and adapters/01_config.sql. Triggers on orders, menu_config and ratings write
-- signed events to kenduri.outbox; pg_cron posts them to the kenduri-relay Edge Function every 15 minutes.
-- The triggers are fail-safe: if Maheera ever fails, the order still goes through and a warning is logged.
-- Settings for the Edge Functions live in Vault (maheera_*), readable only by the service role through
-- public.kenduri_config(). Vault values are set in the SQL editor, never here.
-- =====================================================================================================

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create schema if not exists kenduri;
revoke all on schema kenduri from public, anon, authenticated;

create table if not exists kenduri.settings (
  id boolean primary key default true check (id),
  restaurant_id uuid not null,
  ingest_url text not null check (ingest_url ~ '^https://'),
  enabled boolean not null default true
);

create table if not exists kenduri.outbox (
  seq bigint generated always as identity primary key,
  event_id uuid not null unique default gen_random_uuid(),
  type text not null,
  occurred_at timestamptz not null default now(),
  payload jsonb not null,
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  request_id bigint,                               -- pg_net request in flight
  sent_at timestamptz,
  delivered_at timestamptz,
  last_status int,
  last_error text
);
create index if not exists outbox_pending_idx on kenduri.outbox (next_attempt_at) where delivered_at is null;

create or replace function kenduri.customer_ref(p_uid uuid)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select case when p_uid is null then null else
    left(encode(extensions.hmac(p_uid::text,
      (select decrypted_secret from vault.decrypted_secrets where name = 'kenduri_customer_salt'), 'sha256'), 'hex'), 32)
  end
$$;

create or replace function kenduri.emit(p_type text, p_payload jsonb, p_at timestamptz default now())
returns void
language sql
security definer
set search_path to ''
as $$
  insert into kenduri.outbox (type, payload, occurred_at)
  select p_type, jsonb_strip_nulls(p_payload), coalesce(p_at, now())
  where exists (select 1 from kenduri.settings where enabled)
$$;

create or replace function kenduri.deliver(p_limit int default 50)
returns int
language plpgsql
security definer
set search_path to ''
as $$
declare
  cfg kenduri.settings; o kenduri.outbox; r record; v_secret text; v_env text; v_ts bigint; n int := 0;
begin
  select * into cfg from kenduri.settings where enabled;
  if not found then return 0; end if;

  for r in
    select ob.seq, ob.sent_at, resp.status_code, resp.error_msg, resp.id is not null as answered
    from kenduri.outbox ob
    left join net._http_response resp on resp.id = ob.request_id
    where ob.request_id is not null and ob.delivered_at is null
  loop
    if r.answered and r.status_code between 200 and 299 then
      update kenduri.outbox set delivered_at = now(), last_status = r.status_code, request_id = null where seq = r.seq;
    elsif r.answered or r.sent_at < now() - interval '2 minutes' then
      update kenduri.outbox
        set request_id = null, attempts = attempts + 1, last_status = r.status_code, last_error = left(r.error_msg, 300),
            next_attempt_at = now() + least(interval '1 hour', interval '30 seconds' * power(2, attempts))
        where seq = r.seq;
    end if;
  end loop;

  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'kenduri_signing_secret';
  for o in
    select * from kenduri.outbox
    where delivered_at is null and request_id is null and next_attempt_at <= now()
    order by seq limit p_limit
  loop
    v_env := jsonb_build_object('contract', 'maheera/v1', 'event_id', o.event_id, 'type', o.type,
                                'occurred_at', o.occurred_at, 'seq', o.seq, 'payload', o.payload)::text;
    v_ts := extract(epoch from now())::bigint;
    update kenduri.outbox set sent_at = now(), request_id = net.http_post(
      url := cfg.ingest_url,
      body := jsonb_build_object('envelope', v_env),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-Kenduri-Restaurant', cfg.restaurant_id,
        'X-Kenduri-Timestamp', v_ts::text,
        'X-Kenduri-Signature', 'v1=' || encode(extensions.hmac(v_ts::text || '.' || v_env, v_secret, 'sha256'), 'hex')),
      timeout_milliseconds := 10000)
    where seq = o.seq;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function kenduri.replay(p_from_seq bigint)
returns int
language sql
security definer
set search_path to ''
as $$
  with u as (
    update kenduri.outbox set delivered_at = null, request_id = null, next_attempt_at = now()
    where seq >= p_from_seq returning 1
  ) select count(*)::int from u
$$;

create or replace function kenduri.prune()
returns void
language sql
security definer
set search_path to ''
as $$
  delete from kenduri.outbox where delivered_at < now() - interval '30 days'
$$;

select cron.schedule('kenduri-deliver', '*/15 * * * *', 'select kenduri.deliver()');
select cron.schedule('kenduri-prune', '17 3 * * *', 'select kenduri.prune()');

create table if not exists kenduri.stir_collections (
  order_id uuid primary key,
  n int not null default 0
);

create or replace function kenduri.stir_lines(p_lines jsonb)
returns jsonb
language sql
immutable
set search_path to ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_id', l ->> 'id', 'name', l ->> 'name', 'qty', (l ->> 'qty')::int, 'unit_price', (l ->> 'price')::numeric
  ) order by n), '[]')
  from jsonb_array_elements(p_lines) with ordinality as t(l, n)
$$;

create or replace function kenduri.stir_preorder(o public.orders)
returns jsonb
language sql
stable
set search_path to ''
as $$
  select jsonb_build_object(
    'source_ref', o.id, 'batch_ref', o.batch, 'status', o.status,
    'lines', kenduri.stir_lines(o.lines), 'subtotal', o.subtotal, 'discount', o.discount, 'total', o.total,
    'pickup', o.pickup, 'customer_ref', kenduri.customer_ref(o.user_id))
$$;

create or replace function kenduri.stir_orders_changed()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare v_n int;
begin
  if tg_op = 'INSERT' then
    perform kenduri.emit('preorder.upserted', kenduri.stir_preorder(new), new.created_at);
    return new;
  end if;

  if new.status = 'collected' and old.status <> 'collected' then
    insert into kenduri.stir_collections (order_id, n) values (new.id, 1)
    on conflict (order_id) do update set n = kenduri.stir_collections.n + 1
    returning n into v_n;
    perform kenduri.emit('sale.completed', jsonb_build_object(
      'source_ref', new.id || ':' || v_n,
      'order_ref', new.id,
      'channel', 'preorder',
      'batch_ref', new.batch,
      'lines', kenduri.stir_lines(new.lines),
      'subtotal', new.subtotal,
      'discount', new.discount,
      'total', new.total,
      'tenders', jsonb_build_object(coalesce(new.paid_method, 'unpaid'), new.total),
      'customer_ref', kenduri.customer_ref(new.user_id)));
  elsif old.status = 'collected' and new.status <> 'collected' then
    select n into v_n from kenduri.stir_collections where order_id = new.id;
    perform kenduri.emit('sale.reversed', jsonb_build_object(
      'source_ref', new.id || ':' || v_n, 'reason', 'status changed to ' || new.status));
  end if;

  if new.status = 'cancelled' and old.status <> 'cancelled' then
    perform kenduri.emit('preorder.cancelled', kenduri.stir_preorder(new));
  elsif new.status in ('new', 'confirmed', 'ready')
        and (new.status is distinct from old.status or new.lines is distinct from old.lines) then
    perform kenduri.emit('preorder.upserted', kenduri.stir_preorder(new));
  end if;

  if new.paid_at is not null and (old.paid_at is null or new.paid_amount is distinct from old.paid_amount
                                  or new.paid_method is distinct from old.paid_method) then
    perform kenduri.emit('payment.recorded', jsonb_build_object(
      'source_ref', new.id, 'method', new.paid_method,
      'amount', coalesce(new.paid_amount, new.total), 'paid_at', new.paid_at));
  end if;
  return new;
exception when others then
  raise warning 'kenduri: % event not recorded for order %: %', tg_op, new.id, sqlerrm;
  return new;
end $$;

drop trigger if exists kenduri_orders_insert on public.orders;
create trigger kenduri_orders_insert after insert on public.orders
  for each row execute function kenduri.stir_orders_changed();
drop trigger if exists kenduri_orders_update on public.orders;
create trigger kenduri_orders_update after update on public.orders
  for each row execute function kenduri.stir_orders_changed();

create or replace function kenduri.stir_menu_snapshot(p_data jsonb)
returns void
language sql
security definer
set search_path to ''
as $$
  select kenduri.emit('menu.snapshot', jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'item_id', m ->> 'id', 'name', m ->> 'name', 'category', m ->> 'category',
      'price', (m ->> 'price')::numeric, 'available', coalesce((m ->> 'available')::boolean, false),
      'attributes', jsonb_strip_nulls(jsonb_build_object('unit', m ->> 'unit'))))
    from jsonb_array_elements(p_data -> 'menu') m), '[]')))
$$;

create or replace function kenduri.stir_batch(p_data jsonb)
returns void
language sql
security definer
set search_path to ''
as $$
  select kenduri.emit('batch.updated', jsonb_build_object(
    'batch_ref', p_data ->> 'batchId', 'title', p_data ->> 'title',
    'open', coalesce((p_data ->> 'open')::boolean, false), 'closes_at', nullif(p_data ->> 'closesAt', '')))
  where coalesce(p_data ->> 'batchId', '') <> ''
$$;

create or replace function kenduri.stir_menu_changed()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if tg_op = 'INSERT' or new.data -> 'menu' is distinct from old.data -> 'menu' then
    perform kenduri.stir_menu_snapshot(new.data);
  end if;
  if tg_op = 'INSERT'
     or (new.data ->> 'batchId', new.data ->> 'title', new.data ->> 'open', new.data ->> 'closesAt')
        is distinct from (old.data ->> 'batchId', old.data ->> 'title', old.data ->> 'open', old.data ->> 'closesAt') then
    perform kenduri.stir_batch(new.data);
  end if;
  return new;
exception when others then
  raise warning 'kenduri: menu event not recorded: %', sqlerrm;
  return new;
end $$;

drop trigger if exists kenduri_menu_changed on public.menu_config;
create trigger kenduri_menu_changed after insert or update on public.menu_config
  for each row execute function kenduri.stir_menu_changed();

create or replace function kenduri.stir_rated()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform kenduri.emit('rating.submitted', jsonb_build_object(
    'order_ref', new.order_id, 'stars', new.stars, 'dishes', new.dishes), new.created_at);
  return new;
exception when others then
  raise warning 'kenduri: rating event not recorded for order %: %', new.order_id, sqlerrm;
  return new;
end $$;

drop trigger if exists kenduri_ratings on public.ratings;
create trigger kenduri_ratings after insert or update of stars, dishes on public.ratings
  for each row execute function kenduri.stir_rated();

create or replace function kenduri.stir_community_snapshot()
returns void
language sql
security definer
set search_path to ''
as $$
  with counts as (
    select 'wish' as kind, initcap(trim(w)) as key, count(*) as n
    from public.profiles, unnest(wishes) w where trim(w) <> '' group by 2
    union all
    select 'hometown', initcap(trim(hometown)), count(*) from public.profiles where trim(hometown) <> '' group by 2
    union all
    select 'area', upper(trim(area)), count(*) from public.profiles where trim(area) <> '' group by 2
  )
  select kenduri.emit('community.snapshot', jsonb_build_object(
    'as_of', (now() at time zone 'Europe/London')::date,
    'counts', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'key', left(key, 60), 'n', n))
                        from counts where n >= 5), '[]')))
$$;

create or replace function kenduri.reconcile(p_day date default (now() at time zone 'Europe/London')::date - 1)
returns void
language sql
security definer
set search_path to ''
as $$
  select kenduri.emit('reconcile.daily', jsonb_build_object(
    'day', p_day,
    'channels', jsonb_build_object(
      'preorder', (select jsonb_build_object('count', count(*), 'total', coalesce(sum(total), 0)) from public.orders
                   where status = 'collected' and (updated_at at time zone 'Europe/London')::date = p_day))))
$$;

select cron.schedule('kenduri-community', '23 2 * * *', 'select kenduri.stir_community_snapshot()');
select cron.schedule('kenduri-reconcile', '41 2 * * *', 'select kenduri.reconcile()');


create or replace function public.kenduri_config(p_name text)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = p_name
    and p_name in ('maheera_relay_database_url', 'maheera_auth_url', 'maheera_data_api_url',
                   'maheera_service_email', 'maheera_service_password', 'maheera_access_rpc')
$$;
revoke all on function public.kenduri_config(text) from public, anon, authenticated;
grant execute on function public.kenduri_config(text) to service_role;

-- ---------- the kitchen takes an order for a customer ----------
-- Only the kitchen-order Edge Function does this: it checks the caller is an admin, finds the member by
-- email or WhatsApp number (or creates one), and inserts with the service key. placed_by records who took it.
-- The browser can't set user_id or placed_by (no column grant), so customers still only order for themselves.
alter table public.orders add column if not exists placed_by uuid references auth.users (id) on delete set null;
create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  q int;
  min_items int;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', (item ->> 'price')::numeric, 'qty', q));
    sub := sub + q * (item ->> 'price')::numeric;
    n := n + q;
  end loop;

  select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
  if pk is null then
    raise exception 'Unknown pick-up point';
  end if;

  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  -- The kitchen-order Edge Function (service role) names the member; everyone else orders for themselves.
  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.lines := priced;
  new.subtotal := sub;
  new.discount := case when min_items > 0 and n >= min_items
                       then least(coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;
  new.total := sub - new.discount;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

-- ---------- kitchen login hardening ----------
-- Signed out, the kitchen-login Edge Function checks the PIN here (service role only) and then signs in the
-- Kitchen account, whose password is random and unknown. Wrong PINs count for everyone together:
-- 10 in 15 minutes locks the PIN for everyone (unlock_admin also keeps its 5-per-account limit).
alter table public.admin_pin_attempts alter column user_id drop not null;
alter table public.admin_pin_attempts add column if not exists via text not null default 'unlock';
create index if not exists admin_pin_attempts_fails on public.admin_pin_attempts (at) where not ok;

create or replace function public.kitchen_pin_check(pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare h text; fails int;
begin
  perform pg_advisory_xact_lock(hashtext('suj.kitchen_pin'));
  select count(*) into fails from public.admin_pin_attempts where not ok and at > now() - interval '15 minutes';
  if fails >= 10 then return 'locked'; end if;
  select pin_hash into h from public.admin_pin where id = 1;
  if h is null or pin is null or pin !~ '^[0-9]{4,8}$' or extensions.crypt(pin, h) <> h then
    insert into public.admin_pin_attempts (user_id, ok, via) values (null, false, 'kitchen-login');
    return case when fails + 1 >= 10 then 'locked' else 'wrong' end;
  end if;
  insert into public.admin_pin_attempts (user_id, ok, via) values (null, true, 'kitchen-login');
  return 'ok';
end $$;
revoke all on function public.kitchen_pin_check(text) from public, anon, authenticated;
grant execute on function public.kitchen_pin_check(text) to service_role;

create or replace function public.unlock_admin(pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); h text; fails int; all_fails int;
begin
  if uid is null then return 'signin'; end if;
  if exists (select 1 from public.admins where user_id = uid) then return 'ok'; end if;
  perform pg_advisory_xact_lock(hashtext('suj.kitchen_pin'));
  select count(*) into fails from public.admin_pin_attempts where user_id = uid and not ok and at > now() - interval '15 minutes';
  select count(*) into all_fails from public.admin_pin_attempts where not ok and at > now() - interval '15 minutes';
  if fails >= 5 or all_fails >= 10 then return 'locked'; end if;
  select pin_hash into h from public.admin_pin where id = 1;
  if h is null or pin is null or pin !~ '^[0-9]{4,8}$' or extensions.crypt(pin, h) <> h then
    insert into public.admin_pin_attempts (user_id, ok, via) values (uid, false, 'unlock');
    return case when fails + 1 >= 5 or all_fails + 1 >= 10 then 'locked' else 'wrong' end;
  end if;
  insert into public.admin_pin_attempts (user_id, ok, via) values (uid, true, 'unlock');
  insert into public.admins (user_id) values (uid) on conflict do nothing;
  return 'ok';
end $$;

-- The Kitchen account's password is long and random (re-run to rotate it; this also signs it out everywhere).
update auth.users
   set encrypted_password = extensions.crypt(encode(extensions.gen_random_bytes(32), 'hex'), extensions.gen_salt('bf', 10))
 where email = 'kitchen@stirringupjoy.app';
delete from auth.sessions where user_id in (select id from auth.users where email = 'kitchen@stirringupjoy.app');

-- ---------- pick-up or post, frozen dishes, customer addresses ----------
-- An order is picked up (at a pick-up point) or posted (to an address, with the batch's postage fee).
-- Postage settings live in menu_config.data.postage: { enabled, fee, freeOver, note }; when missing,
-- postage is on at £6. The server sets the fee; the browser only says "post" and where.
-- Dishes can be marked frozen (menu item "frozen": true); the flag is copied onto the order line.
alter table public.orders add column if not exists fulfilment text not null default 'pickup';
alter table public.orders drop constraint if exists orders_fulfilment_check;
alter table public.orders add constraint orders_fulfilment_check check (fulfilment in ('pickup', 'post'));
alter table public.orders add column if not exists post_fee numeric(8, 2) not null default 0;
alter table public.orders add column if not exists address jsonb;
grant insert (fulfilment, address) on public.orders to authenticated;

alter table public.profiles add column if not exists address jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_address_size;
alter table public.profiles add constraint profiles_address_size check (octet_length(address::text) <= 600);
grant insert (address) on public.profiles to authenticated;
grant update (address) on public.profiles to authenticated;

create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
  fee numeric := 0;
  free_over numeric;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', (item ->> 'price')::numeric, 'qty', q,
      'frozen', coalesce((item ->> 'frozen')::boolean, false)));
    sub := sub + q * (item ->> 'price')::numeric;
    n := n + q;
  end loop;

  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0 and n >= min_items
                       then least(coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true, "fee": 6}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)));
    fee := greatest(0, coalesce(nullif(post ->> 'fee', '')::numeric, 6));
    free_over := coalesce(nullif(post ->> 'freeOver', '')::numeric, 0);
    if free_over > 0 and sub - new.discount >= free_over then fee := 0; end if;
    new.fulfilment := 'post';
    new.post_fee := fee;
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  -- The kitchen-order Edge Function (service role) names the member; everyone else orders for themselves.
  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

-- ---------- the way Stir already works (from the kitchen's own order app) ----------
-- * Deal: deal.off (£) for every deal.minItems portions (3 portions £1, 6 portions £2 ...).
-- * Postage by package size: menu_config.data.postage.sizes = { normal, medium, large } (default 3/5/8).
--   A customer's posted order starts as 'normal'; the kitchen changes the size (or a custom amount)
--   with set_postage(), and the total follows.
-- * Each line is 'Frozen' or the dish's usual preparation (menu item "prep", default 'Fresh');
--   a dish with "freeze": false can't be ordered frozen.
-- * Customers can be reached by WhatsApp or by a social handle (profiles.social).
-- * kitchen_note: the kitchen's own note on an order (courier, "atas nama ..."); only admins change it.
alter table public.orders add column if not exists post_size text not null default 'normal';
alter table public.orders drop constraint if exists orders_post_size_check;
alter table public.orders add constraint orders_post_size_check check (post_size in ('normal', 'medium', 'large', 'custom'));
alter table public.orders add column if not exists kitchen_note text not null default '';
alter table public.orders drop constraint if exists orders_kitchen_note_len;
alter table public.orders add constraint orders_kitchen_note_len check (char_length(kitchen_note) <= 500);
grant update (kitchen_note) on public.orders to authenticated;

alter table public.profiles add column if not exists social text not null default '';
alter table public.profiles drop constraint if exists profiles_social_len;
alter table public.profiles add constraint profiles_social_len check (char_length(social) <= 60);
grant insert (social) on public.profiles to authenticated;
grant update (social) on public.profiles to authenticated;

create or replace function public.guard_payment_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.paid_at is distinct from old.paid_at or new.paid_method is distinct from old.paid_method or new.paid_amount is distinct from old.paid_amount)
     and not public.is_admin() then
    raise exception 'Only the kitchen can record payments';
  end if;
  if new.kitchen_note is distinct from old.kitchen_note and not public.is_admin() then
    raise exception 'Only the kitchen can change its note';
  end if;
  return new;
end $$;

create or replace function public.postage_fee(size text, custom numeric default null) returns numeric
language sql stable security definer set search_path = public as $$
  select case when size = 'custom' then greatest(0, coalesce(custom, 0))
              else greatest(0, coalesce(nullif((select data -> 'postage' -> 'sizes' ->> size from public.menu_config where id = 1), '')::numeric,
                                        case size when 'medium' then 5 when 'large' then 8 else 3 end)) end;
$$;
revoke all on function public.postage_fee(text, numeric) from public, anon, authenticated;

-- The kitchen sets a posted order's package size (or a custom amount); the total follows.
create or replace function public.set_postage(target uuid, size text, custom numeric default null) returns numeric
language plpgsql security definer set search_path = public as $$
declare o public.orders; fee numeric;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  if size not in ('normal', 'medium', 'large', 'custom') then raise exception 'Unknown package size'; end if;
  select * into o from public.orders where id = target for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.fulfilment <> 'post' then raise exception 'That order isn''t posted'; end if;
  fee := public.postage_fee(size, custom);
  update public.orders set post_size = size, post_fee = fee, total = subtotal - discount + fee where id = target;
  return (select total from public.orders where id = target);
end $$;
revoke all on function public.set_postage(uuid, text, numeric) from public, anon;
grant execute on function public.set_postage(uuid, text, numeric) to authenticated;

create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  frozen boolean;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    frozen := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', (item ->> 'price')::numeric, 'qty', q, 'frozen', frozen,
      'prep', case when frozen then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    sub := sub + q * (item ->> 'price')::numeric;
    n := n + q;
  end loop;

  -- deal.off for every deal.minItems portions
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0
                       then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(new.address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(new.address ->> 'safe'), ''), 120));
    -- Customers start on the normal size; only the kitchen (service role) can choose another size here.
    if auth.role() <> 'service_role' or new.post_size is null or new.post_size not in ('normal', 'medium', 'large', 'custom') then
      new.post_size := 'normal';
    end if;
    new.post_fee := public.postage_fee(new.post_size, case when new.post_size = 'custom' then new.post_fee end);
    new.fulfilment := 'post';
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.post_size := 'normal';
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.kitchen_note := case when auth.role() = 'service_role' then left(coalesce(new.kitchen_note, ''), 500) else '' end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

-- ---------- frozen price (optional) ----------
-- A dish may set "frozenPrice"; a frozen portion then costs that instead of "price". Empty = same price.
create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  frozen boolean;
  price numeric;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    frozen := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
    -- A frozen portion costs the dish's frozenPrice when the kitchen set one, else the usual price.
    price := case when frozen and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', frozen,
      'prep', case when frozen then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    sub := sub + q * price;
    n := n + q;
  end loop;

  -- deal.off for every deal.minItems portions
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0
                       then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(new.address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(new.address ->> 'safe'), ''), 120));
    -- Customers start on the normal size; only the kitchen (service role) can choose another size here.
    if auth.role() <> 'service_role' or new.post_size is null or new.post_size not in ('normal', 'medium', 'large', 'custom') then
      new.post_size := 'normal';
    end if;
    new.post_fee := public.postage_fee(new.post_size, case when new.post_size = 'custom' then new.post_fee end);
    new.fulfilment := 'post';
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.post_size := 'normal';
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.kitchen_note := case when auth.role() = 'service_role' then left(coalesce(new.kitchen_note, ''), 500) else '' end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

-- ---------- the kitchen edits an order, adjusts its price, and customers get a second phone ----------
-- adjust: a kitchen-only amount added to the total (negative = a discount, e.g. "Diskon £10"), with a reason.
-- admin_edit_order re-prices the lines from the menu (a dish no longer on the menu keeps the price it had),
-- re-applies the deal and postage, and keeps the custom box fee if one was set.
alter table public.orders add column if not exists adjust numeric(8, 2) not null default 0;
alter table public.orders add column if not exists adjust_reason text not null default '';
alter table public.orders drop constraint if exists orders_adjust_check;
alter table public.orders add constraint orders_adjust_check check (adjust between -1000 and 1000 and char_length(adjust_reason) <= 120);
alter table public.profiles add column if not exists phone2 text not null default '';
alter table public.profiles drop constraint if exists profiles_phone2_len;
alter table public.profiles add constraint profiles_phone2_len check (char_length(phone2) <= 30);

create or replace function public.set_postage(target uuid, size text, custom numeric default null) returns numeric
language plpgsql security definer set search_path = public as $$
declare o public.orders; fee numeric;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  if size not in ('normal', 'medium', 'large', 'custom') then raise exception 'Unknown package size'; end if;
  select * into o from public.orders where id = target for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.fulfilment <> 'post' then raise exception 'That order isn''t posted'; end if;
  fee := public.postage_fee(size, custom);
  update public.orders set post_size = size, post_fee = fee, total = greatest(0, subtotal - discount + fee + adjust) where id = target;
  return (select total from public.orders where id = target);
end $$;

create or replace function public.admin_edit_order(target uuid, lines jsonb, note text, kitchen_note text, fulfilment text,
  pickup_id text, address jsonb, adjust numeric, adjust_reason text) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  o public.orders; cfg jsonb; ln jsonb; item jsonb; prev jsonb; pk jsonb;
  q int; fr boolean; price numeric; priced jsonb := '[]'::jsonb; sub numeric := 0; n int := 0;
  min_items int; disc numeric; fee numeric := 0; size text := 'normal'; addr jsonb; pid text; ptext text;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  select * into o from public.orders where id = target for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status in ('collected', 'cancelled') then raise exception 'Only open orders can be edited'; end if;
  select data into cfg from public.menu_config where id = 1;
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) = 0 or jsonb_array_length(lines) > 40 then
    raise exception 'Order has no dishes';
  end if;
  for ln in select value from jsonb_array_elements(lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 50 then raise exception 'Quantity must be between 1 and 50'; end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m where m ->> 'id' = ln ->> 'id';
    if item is null then
      select l into prev from jsonb_array_elements(o.lines) l
        where l ->> 'id' = ln ->> 'id' and coalesce((l ->> 'frozen')::boolean, false) = coalesce((ln ->> 'frozen')::boolean, false) limit 1;
      if prev is null then raise exception 'Dish is not on the menu: %', ln ->> 'id'; end if;
      price := (prev ->> 'price')::numeric;
      priced := priced || jsonb_build_array(prev || jsonb_build_object('qty', q));
    else
      fr := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
      price := case when fr and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
      priced := priced || jsonb_build_array(jsonb_build_object('id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', fr,
        'prep', case when fr then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    end if;
    sub := sub + q * price; n := n + q;
  end loop;
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  disc := case when min_items > 0 then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if fulfilment = 'post' then
    if address is null or jsonb_typeof(address) <> 'object' or coalesce(btrim(address ->> 'line1'), '') = ''
       or coalesce(btrim(address ->> 'city'), '') = '' or coalesce(btrim(address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    addr := jsonb_build_object('line1', left(btrim(address ->> 'line1'), 120), 'line2', left(coalesce(btrim(address ->> 'line2'), ''), 120),
      'city', left(btrim(address ->> 'city'), 60), 'postcode', upper(left(btrim(address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(address ->> 'safe'), ''), 120));
    size := case when o.fulfilment = 'post' then o.post_size else 'normal' end;
    fee := case when size = 'custom' then o.post_fee else public.postage_fee(size) end;
    pid := 'post'; ptext := 'Post · ' || (addr ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = admin_edit_order.pickup_id;
    if pk is not null then
      pid := pk ->> 'id'; ptext := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
    elsif admin_edit_order.pickup_id = o.pickup_id and o.fulfilment = 'pickup' then
      pid := o.pickup_id; ptext := o.pickup;   -- a pick-up point from an older batch stays as it was
    else
      raise exception 'Unknown pick-up point';
    end if;
  end if;
  adjust := round(coalesce(adjust, 0), 2);
  if adjust < -1000 or adjust > 1000 then raise exception 'Adjustment is too large'; end if;

  update public.orders set lines = priced, subtotal = sub, discount = disc,
    fulfilment = case when admin_edit_order.fulfilment = 'post' then 'post' else 'pickup' end,
    pickup_id = pid, pickup = ptext, address = addr, post_size = size, post_fee = fee,
    note = left(coalesce(admin_edit_order.note, ''), 500), kitchen_note = left(coalesce(admin_edit_order.kitchen_note, ''), 500),
    adjust = admin_edit_order.adjust, adjust_reason = left(coalesce(admin_edit_order.adjust_reason, ''), 120),
    total = greatest(0, sub - disc + fee + admin_edit_order.adjust)
  where id = target;
  return (select total from public.orders where id = target);
end $$;
revoke all on function public.admin_edit_order(uuid, jsonb, text, text, text, text, jsonb, numeric, text) from public, anon;
grant execute on function public.admin_edit_order(uuid, jsonb, text, text, text, text, jsonb, numeric, text) to authenticated;

-- ---------- postage is confirmed by the kitchen, and customers can leave a postage note ----------
-- A posted order starts with postage 'tbc' (to be confirmed, £0 on the total). The kitchen picks the box
-- (normal / medium / large) or a custom amount with set_postage, and the total follows. Customers are told
-- postage is extra and to wait for it before paying. address.note holds their postage request
-- ("Royal Mail Tracked only").
alter table public.orders drop constraint if exists orders_post_size_check;
alter table public.orders add constraint orders_post_size_check check (post_size in ('normal', 'medium', 'large', 'custom', 'tbc'));
alter table public.orders alter column post_size set default 'tbc';

create or replace function public.postage_fee(size text, custom numeric default null) returns numeric
language sql stable security definer set search_path = public as $$
  select case when size = 'tbc' then 0
              when size = 'custom' then greatest(0, coalesce(custom, 0))
              else greatest(0, coalesce(nullif((select data -> 'postage' -> 'sizes' ->> size from public.menu_config where id = 1), '')::numeric,
                                        case size when 'medium' then 5 when 'large' then 8 else 3 end)) end;
$$;
revoke all on function public.postage_fee(text, numeric) from public, anon, authenticated;

create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  frozen boolean;
  price numeric;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    frozen := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
    -- A frozen portion costs the dish's frozenPrice when the kitchen set one, else the usual price.
    price := case when frozen and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', frozen,
      'prep', case when frozen then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    sub := sub + q * price;
    n := n + q;
  end loop;

  -- deal.off for every deal.minItems portions
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0
                       then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(new.address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(new.address ->> 'safe'), ''), 120),
      'note', left(coalesce(btrim(new.address ->> 'note'), ''), 200));
    -- Postage starts 'to be confirmed' (£0): the kitchen picks the box or a custom amount with set_postage.
    -- Only the kitchen (service role) can choose a size here.
    if auth.role() <> 'service_role' or new.post_size is null or new.post_size not in ('normal', 'medium', 'large', 'custom', 'tbc') then
      new.post_size := 'tbc';
    end if;
    new.post_fee := public.postage_fee(new.post_size, case when new.post_size = 'custom' then new.post_fee end);
    new.fulfilment := 'post';
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.post_size := 'normal';
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.kitchen_note := case when auth.role() = 'service_role' then left(coalesce(new.kitchen_note, ''), 500) else '' end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

create or replace function public.admin_edit_order(target uuid, lines jsonb, note text, kitchen_note text, fulfilment text,
  pickup_id text, address jsonb, adjust numeric, adjust_reason text) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  o public.orders; cfg jsonb; ln jsonb; item jsonb; prev jsonb; pk jsonb;
  q int; fr boolean; price numeric; priced jsonb := '[]'::jsonb; sub numeric := 0; n int := 0;
  min_items int; disc numeric; fee numeric := 0; size text := 'normal'; addr jsonb; pid text; ptext text;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  select * into o from public.orders where id = target for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status in ('collected', 'cancelled') then raise exception 'Only open orders can be edited'; end if;
  select data into cfg from public.menu_config where id = 1;
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) = 0 or jsonb_array_length(lines) > 40 then
    raise exception 'Order has no dishes';
  end if;
  for ln in select value from jsonb_array_elements(lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 50 then raise exception 'Quantity must be between 1 and 50'; end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m where m ->> 'id' = ln ->> 'id';
    if item is null then
      select l into prev from jsonb_array_elements(o.lines) l
        where l ->> 'id' = ln ->> 'id' and coalesce((l ->> 'frozen')::boolean, false) = coalesce((ln ->> 'frozen')::boolean, false) limit 1;
      if prev is null then raise exception 'Dish is not on the menu: %', ln ->> 'id'; end if;
      price := (prev ->> 'price')::numeric;
      priced := priced || jsonb_build_array(prev || jsonb_build_object('qty', q));
    else
      fr := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
      price := case when fr and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
      priced := priced || jsonb_build_array(jsonb_build_object('id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', fr,
        'prep', case when fr then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    end if;
    sub := sub + q * price; n := n + q;
  end loop;
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  disc := case when min_items > 0 then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if fulfilment = 'post' then
    if address is null or jsonb_typeof(address) <> 'object' or coalesce(btrim(address ->> 'line1'), '') = ''
       or coalesce(btrim(address ->> 'city'), '') = '' or coalesce(btrim(address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    addr := jsonb_build_object('line1', left(btrim(address ->> 'line1'), 120), 'line2', left(coalesce(btrim(address ->> 'line2'), ''), 120),
      'city', left(btrim(address ->> 'city'), 60), 'postcode', upper(left(btrim(address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(address ->> 'safe'), ''), 120),
      'note', left(coalesce(btrim(address ->> 'note'), ''), 200));
    size := case when o.fulfilment = 'post' then o.post_size else 'tbc' end;
    fee := case when size = 'custom' then o.post_fee else public.postage_fee(size) end;
    pid := 'post'; ptext := 'Post · ' || (addr ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = admin_edit_order.pickup_id;
    if pk is not null then
      pid := pk ->> 'id'; ptext := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
    elsif admin_edit_order.pickup_id = o.pickup_id and o.fulfilment = 'pickup' then
      pid := o.pickup_id; ptext := o.pickup;   -- a pick-up point from an older batch stays as it was
    else
      raise exception 'Unknown pick-up point';
    end if;
  end if;
  adjust := round(coalesce(adjust, 0), 2);
  if adjust < -1000 or adjust > 1000 then raise exception 'Adjustment is too large'; end if;

  update public.orders set lines = priced, subtotal = sub, discount = disc,
    fulfilment = case when admin_edit_order.fulfilment = 'post' then 'post' else 'pickup' end,
    pickup_id = pid, pickup = ptext, address = addr, post_size = size, post_fee = fee,
    note = left(coalesce(admin_edit_order.note, ''), 500), kitchen_note = left(coalesce(admin_edit_order.kitchen_note, ''), 500),
    adjust = admin_edit_order.adjust, adjust_reason = left(coalesce(admin_edit_order.adjust_reason, ''), 120),
    total = greatest(0, sub - disc + fee + admin_edit_order.adjust)
  where id = target;
  return (select total from public.orders where id = target);
end $$;
revoke all on function public.admin_edit_order(uuid, jsonb, text, text, text, text, jsonb, numeric, text) from public, anon;
grant execute on function public.admin_edit_order(uuid, jsonb, text, text, text, text, jsonb, numeric, text) to authenticated;
-- ---------- packing: the kitchen ticks each bag as packed on the Cook list ----------
-- packed_at: when the bag was packed (null = not yet). Shared by every kitchen phone through the realtime feed on
-- orders. Only set_packed() changes it (admins only; customers have no column grant). A change to what is in the bag,
-- where it goes or its note, or a cancel, clears it, so an edited bag has to be packed (and checked) again.
-- Kenduri's triggers ignore it (no event is emitted for a packing tick).
alter table public.orders add column if not exists packed_at timestamptz;

create or replace function public.set_packed(target uuid, packed boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  update public.orders set packed_at = case when packed then coalesce(packed_at, now()) else null end
   where id = target and status <> 'cancelled'
   returning packed_at into t;
  if not found then raise exception 'Order not found or cancelled'; end if;
  return t;
end $$;
revoke all on function public.set_packed(uuid, boolean) from public, anon;
grant execute on function public.set_packed(uuid, boolean) to authenticated;

create or replace function public.orders_unpack_on_change() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.lines is distinct from old.lines or new.pickup_id is distinct from old.pickup_id
     or new.fulfilment is distinct from old.fulfilment or new.address is distinct from old.address
     or new.note is distinct from old.note or new.status = 'cancelled' then
    new.packed_at := null;
  end if;
  return new;
end $$;
drop trigger if exists orders_unpack on public.orders;
create trigger orders_unpack before update on public.orders
  for each row execute function public.orders_unpack_on_change();

-- ---------- customers can change their own rating (Joy Card page: "Change rating") ----------
-- Only stars, dishes and comment; never whose rating or which order it is. Same checks as rating it first.
grant update (stars, dishes, comment) on public.ratings to authenticated;
drop policy if exists "change own rating" on public.ratings;
create policy "change own rating" on public.ratings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.orders o
                where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'collected')
  );

-- ---------- a price adjustment always says why (kitchen Orders) ----------
-- The Edit order sheet asks for a reason before saving an adjustment; this makes it a rule, because the
-- reason is what the customer reads on the invoice. Rows saved before this keep working until they are next
-- changed. Safe to run twice.
create or replace function public.guard_adjust_reason() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(new.adjust, 0) <> 0 and btrim(coalesce(new.adjust_reason, '')) = ''
     and (new.adjust is distinct from old.adjust or new.adjust_reason is distinct from old.adjust_reason) then
    raise exception 'Give a reason for the price adjustment';
  end if;
  return new;
end $$;
revoke all on function public.guard_adjust_reason() from public, anon, authenticated;
drop trigger if exists orders_adjust_reason on public.orders;
create trigger orders_adjust_reason before update on public.orders
  for each row execute function public.guard_adjust_reason();

-- ---------- posting: the customer picks a box size ----------
-- A customer may choose normal, medium or large when posting; that box's price is charged straight away. 'tbc'
-- (or anything else) leaves postage to confirm, £0, for the kitchen to set. Only the kitchen can set a custom
-- amount (set_postage). The kitchen can still change the box on the order.
grant insert (post_size) on public.orders to authenticated;

create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  frozen boolean;
  price numeric;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    frozen := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
    -- A frozen portion costs the dish's frozenPrice when the kitchen set one, else the usual price.
    price := case when frozen and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', frozen,
      'prep', case when frozen then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    sub := sub + q * price;
    n := n + q;
  end loop;

  -- deal.off for every deal.minItems portions
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0
                       then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(new.address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(new.address ->> 'safe'), ''), 120),
      'note', left(coalesce(btrim(new.address ->> 'note'), ''), 200));
    -- Customers may pick normal, medium or large; only the kitchen (service role) may also send custom.
    if new.post_size is null
       or (auth.role() <> 'service_role' and new.post_size not in ('normal', 'medium', 'large', 'tbc'))
       or new.post_size not in ('normal', 'medium', 'large', 'custom', 'tbc') then
      new.post_size := 'tbc';
    end if;
    new.post_fee := public.postage_fee(new.post_size, case when new.post_size = 'custom' then new.post_fee end);
    new.fulfilment := 'post';
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.post_size := 'normal';
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.kitchen_note := case when auth.role() = 'service_role' then left(coalesce(new.kitchen_note, ''), 500) else '' end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

-- ---------- orders backup and restore ----------
-- The kitchen downloads every order as a JSON backup (a plain select). admin_restore_orders puts back the orders
-- from a backup that are missing here, unchanged: price_order lets a restored row through as it is (only while this
-- function runs), existing orders are never touched (on conflict do nothing), and a row that can't go in (its
-- customer is gone) is skipped and counted.
create or replace function public.price_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  ln jsonb;
  item jsonb;
  pk jsonb;
  post jsonb;
  q int;
  min_items int;
  frozen boolean;
  price numeric;
  priced jsonb := '[]'::jsonb;
  sub numeric := 0;
  n int := 0;
begin
  -- An order put back from a backup (admin_restore_orders) keeps exactly what it had.
  if current_setting('suj.restore', true) = 'on' then return new; end if;
  select data into cfg from public.menu_config where id = 1;
  if cfg is null or not coalesce((cfg ->> 'open')::boolean, false)
     or (coalesce(cfg ->> 'closesAt', '') <> '' and now() > (cfg ->> 'closesAt')::timestamptz) then
    raise exception 'Pre-order is closed';
  end if;
  if jsonb_typeof(new.lines) is distinct from 'array'
     or jsonb_array_length(new.lines) = 0 or jsonb_array_length(new.lines) > 40 then
    raise exception 'Order has no dishes';
  end if;

  for ln in select value from jsonb_array_elements(new.lines) loop
    q := nullif(ln ->> 'qty', '')::int;
    if q is null or q < 1 or q > 20 then
      raise exception 'Quantity must be between 1 and 20';
    end if;
    select m into item from jsonb_array_elements(cfg -> 'menu') m
      where m ->> 'id' = ln ->> 'id' and coalesce((m ->> 'available')::boolean, false);
    if item is null then
      raise exception 'Dish is not available: %', ln ->> 'id';
    end if;
    frozen := coalesce((ln ->> 'frozen')::boolean, false) and coalesce((item ->> 'freeze')::boolean, true);
    -- A frozen portion costs the dish's frozenPrice when the kitchen set one, else the usual price.
    price := case when frozen and coalesce(item ->> 'frozenPrice', '') ~ '^[0-9]+(\.[0-9]+)?$' then (item ->> 'frozenPrice')::numeric else (item ->> 'price')::numeric end;
    priced := priced || jsonb_build_array(jsonb_build_object(
      'id', item ->> 'id', 'name', item ->> 'name', 'price', price, 'qty', q, 'frozen', frozen,
      'prep', case when frozen then 'Frozen' else coalesce(nullif(item ->> 'prep', ''), 'Fresh') end));
    sub := sub + q * price;
    n := n + q;
  end loop;

  -- deal.off for every deal.minItems portions
  min_items := coalesce((cfg -> 'deal' ->> 'minItems')::int, 0);
  new.discount := case when min_items > 0
                       then least(floor(n::numeric / min_items) * coalesce((cfg -> 'deal' ->> 'off')::numeric, 0), sub) else 0 end;

  if coalesce(new.fulfilment, 'pickup') = 'post' then
    post := coalesce(cfg -> 'postage', '{"enabled": true}'::jsonb);
    if not coalesce((post ->> 'enabled')::boolean, true) then
      raise exception 'Postage is not available this batch';
    end if;
    if new.address is null or jsonb_typeof(new.address) <> 'object'
       or coalesce(btrim(new.address ->> 'line1'), '') = '' or coalesce(btrim(new.address ->> 'city'), '') = ''
       or coalesce(btrim(new.address ->> 'postcode'), '') = '' then
      raise exception 'Add the postage address';
    end if;
    new.address := jsonb_build_object(
      'line1', left(btrim(new.address ->> 'line1'), 120), 'line2', left(coalesce(btrim(new.address ->> 'line2'), ''), 120),
      'city', left(btrim(new.address ->> 'city'), 60), 'postcode', upper(left(btrim(new.address ->> 'postcode'), 12)),
      'phone', left(coalesce(btrim(new.address ->> 'phone'), ''), 30), 'safe', left(coalesce(btrim(new.address ->> 'safe'), ''), 120),
      'note', left(coalesce(btrim(new.address ->> 'note'), ''), 200));
    -- Customers may pick normal, medium or large; only the kitchen (service role) may also send custom.
    if new.post_size is null
       or (auth.role() <> 'service_role' and new.post_size not in ('normal', 'medium', 'large', 'tbc'))
       or new.post_size not in ('normal', 'medium', 'large', 'custom', 'tbc') then
      new.post_size := 'tbc';
    end if;
    new.post_fee := public.postage_fee(new.post_size, case when new.post_size = 'custom' then new.post_fee end);
    new.fulfilment := 'post';
    new.pickup_id := 'post';
    new.pickup := 'Post · ' || (new.address ->> 'postcode');
  else
    select p into pk from jsonb_array_elements(cfg -> 'pickups') p where p ->> 'id' = new.pickup_id;
    if pk is null then
      raise exception 'Unknown pick-up point';
    end if;
    new.fulfilment := 'pickup';
    new.address := null;
    new.post_fee := 0;
    new.post_size := 'normal';
    new.pickup := (pk ->> 'label') || case when coalesce(pk ->> 'when', '') <> '' then ' · ' || (pk ->> 'when') else '' end;
  end if;

  new.user_id := case when auth.role() = 'service_role' and new.user_id is not null then new.user_id else auth.uid() end;
  new.placed_by := case when auth.role() = 'service_role' then new.placed_by else null end;
  new.kitchen_note := case when auth.role() = 'service_role' then left(coalesce(new.kitchen_note, ''), 500) else '' end;
  new.lines := priced;
  new.subtotal := sub;
  new.total := sub - new.discount + new.post_fee;
  new.batch := coalesce(cfg ->> 'batchId', '');
  new.batch_title := coalesce(cfg ->> 'title', '');
  new.use_reward := new.use_reward and public.rewards_ready(new.user_id) > 0;
  new.status := 'new';
  new.code := 'SUJ-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  new.created_at := now();
  return new;
end $$;

create or replace function public.admin_restore_orders(rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0; s int := 0;
begin
  if not public.is_admin() then raise exception 'Only the kitchen can do that' using errcode = '42501'; end if;
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 500 then raise exception 'That isn''t a backup'; end if;
  perform set_config('suj.restore', 'on', true);
  for r in select value from jsonb_array_elements(rows) loop
    begin
      insert into public.orders select * from jsonb_populate_record(null::public.orders, r) on conflict (id) do nothing;
      if found then n := n + 1; end if;
    exception when others then s := s + 1;
    end;
  end loop;
  perform set_config('suj.restore', 'off', true);
  return jsonb_build_object('restored', n, 'skipped', s);
end $$;
revoke all on function public.admin_restore_orders(jsonb) from public, anon;
grant execute on function public.admin_restore_orders(jsonb) to authenticated;
