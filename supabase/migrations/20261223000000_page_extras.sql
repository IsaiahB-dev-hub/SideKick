-- Booking page extras: service add-ons, a products shelf, and reviews from real clients.
--
-- Add-ons: small extras a client ticks while booking (beard lineup, nail art). Each adds time
-- and price. An add-on can be offered on every service (service_ids empty) or only some.
-- Products: things a pro sells in person. Clients can ask for them when they book and pay at
-- the visit. SideKick never takes payment for them; the pro is the seller.
-- Reviews: only a client whose visit was marked done can leave one, once per visit. Pros can
-- reply, and can hide a review only for a listed reason (spam, abuse, off-topic, private info),
-- never just because it's negative.
-- Website layout: see the staff columns below.

create table if not exists public.addons (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  price_cents int not null default 0 check (price_cents between 0 and 100000),
  extra_min int not null default 0 check (extra_min between 0 and 240),
  service_ids uuid[] not null default '{}',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists addons_staff_idx on public.addons (staff_id, sort);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  price_cents int not null default 0 check (price_cents between 0 and 100000),
  description text not null default '' check (length(description) <= 160),
  photo_path text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists products_staff_idx on public.products (staff_id, sort);

-- What the client picked, saved on the booking as it was at the time (names and prices can change later).
alter table public.appointments
  add column if not exists addons jsonb not null default '[]',
  add column if not exists products jsonb not null default '[]';

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (length(body) <= 1000),
  author text not null default '' check (length(author) <= 40),
  service_name text not null default '' check (length(service_name) <= 200),
  visited_at timestamptz,
  created_at timestamptz not null default now(),
  reply text not null default '' check (length(reply) <= 600),
  reply_at timestamptz,
  hidden_reason text check (hidden_reason in ('spam', 'abuse', 'off_topic', 'private_info')),
  hidden_at timestamptz
);
create index if not exists reviews_staff_idx on public.reviews (staff_id, created_at desc);

-- Website layout: a third page layout that works like a small website (full-screen home photo,
-- a menu, and About / Services / Portfolio / Shop / Reviews / Contact sections). Pros personalize
-- the name shown, the line under the Book button, the lettering, the button style and which
-- sections show. Plus a Facebook link.
alter table public.staff drop constraint if exists staff_page_layout_check;
alter table public.staff add constraint staff_page_layout_check check (page_layout in ('signature', 'lookbook', 'website'));
alter table public.staff
  add column if not exists site_name text not null default '' check (length(site_name) <= 30),
  add column if not exists site_sub text not null default '' check (length(site_sub) <= 40),
  add column if not exists site_font text not null default 'thin' check (site_font in ('thin', 'serif', 'bold')),
  add column if not exists site_button text not null default 'outline' check (site_button in ('outline', 'solid', 'pill')),
  add column if not exists site_hidden text[] not null default '{}',
  add column if not exists facebook text not null default '' check (length(facebook) <= 60);

-- Each pro can turn the reviews section on their page off (all or nothing: no picking and choosing).
alter table public.staff add column if not exists show_reviews boolean not null default true;

alter table public.addons enable row level security;
alter table public.products enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "pro manages addons" on public.addons;
create policy "pro manages addons" on public.addons for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

drop policy if exists "pro manages products" on public.products;
create policy "pro manages products" on public.products for all to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id))
  with check (public.owns_business(business_id) or public.is_me(staff_id));

-- Pros can read their reviews. Replies and hiding go through the server, so the rules hold.
drop policy if exists "pro reads reviews" on public.reviews;
create policy "pro reads reviews" on public.reviews for select to authenticated
  using (public.owns_business(business_id) or public.is_me(staff_id));

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select, insert, update, delete on table public.addons to authenticated;
grant all on table public.addons to service_role;
grant select, insert, update, delete on table public.products to authenticated;
grant all on table public.products to service_role;
grant select on table public.reviews to authenticated;
grant all on table public.reviews to service_role;
grant select on table public.staff to authenticated;
grant all on table public.staff to service_role;
grant select, insert, update, delete on table public.appointments to authenticated;
grant all on table public.appointments to service_role;

notify pgrst, 'reload schema';
