-- Booking page look: each pro picks a layout, light/dark, an accent color, a cover photo,
-- a short bio, social links and their own "good to know" notes. Services get an optional
-- short description and a category heading. Everything is optional and has a safe default.

alter table public.staff
  add column if not exists page_layout text not null default 'signature' check (page_layout in ('signature', 'lookbook')),
  add column if not exists page_theme text not null default 'auto' check (page_theme in ('auto', 'light', 'dark')),
  add column if not exists page_accent text not null default 'brand' check (page_accent ~ '^[a-z]{2,12}$'),
  add column if not exists cover_path text,
  add column if not exists tagline text not null default '' check (length(tagline) <= 80),
  add column if not exists bio text not null default '' check (length(bio) <= 600),
  add column if not exists location_note text not null default '' check (length(location_note) <= 80),
  add column if not exists instagram text not null default '' check (length(instagram) <= 30),
  add column if not exists tiktok text not null default '' check (length(tiktok) <= 30),
  add column if not exists website text not null default '' check (length(website) <= 200),
  add column if not exists good_to_know text not null default '' check (length(good_to_know) <= 800);

alter table public.services
  add column if not exists description text not null default '' check (length(description) <= 160),
  add column if not exists category text not null default '' check (length(category) <= 40);

-- This Supabase project doesn't grant table access to the API roles automatically.
grant select on table public.staff to authenticated;
grant all on table public.staff to service_role;
grant select, insert, update, delete on table public.services to authenticated;
grant all on table public.services to service_role;

notify pgrst, 'reload schema';
