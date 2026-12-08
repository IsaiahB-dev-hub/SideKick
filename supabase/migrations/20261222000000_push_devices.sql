-- iPhone app push alerts: one row per phone that a signed-in pro allowed notifications on.
-- Written and read only from the server (service role). Deleting a login deletes its phones.
-- Safe to run more than once.

create table if not exists public.push_devices (
  token text primary key,                       -- Apple's device token (hex)
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null default 'ios' check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists push_devices_user_idx on public.push_devices (user_id);

alter table public.push_devices enable row level security;

-- This Supabase project doesn't grant access to the API roles automatically.
revoke all on table public.push_devices from anon, authenticated;
grant all on table public.push_devices to service_role;

notify pgrst, 'reload schema';
