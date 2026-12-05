-- DM booking through the pro's own ManyChat account (Pro, Shop and Elite plans).
--
-- Each person (shop owner or team member) can connect one ManyChat account. ManyChat calls
-- /api/manychat with the connection key; SideKick answers with their services, prices,
-- hours and open times. Only the server (service role) touches this table: the key and the
-- optional ManyChat API key are never sent to the browser except to their owner, on the Grow page.

create table if not exists public.manychat_connections (
  staff_id uuid primary key references public.staff(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  api_key text not null unique,
  -- Optional: the pro's ManyChat API key, so SideKick can tag clients who book from a DM.
  mc_token text not null default '',
  mc_page_name text not null default '',
  booked_tag text not null default 'SideKick booked',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists manychat_connections_business_idx on public.manychat_connections (business_id);

-- Row level security on, with no policies: signed-in users can't read it directly.
alter table public.manychat_connections enable row level security;

-- This Supabase project doesn't grant new tables to the API roles automatically.
grant all on table public.manychat_connections to service_role;

-- Which ManyChat contact a DM booking came from (for the "booked" tag).
alter table public.appointments add column if not exists manychat_subscriber_id text;
