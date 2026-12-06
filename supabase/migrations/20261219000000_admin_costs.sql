-- Monthly costs for the owner's command center (/admin): what running SideKick costs each month
-- (Vercel, Supabase, domain, ManyChat, Resend...). The owner edits the list on /admin.
-- Profit on the command center = revenue from Stripe minus these costs.
-- Only the server (service role) reads or writes this table.

create table if not exists public.admin_costs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  monthly_cents integer not null default 0 check (monthly_cents between 0 and 100000000),
  note text not null default '' check (char_length(note) <= 120),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.admin_costs enable row level security;

-- This Supabase project doesn't grant access to the API roles automatically.
revoke all on table public.admin_costs from anon, authenticated;
grant all on table public.admin_costs to service_role;

-- A starting list at $0. Type in what each one really costs you on /admin.
insert into public.admin_costs (name, note, sort)
select v.name, v.note, v.sort
from (values
  ('Vercel', 'Hosting the app', 1),
  ('Supabase', 'Database and sign-in', 2),
  ('Domain', 'sidekickbooking.com (yearly cost / 12)', 3),
  ('ManyChat', 'Instagram DM automation', 4),
  ('Resend', 'Emails', 5),
  ('Twilio', 'Text reminders (later)', 6)
) as v(name, note, sort)
where not exists (select 1 from public.admin_costs);

-- Tell the API about the new table right away.
notify pgrst, 'reload schema';
