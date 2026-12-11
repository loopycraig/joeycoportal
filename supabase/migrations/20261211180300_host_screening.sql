-- Host Screening (Host Binder Step 1, HSA Exhibit A "Host's Obligations"): the other adults who live
-- in the Host's home, the Household Health questionnaire (the Google Form before, now in the portal),
-- and the Host's references. Hosts write their own rows; the server sends them to Clarify.

create table if not exists public.host_household_members (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  relationship text not null check (length(trim(relationship)) > 0),
  email text,
  phone text,
  clarify_person_id text,
  created_at timestamptz not null default now()
);
create index if not exists host_household_members_host_idx on public.host_household_members (host_id);

-- One questionnaire per person: the Host (member_id null) and each household member.
create table if not exists public.host_health_answers (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid references public.host_household_members(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (host_id, member_id)
);

create table if not exists public.host_references (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  relationship text not null check (length(trim(relationship)) > 0),
  email text,
  phone text,
  clarify_reference_id text,
  created_at timestamptz not null default now(),
  check (coalesce(trim(email), '') <> '' or coalesce(trim(phone), '') <> '')
);
create index if not exists host_references_host_idx on public.host_references (host_id);

-- Household-wide answers at the end of the questionnaire (allergies, goals).
alter table public.host_applications add column if not exists household_notes jsonb not null default '{}'::jsonb;

do $$
declare t text;
begin
  foreach t in array array['host_household_members', 'host_health_answers', 'host_references'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Hosts manage their own rows" on public.%I', t);
    execute format($p$create policy "Hosts manage their own rows" on public.%I for all to authenticated
                     using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()))$p$, t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- A Host's own health answers can only point at their own household members.
create or replace function public.host_health_member_is_mine() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.member_id is not null and not exists (
    select 1 from public.host_household_members m where m.id = new.member_id and m.host_id = new.host_id
  ) then
    raise exception 'Household member not found';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.host_health_member_is_mine() from public, anon, authenticated;
drop trigger if exists host_health_member_is_mine on public.host_health_answers;
create trigger host_health_member_is_mine before insert or update on public.host_health_answers
  for each row execute function public.host_health_member_is_mine();
