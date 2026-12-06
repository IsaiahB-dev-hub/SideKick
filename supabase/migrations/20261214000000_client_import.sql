-- Client import: remember which team member added a client by hand or from an import,
-- so a barber on a shop team sees the clients they brought over (not only the ones who booked).

alter table public.clients
  add column if not exists added_by uuid references public.staff (id) on delete set null;

create index if not exists clients_added_by_idx on public.clients (added_by) where added_by is not null;

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select, insert, update, delete on table public.clients to authenticated;
grant all on table public.clients to service_role;

-- Tell the API about the new column right away.
notify pgrst, 'reload schema';
