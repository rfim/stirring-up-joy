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
