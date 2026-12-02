-- Hosts can change their answers after submitting (from Getting Started in the journey bar).
-- All the answers are saved at once, they must still be complete (host_application_missing), and
-- the change is queued for Clarify like a submit. The stage is left alone: it's Clarify's.
-- If anything required is left blank, nothing is saved and the error reads "missing:key1,key2".

create or replace function public.update_my_submitted_host_application(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_missing text[];
  v_help text[];
  v_amenities text[];
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  perform 1 from public.host_applications where host_id = v_uid and status = 'submitted' for update;
  if not found then raise exception 'No submitted application to change'; end if;

  select coalesce(array_agg(x), '{}') into v_help from jsonb_array_elements_text(coalesce(p->'help_types', '[]')) x;
  select coalesce(array_agg(x), '{}') into v_amenities from jsonb_array_elements_text(coalesce(p->'amenities', '[]')) x;

  update public.host_applications set
    full_name = nullif(trim(p->>'full_name'), ''),
    zip_code = nullif(trim(p->>'zip_code'), ''),
    phone = nullif(trim(p->>'phone'), ''),
    help_types = v_help,
    childcare_need = case when 'Childcare' = any (v_help) then nullif(trim(p->>'childcare_need'), '') end,
    medical_needs = case when 'Medical care/assistance' = any (v_help) then nullif(trim(p->>'medical_needs'), '') end,
    help_details = case when 'Other' = any (v_help) then nullif(trim(p->>'help_details'), '') end,
    weekly_hours = nullif(trim(p->>'weekly_hours'), ''),
    amenities = v_amenities,
    clarify_sync_requested_at = now()
  where host_id = v_uid;

  v_missing := public.host_application_missing(v_uid);
  if cardinality(v_missing) > 0 then
    -- Raising undoes the update; the caller shows what's missing.
    raise exception using message = 'missing:' || array_to_string(v_missing, ',');
  end if;
end $$;

revoke all on function public.update_my_submitted_host_application(jsonb) from public, anon;
grant execute on function public.update_my_submitted_host_application(jsonb) to authenticated;
