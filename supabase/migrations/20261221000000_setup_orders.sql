-- Done-for-you setup orders: one row each time a pro pays for the one-time setup service.
-- Written by the Stripe webhook (and the Settings page when the pro comes back from checkout).
-- The pro fills in the intake answers in Settings; the owner works through orders in /admin.
-- The app talks to this table only from the server (service role).

create table if not exists public.setup_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  -- Copied at the time of buying, so the order still makes sense if the shop changes or is deleted.
  email text not null default '',
  business_name text not null default '',
  handle text not null default '',
  plan text not null default '',
  amount_cents integer not null default 0,
  stripe_session_id text not null unique,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'refunded')),
  intake jsonb not null default '{}'::jsonb,
  intake_at timestamptz,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists setup_orders_business_idx on public.setup_orders (business_id, created_at desc);
create index if not exists setup_orders_status_idx on public.setup_orders (status, created_at desc);

alter table public.setup_orders enable row level security;

-- This Supabase project doesn't grant access to the API roles automatically.
revoke all on table public.setup_orders from anon, authenticated;
grant all on table public.setup_orders to service_role;

notify pgrst, 'reload schema';
