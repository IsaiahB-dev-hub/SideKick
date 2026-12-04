-- Photos: a profile photo and a gallery of work on each pro's booking page.
-- Files live in a public Supabase Storage bucket; the server uploads them.

alter table public.businesses add column if not exists avatar_path text;

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  path text not null unique,
  caption text not null default '' check (length(caption) <= 140),
  service_id uuid references public.services (id) on delete set null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photos_business_idx on public.photos (business_id, sort, created_at);

alter table public.photos enable row level security;
drop policy if exists "owner manages photos" on public.photos;
create policy "owner manages photos" on public.photos for all to authenticated
  using (public.owns_business(business_id)) with check (public.owns_business(business_id));

grant select, insert, update, delete on table public.photos to authenticated;
grant all on table public.photos to service_role;

-- Public bucket (anyone can view the pictures), 5 MB per file, images only.
-- Only skipped where Supabase Storage isn't installed (local tests).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do update set public = true;
  end if;
end $$;
