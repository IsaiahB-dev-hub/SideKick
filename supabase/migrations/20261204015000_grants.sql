-- Newer Supabase projects no longer give the API roles access to new tables
-- automatically, so grant it explicitly. Row level security still decides
-- which rows a signed-in pro can see or change. anon gets nothing: public
-- booking pages go through the server with the secret key.
grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on table
  public.businesses, public.services, public.working_hours,
  public.time_blocks, public.clients, public.appointments
to authenticated;

grant all on table
  public.businesses, public.services, public.working_hours,
  public.time_blocks, public.clients, public.appointments
to service_role;

grant execute on function public.owns_business(uuid) to authenticated, service_role;
