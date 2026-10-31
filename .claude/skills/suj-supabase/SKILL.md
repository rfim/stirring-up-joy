---
name: suj-supabase
description: Database, security and sign-in rules for Stirring Up Joy. Use before adding or changing a table, policy, function, trigger or storage rule, before touching sign-in, PINs, admin access or the kitchen lock, and whenever the app reads or writes Supabase.
---

# Stirring Up Joy: Supabase, security and sign-in

Project **stir_joy** (`mjxdymgsxeyrmgmkcwiu`). The site is static and public, and so is the anon key in `config.js`. Everything that matters is enforced in Postgres.

## Principles

1. **The database decides.** The browser is a view. If a rule matters (price, who sees what, who may change a status), it lives in a trigger, a row level security policy, a column grant or a `security definer` function.
2. **Least privilege.** Customers see and change only their own rows; admins are rows in `public.admins` and are checked with `public.is_admin()`.
3. **Mirror what is live.** Every change goes to Supabase as a migration and is appended to `supabase/schema.sql` in the same commit, written to run twice safely.

## What exists

| Object | What it enforces |
|---|---|
| `price_order()` trigger on `orders` insert | Recomputes lines, prices, the deal and the total from the published menu; refuses closed batches, past close dates and sold-out dishes |
| Policies on `profiles`, `orders`, `ratings` | Own rows only (admins see all); customers may only cancel a `new` order or mark it paid; ratings only for own collected orders |
| `guard_payment_fields()` trigger | Only admins set payment method, amount and paid time |
| `menu_config` (single row `id = 1`, `data` jsonb) | Public read; admin insert and update |
| `dish_rating_summary()` | Ratings are public only as an average per dish |
| `redeem_reward(target)` | Admin marks a Joy Card reward used |
| `unlock_admin(pin)` + `admin_pin` + `admin_pin_attempts` | Kitchen PIN check against a bcrypt hash, 5 tries per 15 minutes |
| `admin_member_emails()` | Admin-only list of member emails and sign-in dates |
| `admin_reset_member_pin(target)` + `pin_resets` | Emergency one-time PIN for a member (never for an admin), signs them out everywhere, logged |
| Storage bucket `dish-photos` | Public read, admin upload |
| Realtime on `orders`, `menu_config` | Live updates in the kitchen and for customers |

## Template: an admin-only function

```sql
create or replace function public.do_something(target uuid)
returns text language plpgsql security definer set search_path = public, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the kitchen can do that' using errcode = '42501';
  end if;
  -- validate every argument; never trust that the UI already did
  ...
end;
$$;
revoke all on function public.do_something(uuid) from public, anon;
grant execute on function public.do_something(uuid) to authenticated;
```

- Always `set search_path`. Always `revoke ... from public, anon`. Raise with a readable message; the app maps messages to friendly text in `explain()`.
- New tables: `enable row level security` immediately, then add policies. A table without policies is closed, which is the safe default.
- Random secrets come from `extensions.gen_random_bytes`, never `random()`.

## Applying a change

1. Read the current definitions first (`list_tables`, or `select pg_get_functiondef('public.fn'::regproc)`).
2. Apply with the Supabase `apply_migration` tool (snake_case name). It asks the owner to approve; if the approval times out, say so and stop. Don't retry in the same turn, and don't claim it is live.
3. Confirm: `select to_regprocedure('public.fn(uuid)')`, or query the policy.
4. Append the same SQL to `supabase/schema.sql`.
5. Run `get_advisors` (security) after schema changes.
6. Add the function to `tests/e2e/mock.js` so tests can call it, including its error path.

## Sign-in and PINs

- Customers sign in with **email + 6-digit PIN**. The Supabase password is `'suj-pin:' + pin` (`pinToPassword`). Sign-up sends a confirmation email with `data: { has_pin: true, name }`.
- `user_metadata.has_pin` false (or missing) forces the "choose your PIN" dialog after sign-in. An emergency PIN sets `has_pin: false` and `pin_reset_at`, so the member must pick a new one.
- The shared **Kitchen** account is `kitchen@stirringupjoy.app`. Its password is random and unknown: never derive a password from a PIN. Signed out, the app calls the `kitchen-login` Edge Function (`supabase/functions/`), which runs `kitchen_pin_check` (service role only, 10 wrong PINs in 15 minutes locks it for everyone) and returns a session via a one-time magic link; the app calls `auth.setSession`. Signed in, `unlock_admin` checks the PIN (5 per account and the same shared 10).
- Ordering for someone else goes through the `kitchen-order` Edge Function: it checks `is_admin()`, finds the member by email or WhatsApp number (`07…` = `+44 7…`) or creates one, and inserts with the service key. `price_order` keeps `user_id` and `placed_by` only for the service role. The browser never gets a grant on those columns.
- Edge Function sources live in `supabase/functions/<name>/index.ts`; deploy them with the Supabase tools and keep the file in step with what is live.
- The kitchen opens only via the hidden shortcuts (hold the logo or the Order button, tap the logo 5 times, or type "open sesame"), then the PIN.
- The kitchen locks after 30 minutes without a tap (`KITCHEN_IDLE`). The unlock is tied to the account that entered the PIN (`suj.kuntil` + `suj.kuid` in localStorage). Locking signs the account out and clears it.
- **Never** write a real PIN or password anywhere in the repo: not in code, tests, commits or the README. The README tells owners how to change the PIN with SQL using `<PIN>` placeholders. Tests use `135790`.

## Reading and writing from the app

- Writes go through `run(async () => { must(await ...) }, 'toast')`: it sets `S.busy` (buttons disable), shows errors through `explain()`, and redraws.
- Expect RLS refusals (`42501`) and show "You don't have permission to do that." Don't hide a button as the only protection.
- Order totals shown to the customer come back from the database row, not from the browser's own sum.
