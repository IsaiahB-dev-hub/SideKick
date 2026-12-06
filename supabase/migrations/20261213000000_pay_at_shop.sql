-- Pay at the shop: each service can skip the online deposit (and saved card).
--
-- 'deposit' (the default) follows the shop's deposit and card-on-file settings, same as before.
-- 'shop' means nothing is paid online: the booking confirms right away and the client pays in person.
-- A later 'card' option (save a card, charge only on a no-show) can be added to this list.

alter table public.services
  add column if not exists pay_option text not null default 'deposit';

alter table public.services drop constraint if exists services_pay_option_check;
alter table public.services add constraint services_pay_option_check
  check (pay_option in ('deposit', 'shop'));

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select, insert, update, delete on table public.services to authenticated;
grant all on table public.services to service_role;

-- Tell the API about the new column right away.
notify pgrst, 'reload schema';
