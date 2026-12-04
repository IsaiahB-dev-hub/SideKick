-- Adds the yearly-only SideKick Elite plan, plus the chair count and billing period used by billing.
alter table public.businesses drop constraint if exists businesses_plan_check;
alter table public.businesses add constraint businesses_plan_check check (plan in ('solo', 'pro', 'shop', 'elite'));
alter table public.businesses add column if not exists chairs int not null default 1 check (chairs between 1 and 50);
alter table public.businesses add column if not exists billing_period text not null default 'monthly' check (billing_period in ('monthly', 'yearly'));
