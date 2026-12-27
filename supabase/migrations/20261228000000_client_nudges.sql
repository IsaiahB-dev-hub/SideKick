-- Rebooking nudges and the gap filler.
--
-- client_nudges remembers when a pro opened a "time to come back" or "I have an opening" text
-- for a client, so nobody is messaged twice in a row. The pro sends the text from their own
-- phone; SideKick doesn't send it.
-- clients.no_nudges_at: the client asked not to get these. They stop showing in both lists.

create table if not exists public.client_nudges (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('rebook', 'gap')),
  sent_at timestamptz not null default now()
);
create index if not exists client_nudges_staff_idx on public.client_nudges (staff_id, sent_at desc);
create index if not exists client_nudges_business_idx on public.client_nudges (business_id, sent_at desc);
create index if not exists client_nudges_client_idx on public.client_nudges (client_id);

alter table public.clients add column if not exists no_nudges_at timestamptz;

alter table public.client_nudges enable row level security;

drop policy if exists "pro manages nudges" on public.client_nudges;
create policy "pro manages nudges" on public.client_nudges for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select, insert, delete on table public.client_nudges to authenticated;
grant all on table public.client_nudges to service_role;
grant select, insert, update, delete on table public.clients to authenticated;
grant all on table public.clients to service_role;

notify pgrst, 'reload schema';
