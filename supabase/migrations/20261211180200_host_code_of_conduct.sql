-- Hosts sign the JoeyCo Code of Conduct in the portal, alongside their Joey agreements at Contracting
-- (Host Binder Step 3). Joeys sign theirs on the application (joey_applications.conduct_*); Hosts
-- reach it from Agreements once matched, so it gets its own row per Host. Written by the server
-- (service role) only; a Host can read their own.
create table if not exists public.host_acknowledgements (
  host_id uuid primary key references public.profiles(id) on delete cascade,
  conduct_signature text not null,
  conduct_signed_at timestamptz not null default now(),
  conduct_version text not null,
  conduct_ip text,
  conduct_ua text
);

comment on column public.host_acknowledgements.conduct_version is
  'Version of the Code of Conduct text that was signed (HOST_CONDUCT in lib/host/conduct.ts)';

alter table public.host_acknowledgements enable row level security;

drop policy if exists "Hosts read their own acknowledgements" on public.host_acknowledgements;
create policy "Hosts read their own acknowledgements" on public.host_acknowledgements
  for select to authenticated using (host_id = (select auth.uid()));

revoke all on table public.host_acknowledgements from anon, authenticated;
grant select on table public.host_acknowledgements to authenticated;
grant all on table public.host_acknowledgements to service_role;
