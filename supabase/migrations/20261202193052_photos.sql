-- Photos: an optional headshot on the Joey application (shown to Hosts with the Joey's bio), and
-- photos of a Host's home (the Joey's room, bathrooms, common spaces). Both live in private Storage
-- buckets under the owner's user id ({uid}/...), and neither goes to Clarify.
-- The browser shrinks photos before upload (lib/images.ts), which also drops their location data.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('joey-headshots', 'joey-headshots', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('host-home-photos', 'host-home-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Each person reads and writes only their own folder. Hosts see a Joey's headshot through signed
-- URLs made on the server (lib/joey/headshots.ts), only for Joeys proposed on their own Match.
create policy "own photos: read" on storage.objects for select to authenticated
  using (bucket_id in ('joey-headshots', 'host-home-photos') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('joey-headshots', 'host-home-photos') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: delete" on storage.objects for delete to authenticated
  using (bucket_id in ('joey-headshots', 'host-home-photos') and (storage.foldername(name))[1] = auth.uid()::text);

-- ─────────────────────────────────────────────
-- Joey headshot
-- ─────────────────────────────────────────────

alter table public.joey_applications add column if not exists headshot_path text;

-- Optional, so it isn't part of application_missing(), and it can change after submitting
-- (the "joey edits own draft" policy only covers drafts).
create or replace function public.set_my_headshot(p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_path is not null and split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'That photo isn''t yours';
  end if;
  update public.joey_applications set headshot_path = p_path where joey_id = auth.uid();
  if not found then raise exception 'No application found'; end if;
end $$;

revoke all on function public.set_my_headshot(text) from public, anon;
grant execute on function public.set_my_headshot(text) to authenticated;

-- ─────────────────────────────────────────────
-- Host home photos
-- ─────────────────────────────────────────────

create table if not exists public.host_home_photos (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  -- bedroom: the room the Joey would have; bathroom; common: kitchen, living room, and so on.
  area text not null check (area in ('bedroom', 'bathroom', 'common')),
  path text not null unique,
  created_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = host_id::text)
);

create index if not exists host_home_photos_host_idx on public.host_home_photos (host_id, area, created_at);

alter table public.host_home_photos enable row level security;

create policy "host reads own home photos" on public.host_home_photos
  for select using (host_id = auth.uid());
create policy "host adds own home photos" on public.host_home_photos
  for insert with check (host_id = auth.uid());
create policy "host removes own home photos" on public.host_home_photos
  for delete using (host_id = auth.uid());

grant select, insert, delete on table public.host_home_photos to authenticated;
grant all on table public.host_home_photos to service_role;
