-- Founding members: pros who claimed one of the limited founding spots in the app,
-- plus anyone who joined the early list after the spots filled up.
-- One row per shop. The app talks to this table only from the server (service role).

create table if not exists public.founders (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  kind text not null default 'founder' check (kind in ('founder', 'waitlist')),
  claimed_at timestamptz not null default now()
);

create index if not exists founders_kind_idx on public.founders (kind, claimed_at);

alter table public.founders enable row level security;

-- Claims a spot in one step, so two pros tapping at the same moment can't both take the last one.
-- Returns 'founder', 'waitlist', or 'full' (spots are gone and they didn't ask to join the early list).
-- The cap comes from the app (FOUNDING_SPOTS in src/lib/founders.ts).
create or replace function public.claim_founding_spot(p_business uuid, p_cap int, p_waitlist boolean default false)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  existing text;
  taken int;
begin
  perform pg_advisory_xact_lock(hashtext('sidekick_founding_spots'));
  select kind into existing from public.founders where business_id = p_business;
  if existing is not null then
    -- Someone on the early list gets a spot if one opened up.
    if existing = 'waitlist' then
      select count(*) into taken from public.founders where kind = 'founder';
      if taken < p_cap then
        update public.founders set kind = 'founder', claimed_at = now() where business_id = p_business;
        return 'founder';
      end if;
    end if;
    return existing;
  end if;
  select count(*) into taken from public.founders where kind = 'founder';
  if taken < p_cap then
    insert into public.founders (business_id, kind) values (p_business, 'founder');
    return 'founder';
  end if;
  if p_waitlist then
    insert into public.founders (business_id, kind) values (p_business, 'waitlist');
    return 'waitlist';
  end if;
  return 'full';
end;
$$;

-- This Supabase project doesn't grant access to the API roles automatically.
-- Only the server (service role) reads or writes founders.
revoke all on table public.founders from anon, authenticated;
grant all on table public.founders to service_role;
revoke all on function public.claim_founding_spot(uuid, int, boolean) from public, anon, authenticated;
grant execute on function public.claim_founding_spot(uuid, int, boolean) to service_role;

-- Tell the API about the new table right away.
notify pgrst, 'reload schema';
