-- Checks the schema's rules: owners only see their own data, overlaps are refused, plans are guarded.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com');

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into businesses (owner_id, pro_name, business_name, handle, plan)
  values ('11111111-1111-1111-1111-111111111111', 'Ann', 'Ann Cuts', 'anncuts', 'shop');
select plan = 'solo' as plan_forced_to_solo from businesses;
insert into services (business_id, name, price_cents, duration_min) select id, 'Cut', 4000, 45 from businesses;
insert into clients (business_id, name, phone_digits) select id, 'Joe', '5105550100' from businesses;
insert into appointments (business_id, client_id, service_id, service_name, starts_at, ends_at, blocked_until)
  select b.id, c.id, s.id, 'Cut', '2026-12-10 17:00Z', '2026-12-10 17:45Z', '2026-12-10 17:55Z'
  from businesses b, clients c, services s;

do $$ begin
  begin
    insert into appointments (business_id, client_id, service_name, starts_at, ends_at, blocked_until)
      select b.id, c.id, 'Cut', '2026-12-10 17:50Z', '2026-12-10 18:20Z', '2026-12-10 18:30Z' from businesses b, clients c;
    raise exception 'overlap was allowed';
  exception when exclusion_violation then raise notice 'ok: overlap refused';
  end;
  begin
    update businesses set plan = 'pro';
    raise exception 'plan change was allowed';
  exception when raise_exception then
    if sqlerrm like 'plan can only%' then raise notice 'ok: plan guarded'; else raise; end if;
  end;
end $$;

-- A cancelled booking frees the time.
update appointments set status = 'cancelled';
insert into appointments (business_id, client_id, service_name, starts_at, ends_at, blocked_until)
  select b.id, c.id, 'Cut', '2026-12-10 17:50Z', '2026-12-10 18:20Z', '2026-12-10 18:30Z' from businesses b, clients c;

-- Another pro sees nothing.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from businesses) + (select count(*) from clients) + (select count(*) from appointments) <> 0 then
    raise exception 'RLS leak';
  end if;
  raise notice 'ok: other pro sees nothing';
end $$;
reset role;

-- Billing (service role) can change the plan.
set role service_role;
update businesses set plan = 'pro';
reset role;
select 'all checks passed' as result;
