-- Shop plan: several barbers (the "team") under one shop.
-- Each barber has their own login, calendar, services, hours, photos and booking link.
-- The shop owner is a team member too, so solo pros keep working exactly as before.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Team members
-- ---------------------------------------------------------------------------
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid unique references auth.users (id) on delete set null, -- null until they accept the invite
  role text not null default 'barber' check (role in ('owner', 'barber')),
  name text not null check (length(name) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,29}$'), -- their link: /shop-handle/slug
  email text not null default '',
  avatar_path text,
  invite_token text unique,
  joined_at timestamptz,
  active boolean not null default true,
  sort int not null default 0,
  -- Their own Stripe account, used when the shop lets each barber take their own deposits.
  stripe_account_id text unique,
  stripe_payments_status text not null default 'none' check (stripe_payments_status in ('none', 'pending', 'active', 'restricted')),
  -- What the barber owes the shop: chair rent, or a commission on services (tips are never included).
  pay_model text not null default 'none' check (pay_model in ('none', 'rent', 'commission')),
  rent_cents int not null default 0 check (rent_cents >= 0),
  rent_period text not null default 'week' check (rent_period in ('week', 'month')),
  commission_pct int not null default 0 check (commission_pct between 0 and 100),
  created_at timestamptz not null default now(),
  unique (business_id, slug),
  unique (id, business_id)
);
create unique index if not exists staff_one_owner on public.staff (business_id) where role = 'owner';
create index if not exists staff_business_idx on public.staff (business_id, sort, created_at);

-- Who collects deposits and no-show fees: each barber's own Stripe (default) or the shop's.
alter table public.businesses
  add column if not exists payments_mode text not null default 'staff' check (payments_mode in ('staff', 'shop'));

create or replace function public.slugify(t text)
returns text
language sql immutable set search_path = ''
as $$
  select coalesce(nullif(left(trim(both '-' from regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g')), 30), ''), 'me');
$$;

-- Every shop's owner is its first team member.
create or replace function public.add_owner_staff()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.staff (business_id, user_id, role, name, slug, joined_at, avatar_path)
  values (new.id, new.owner_id, 'owner', new.pro_name, public.slugify(split_part(new.pro_name, ' ', 1)), now(), new.avatar_path)
  on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists businesses_add_owner_staff on public.businesses;
create trigger businesses_add_owner_staff after insert on public.businesses
  for each row execute function public.add_owner_staff();

insert into public.staff (business_id, user_id, role, name, slug, joined_at, avatar_path)
select b.id, b.owner_id, 'owner', b.pro_name, public.slugify(split_part(b.pro_name, ' ', 1)), coalesce(b.onboarded_at, now()), b.avatar_path
from public.businesses b
where not exists (select 1 from public.staff s where s.business_id = b.id and s.role = 'owner')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Services, hours, time off, bookings and photos now belong to one barber.
-- Everything that exists today goes to the shop owner.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['services', 'working_hours', 'time_blocks', 'appointments', 'photos'] loop
    execute format('alter table public.%I add column if not exists staff_id uuid', t);
    execute format(
      'update public.%I x set staff_id = s.id from public.staff s where s.business_id = x.business_id and s.role = ''owner'' and x.staff_id is null', t);
    execute format('alter table public.%I alter column staff_id set not null', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_staff_fk');
    -- The barber must belong to the same shop as the row.
    execute format(
      'alter table public.%I add constraint %I foreign key (staff_id, business_id) references public.staff (id, business_id) on delete %s',
      t, t || '_staff_fk', case when t = 'appointments' then 'restrict' else 'cascade' end);
    execute format('create index if not exists %I on public.%I (staff_id)', t || '_staff_idx', t);
  end loop;
end $$;

-- One opening range per barber per weekday.
alter table public.working_hours drop constraint if exists working_hours_pkey;
alter table public.working_hours add constraint working_hours_pkey primary key (staff_id, weekday);

-- No double booking per barber (two barbers can of course work at the same time).
alter table public.appointments drop constraint if exists appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap exclude using gist (
  staff_id with =,
  tstzrange(starts_at, blocked_until) with &&
) where (status in ('pending', 'booked', 'done'));

-- Which Stripe account took the deposit, so refunds and no-show fees go to the same place.
alter table public.appointments add column if not exists stripe_account_id text;
update public.appointments a set stripe_account_id = b.stripe_account_id
  from public.businesses b
  where b.id = a.business_id and a.stripe_account_id is null and a.stripe_checkout_session_id is not null;

-- ---------------------------------------------------------------------------
-- Row level security: owners see the whole shop, barbers see their own work.
-- ---------------------------------------------------------------------------
create or replace function public.is_team_member(bid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.business_id = bid and s.user_id = (select auth.uid()) and s.active);
$$;

create or replace function public.is_me(sid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.id = sid and s.user_id = (select auth.uid()) and s.active);
$$;

alter table public.staff enable row level security;

drop policy if exists "owner reads business" on public.businesses;
create policy "owner reads business" on public.businesses for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_team_member(id));

-- Team members can see who's on the team. Changes to the team go through the server.
drop policy if exists "team reads staff" on public.staff;
create policy "team reads staff" on public.staff for select to authenticated
  using (public.owns_business(business_id) or public.is_team_member(business_id));

drop policy if exists "owner manages services" on public.services;
create policy "owner manages services" on public.services for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

drop policy if exists "owner manages hours" on public.working_hours;
create policy "owner manages hours" on public.working_hours for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

drop policy if exists "owner manages blocks" on public.time_blocks;
create policy "owner manages blocks" on public.time_blocks for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

drop policy if exists "owner manages appointments" on public.appointments;
create policy "owner manages appointments" on public.appointments for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

drop policy if exists "owner manages photos" on public.photos;
create policy "owner manages photos" on public.photos for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

-- The client list is shared across the shop.
drop policy if exists "owner manages clients" on public.clients;
create policy "owner manages clients" on public.clients for all to authenticated
  using (public.owns_business(business_id) or public.is_team_member(business_id))
  with check (public.owns_business(business_id) or public.is_team_member(business_id));

grant select on table public.staff to authenticated;
grant all on table public.staff to service_role;
grant execute on function public.is_team_member(uuid), public.is_me(uuid) to authenticated, service_role;
grant execute on function public.slugify(text) to authenticated, service_role;

notify pgrst, 'reload schema';
