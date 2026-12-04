-- SideKick: first database schema.
-- Run this once in Supabase (SQL Editor > New query > paste > Run).
-- Money is stored in cents. Times are stored in UTC; each business has its own time zone.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Businesses: one per pro for now. Later, the Shop plan adds staff under one business.
-- ---------------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  pro_name text not null,
  business_name text not null,
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  city text not null default '',
  phone text not null default '',
  timezone text not null default 'America/Los_Angeles',
  buffer_minutes int not null default 10 check (buffer_minutes between 0 and 120),
  deposit_type text not null default 'pct' check (deposit_type in ('pct', 'flat')),
  deposit_value int not null default 25 check (deposit_value >= 0), -- percent, or cents when flat
  cancel_window_hours int not null default 24 check (cancel_window_hours between 0 and 168),
  card_on_file boolean not null default true,
  no_show_pct int not null default 50 check (no_show_pct between 0 and 100),
  auto_charge_no_show boolean not null default true,
  plan text not null default 'solo' check (plan in ('solo', 'pro', 'shop')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  price_cents int not null check (price_cents >= 0),
  duration_min int not null check (duration_min between 5 and 600),
  rebook_weeks int not null default 3 check (rebook_weeks between 1 and 52),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index services_business_idx on public.services (business_id, sort);

-- One open range per weekday (0 = Sunday). A missing row means closed that day.
create table public.working_hours (
  business_id uuid not null references public.businesses (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  open_min int not null check (open_min between 0 and 1440),
  close_min int not null check (close_min between 0 and 1440),
  primary key (business_id, weekday),
  check (close_min > open_min)
);

-- Time the pro blocks off: lunch, errands, a day off.
create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  label text not null default 'Blocked',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index time_blocks_business_idx on public.time_blocks (business_id, starts_at);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  phone text not null default '',
  phone_digits text not null default '',
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index clients_business_idx on public.clients (business_id, name);
create unique index clients_business_phone_uq on public.clients (business_id, phone_digits) where phone_digits <> '';

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  service_name text not null, -- kept so history survives a renamed or deleted service
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  blocked_until timestamptz not null, -- ends_at plus the cleanup buffer
  price_cents int not null default 0,
  deposit_cents int not null default 0,
  tip_cents int not null default 0,
  fee_cents int not null default 0, -- no-show or late-cancel fee kept
  status text not null default 'booked' check (status in ('booked', 'done', 'no_show', 'cancelled')),
  source text not null default 'online' check (source in ('online', 'pro', 'instagram', 'facebook')),
  client_note text not null default '',
  manage_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and blocked_until >= ends_at),
  -- The database itself refuses two live bookings that overlap (including buffer).
  constraint appointments_no_overlap exclude using gist (
    business_id with =,
    tstzrange(starts_at, blocked_until) with &&
  ) where (status in ('booked', 'done'))
);
create index appointments_business_time_idx on public.appointments (business_id, starts_at);
create index appointments_client_idx on public.appointments (client_id, starts_at desc);

-- ---------------------------------------------------------------------------
-- Row level security: a signed-in pro can only see and change their own business.
-- Public booking pages never read tables directly; the server does it for them
-- and only returns open times, never other clients' details.
-- ---------------------------------------------------------------------------
alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_blocks enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;

create or replace function public.owns_business(bid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.businesses b where b.id = bid and b.owner_id = (select auth.uid()));
$$;

create policy "owner reads business" on public.businesses for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner creates business" on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner updates business" on public.businesses for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "owner manages services" on public.services for all to authenticated using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner manages hours" on public.working_hours for all to authenticated using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner manages blocks" on public.time_blocks for all to authenticated using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner manages clients" on public.clients for all to authenticated using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner manages appointments" on public.appointments for all to authenticated using (public.owns_business(business_id)) with check (public.owns_business(business_id));

-- Plan changes come from Stripe (server side), never from the browser.
create or replace function public.guard_business_plan()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.plan := 'solo';
    elsif new.plan is distinct from old.plan then
      raise exception 'plan can only be changed by billing';
    end if;
  end if;
  return new;
end;
$$;
create trigger businesses_guard_plan before insert or update on public.businesses
  for each row execute function public.guard_business_plan();
