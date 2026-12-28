-- Email appointment reminders.
--
-- Every 15 minutes the database pings SideKick, and SideKick emails the clients whose reminder
-- is due. The timer lives here (Supabase Cron) so it needs no paid hosting plan and no new keys:
-- this file makes a private key for the ping and SideKick checks it.
--
-- appointments.reminded_for: the start time this booking was last reminded about. If the booking
-- moves, it no longer matches starts_at, so a new reminder goes out for the new time.
--
-- To stop reminders:  select cron.unschedule('sidekick-email-reminders');
-- To turn them back on, run this file again.

alter table public.appointments add column if not exists reminded_for timestamptz;

create table if not exists public.reminder_settings (
  id boolean primary key default true check (id),
  site_url text not null default 'https://sidekickbooking.com',
  cron_key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.reminder_settings (id) values (true) on conflict (id) do nothing;
-- Nobody reads this through the API. Only the functions below use it.
alter table public.reminder_settings enable row level security;
revoke all on table public.reminder_settings from public, anon, authenticated, service_role;

-- Is this ping really from our own timer?
create or replace function public.check_reminder_key(k text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.reminder_settings where cron_key = k);
$$;

-- Bookings starting in the next 60 hours whose client has an email and hasn't been reminded.
-- SideKick decides which of these are due now (it knows each shop's time zone and cancel window).
create or replace function public.reminder_candidates()
returns table (id uuid, starts_at timestamptz, timezone text, cancel_window_hours int, handle text, subscription_status text)
language sql stable security definer set search_path = ''
as $$
  select a.id, a.starts_at, b.timezone, b.cancel_window_hours, b.handle, b.subscription_status
    from public.appointments a
    join public.businesses b on b.id = a.business_id
    join public.clients c on c.id = a.client_id
   where a.status = 'booked'
     and a.starts_at > now()
     and a.starts_at < now() + interval '60 hours'
     and a.reminded_for is distinct from a.starts_at
     and c.email <> ''
   order by a.starts_at, a.id;
$$;

-- Marks a booking as reminded for this start time. True for only one caller, and only if it's
-- still booked at that time, so nobody gets two and a cancelled or moved booking gets none.
create or replace function public.claim_reminder(aid uuid, start_time timestamptz)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.appointments
     set reminded_for = starts_at
   where id = aid and status = 'booked' and starts_at = start_time
     and reminded_for is distinct from starts_at;
  return found;
end;
$$;

revoke all on function public.check_reminder_key(text) from public, anon, authenticated;
revoke all on function public.reminder_candidates() from public, anon, authenticated;
revoke all on function public.claim_reminder(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.check_reminder_key(text) to service_role;
grant execute on function public.reminder_candidates() to service_role;
grant execute on function public.claim_reminder(uuid, timestamptz) to service_role;

notify pgrst, 'reload schema';

-- The timer. Skipped on a plain Postgres (tests), which doesn't have these extensions.
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron or pg_net is not available here, so the reminder timer was not started';
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;
  -- Same name = replaces the old timer, so running this file twice is safe.
  perform cron.schedule('sidekick-email-reminders', '*/15 * * * *', $job$
    select net.http_post(
      url := s.site_url || '/api/reminders',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.cron_key),
      timeout_milliseconds := 60000
    ) from public.reminder_settings s;
  $job$);
end $$;
