-- Founder status: track who got their founding code, and let the owner release unpaid spots
-- to the next pro on the early list. Safe to run more than once.

alter table public.founders add column if not exists code_sent_at timestamptz;
alter table public.founders add column if not exists released_at timestamptz;
alter table public.founders add column if not exists promoted_at timestamptz;

-- A released spot stays in the list (so the pro can't just claim it again), marked 'released'.
alter table public.founders drop constraint if exists founders_kind_check;
alter table public.founders add constraint founders_kind_check check (kind in ('founder', 'waitlist', 'released'));

-- Releases one founder's spot and moves the first pro on the early list up into it.
-- Returns the business id that moved up, or null if nobody was waiting (or the spot wasn't a founder spot).
create or replace function public.release_founding_spot(p_business uuid, p_cap int)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  taken int;
  nxt uuid;
begin
  perform pg_advisory_xact_lock(hashtext('sidekick_founding_spots'));
  update public.founders set kind = 'released', released_at = now()
    where business_id = p_business and kind = 'founder';
  if not found then
    return null;
  end if;
  select count(*) into taken from public.founders where kind = 'founder';
  if taken >= p_cap then
    return null;
  end if;
  select business_id into nxt from public.founders where kind = 'waitlist' order by claimed_at limit 1;
  if nxt is null then
    return null;
  end if;
  update public.founders set kind = 'founder', claimed_at = now(), promoted_at = now(), code_sent_at = null
    where business_id = nxt;
  return nxt;
end;
$$;

-- This Supabase project doesn't grant access to the API roles automatically.
-- Only the server (service role) reads or writes founders.
revoke all on table public.founders from anon, authenticated;
grant all on table public.founders to service_role;
revoke all on function public.release_founding_spot(uuid, int) from public, anon, authenticated;
grant execute on function public.release_founding_spot(uuid, int) to service_role;

notify pgrst, 'reload schema';
