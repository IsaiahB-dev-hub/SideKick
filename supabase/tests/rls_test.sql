-- Checks the schema's rules: owners only see their own data, overlaps are refused, plans are guarded,
-- and on a team each barber only sees and changes their own work.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'barber@example.com');

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into businesses (owner_id, pro_name, business_name, handle, plan)
  values ('11111111-1111-1111-1111-111111111111', 'Ann', 'Ann Cuts', 'anncuts', 'shop');
select plan = 'solo' as plan_forced_to_solo from businesses;
do $$ begin
  if (select count(*) from staff where role = 'owner') <> 1 then raise exception 'owner team row missing'; end if;
  raise notice 'ok: owner is on the team';
end $$;
insert into services (business_id, staff_id, name, price_cents, duration_min) select b.id, s.id, 'Cut', 4000, 45 from businesses b join staff s on s.business_id = b.id;
insert into clients (business_id, name, phone_digits) select id, 'Joe', '5105550100' from businesses;
insert into appointments (business_id, staff_id, client_id, service_id, service_name, starts_at, ends_at, blocked_until)
  select b.id, s.staff_id, c.id, s.id, 'Cut', '2026-12-10 17:00Z', '2026-12-10 17:45Z', '2026-12-10 17:55Z'
  from businesses b, clients c, services s;

do $$ begin
  begin
    insert into appointments (business_id, staff_id, client_id, service_name, starts_at, ends_at, blocked_until)
      select b.id, s.id, c.id, 'Cut', '2026-12-10 17:50Z', '2026-12-10 18:20Z', '2026-12-10 18:30Z' from businesses b, clients c, staff s;
    raise exception 'overlap was allowed';
  exception when exclusion_violation then raise notice 'ok: overlap refused';
  end;
  begin
    update businesses set plan = 'pro';
    raise exception 'plan change was allowed';
  exception when raise_exception then
    if sqlerrm like 'plan can only%' then raise notice 'ok: plan guarded'; else raise; end if;
  end;
  begin
    insert into staff (business_id, name, slug) select id, 'Sneaky', 'sneaky' from businesses;
    raise exception 'browser was allowed to change the team';
  exception when insufficient_privilege then raise notice 'ok: team changes go through the server';
  end;
end $$;

-- A cancelled booking frees the time.
update appointments set status = 'cancelled';
insert into appointments (business_id, staff_id, client_id, service_name, starts_at, ends_at, blocked_until)
  select b.id, s.id, c.id, 'Cut', '2026-12-10 17:50Z', '2026-12-10 18:20Z', '2026-12-10 18:30Z' from businesses b, clients c, staff s;

-- Another pro sees nothing.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from businesses) + (select count(*) from clients) + (select count(*) from appointments) + (select count(*) from staff) <> 0 then
    raise exception 'RLS leak';
  end if;
  raise notice 'ok: other pro sees nothing';
end $$;
reset role;

-- The server adds a barber who has joined the team.
set role service_role;
insert into staff (business_id, user_id, role, name, slug, joined_at)
  select id, '33333333-3333-3333-3333-333333333333', 'barber', 'Ben', 'ben', now() from businesses;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
-- The barber can book at the same time as the owner: double booking is per barber.
insert into services (business_id, staff_id, name, price_cents, duration_min)
  select business_id, id, 'Fade', 3500, 30 from staff where slug = 'ben';
insert into appointments (business_id, staff_id, client_id, service_name, starts_at, ends_at, blocked_until)
  select s.business_id, s.id, c.id, 'Fade', '2026-12-10 17:50Z', '2026-12-10 18:20Z', '2026-12-10 18:30Z'
  from staff s, clients c where s.slug = 'ben';
do $$ begin
  if (select count(*) from appointments) <> 1 then raise exception 'barber sees other barbers'' bookings'; end if;
  if (select count(*) from staff) <> 2 then raise exception 'barber should see the team list'; end if;
  if (select count(*) from clients) <> 1 then raise exception 'barber should see the shop''s clients'; end if;
  begin
    insert into services (business_id, staff_id, name, price_cents, duration_min)
      select business_id, id, 'Hack', 1, 10 from staff where role = 'owner';
    raise exception 'barber added a service for someone else';
  exception when insufficient_privilege then raise notice 'ok: barbers only change their own work';
  end;
  begin
    update businesses set business_name = 'Mine now';
    if found then raise exception 'barber changed the shop'; end if;
  end;
  raise notice 'ok: barber sees only their own bookings';
end $$;
reset role;

-- Page extras: a barber manages only their own add-ons and products, and can read but never
-- write reviews (replies and hiding go through the server).
set role service_role;
insert into reviews (business_id, staff_id, appointment_id, rating, body, author)
  select a.business_id, a.staff_id, a.id, 2, 'Late start', 'Joe' from appointments a join staff s on s.id = a.staff_id where s.slug = 'ben' limit 1;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
insert into addons (business_id, staff_id, name, price_cents, extra_min) select business_id, id, 'Beard lineup', 1000, 10 from staff where slug = 'ben';
insert into products (business_id, staff_id, name, price_cents) select business_id, id, 'Pomade', 2200 from staff where slug = 'ben';
do $$ begin
  if (select count(*) from reviews) <> 1 then raise exception 'barber should read their reviews'; end if;
  begin
    insert into addons (business_id, staff_id, name) select business_id, id, 'Hack' from staff where role = 'owner';
    raise exception 'barber added an add-on for someone else';
  exception when insufficient_privilege then null;
  end;
  begin
    update reviews set rating = 5;
    raise exception 'browser was allowed to change a review';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from reviews;
    raise exception 'browser was allowed to delete a review';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into reviews (business_id, staff_id, appointment_id, rating) select business_id, staff_id, id, 5 from appointments limit 1;
    raise exception 'browser was allowed to write a review';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: add-ons, products and reviews are guarded';
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from reviews) + (select count(*) from addons) + (select count(*) from products) <> 0 then raise exception 'page extras leak'; end if;
end $$;
reset role;

-- Nudges: a barber logs their own, can't log someone else's, and other shops see nothing.
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
insert into client_nudges (business_id, staff_id, client_id, kind)
  select s.business_id, s.id, c.id, 'rebook' from staff s join clients c on c.business_id = s.business_id where s.slug = 'ben' limit 1;
update clients set no_nudges_at = now();
do $$ begin
  if (select count(*) from client_nudges) <> 1 then raise exception 'barber should see their nudge'; end if;
  begin
    insert into client_nudges (business_id, staff_id, client_id, kind)
      select s.business_id, s.id, c.id, 'gap' from staff s join clients c on c.business_id = s.business_id where s.role = 'owner' limit 1;
    raise exception 'barber logged a nudge for someone else';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from client_nudges) <> 0 then raise exception 'nudges leak'; end if;
  raise notice 'ok: nudges are guarded';
end $$;
reset role;

-- Email reminders: only the server can list or claim them, each start time is claimed once, and
-- a moved or cancelled booking is handled.
update clients set email = 'client@example.com';
do $$
declare a uuid; t timestamptz := now() + interval '30 hours';
begin
  insert into appointments (business_id, staff_id, client_id, service_name, starts_at, ends_at, blocked_until)
    select s.business_id, s.id, c.id, 'Reminder test', t, t + interval '30 minutes', t + interval '30 minutes'
      from staff s join clients c on c.business_id = s.business_id where s.slug = 'ben' limit 1
    returning id into a;
  perform set_config('test.appt', a::text, false);
end $$;
set role authenticated;
do $$ begin
  begin perform * from reminder_candidates(); raise exception 'browser listed reminders'; exception when insufficient_privilege then null; end;
  begin perform claim_reminder(gen_random_uuid(), now()); raise exception 'browser claimed a reminder'; exception when insufficient_privilege then null; end;
  begin perform check_reminder_key('x'); raise exception 'browser checked the key'; exception when insufficient_privilege then null; end;
  begin perform * from reminder_settings; raise exception 'browser read the key'; exception when insufficient_privilege then null; end;
end $$;
set role service_role;
do $$
declare a uuid := current_setting('test.appt')::uuid; t timestamptz;
begin
  if check_reminder_key('wrong') or check_reminder_key(null) then raise exception 'wrong key accepted'; end if;
  select starts_at into t from appointments where id = a;
  if not exists (select 1 from reminder_candidates() c where c.id = a) then raise exception 'reminder not listed'; end if;
  if claim_reminder(a, t + interval '1 hour') then raise exception 'claimed for the wrong time'; end if;
  if not claim_reminder(a, t) then raise exception 'could not claim'; end if;
  if claim_reminder(a, t) then raise exception 'claimed twice'; end if;
  if exists (select 1 from reminder_candidates() c where c.id = a) then raise exception 'listed after it was sent'; end if;
  update appointments set starts_at = t + interval '5 minutes' where id = a;
  if not exists (select 1 from reminder_candidates() c where c.id = a) then raise exception 'moved booking not listed again'; end if;
  update appointments set status = 'cancelled' where id = a;
  if exists (select 1 from reminder_candidates() c where c.id = a) then raise exception 'cancelled booking listed'; end if;
  if claim_reminder(a, t + interval '5 minutes') then raise exception 'claimed a cancelled booking'; end if;
  raise notice 'ok: email reminders are claimed once and guarded';
end $$;
reset role;

-- Billing (service role) can change the plan.
set role service_role;
update businesses set plan = 'pro';
reset role;
select 'all checks passed' as result;
