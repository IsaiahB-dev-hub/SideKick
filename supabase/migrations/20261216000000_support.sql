-- Support messages: what pros send from Settings > Help & support in the app.
-- The owner reads them in the owner dashboard (/admin) and marks each one done.
-- The app talks to this table only from the server (service role).

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  -- Copied at the time of sending, so the message still makes sense if the shop changes or is deleted.
  email text not null default '',
  name text not null default '',
  business_name text not null default '',
  handle text not null default '',
  topic text not null default 'other' check (topic in ('question', 'problem', 'billing', 'idea', 'other')),
  message text not null check (char_length(message) between 1 and 4000),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists support_messages_status_idx on public.support_messages (status, created_at desc);
create index if not exists support_messages_user_idx on public.support_messages (user_id, created_at desc);

alter table public.support_messages enable row level security;

-- This Supabase project doesn't grant access to the API roles automatically.
-- Only the server (service role) reads or writes support messages.
revoke all on table public.support_messages from anon, authenticated;
grant all on table public.support_messages to service_role;

-- Tell the API about the new table right away.
notify pgrst, 'reload schema';
