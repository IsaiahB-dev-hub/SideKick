-- Payments: Stripe Connect for deposits and no-show fees, Stripe Billing for SideKick plans.

-- Businesses: their Stripe account (used both to get paid and to pay for SideKick) and plan status.
alter table public.businesses
  add column if not exists stripe_account_id text unique,
  add column if not exists stripe_payments_status text not null default 'none'
    check (stripe_payments_status in ('none', 'pending', 'active', 'restricted')),
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_status text not null default 'none';

-- Appointments: a booking waiting on payment holds its time for a short while.
alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('pending', 'booked', 'done', 'no_show', 'cancelled'));

alter table public.appointments
  add column if not exists hold_expires_at timestamptz,
  add column if not exists deposit_status text not null default 'none'
    check (deposit_status in ('none', 'pending', 'paid', 'refunded', 'kept')),
  add column if not exists card_saved boolean not null default false,
  add column if not exists no_show_charge_status text not null default 'none'
    check (no_show_charge_status in ('none', 'charged', 'failed', 'not_needed')),
  add column if not exists stripe_checkout_session_id text unique,
  add column if not exists stripe_payment_intent_id text,
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_payment_method_id text;

-- Pending (paying) bookings hold their time too, so nobody grabs it mid-checkout.
alter table public.appointments drop constraint if exists appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap exclude using gist (
  business_id with =,
  tstzrange(starts_at, blocked_until) with &&
) where (status in ('pending', 'booked', 'done'));

-- Frees the time of checkouts that were never finished.
create or replace function public.release_expired_holds(bid uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.appointments
     set status = 'cancelled', deposit_status = 'none'
   where business_id = bid and status = 'pending' and hold_expires_at < now();
$$;
revoke all on function public.release_expired_holds(uuid) from public, anon, authenticated;
grant execute on function public.release_expired_holds(uuid) to service_role;

-- Billing and Stripe columns can only be changed by the server (Stripe), never from the browser.
create or replace function public.guard_business_plan()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.plan := 'solo';
      new.chairs := 1;
      new.billing_period := 'monthly';
      new.stripe_account_id := null;
      new.stripe_payments_status := 'none';
      new.stripe_subscription_id := null;
      new.subscription_status := 'none';
    elsif new.plan is distinct from old.plan
       or new.chairs is distinct from old.chairs
       or new.billing_period is distinct from old.billing_period
       or new.stripe_account_id is distinct from old.stripe_account_id
       or new.stripe_payments_status is distinct from old.stripe_payments_status
       or new.stripe_subscription_id is distinct from old.stripe_subscription_id
       or new.subscription_status is distinct from old.subscription_status then
      raise exception 'plan can only be changed by billing';
    end if;
  end if;
  return new;
end;
$$;
