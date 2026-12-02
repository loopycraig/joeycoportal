-- Joeys can change their answers after submitting (Getting Started in the journey bar, then Edit),
-- until they have a match. Same shape as update_my_submitted_host_application(): every answer is
-- saved at once, the answers on the form must still be complete (application_missing, less
-- references and signatures), and the change is queued for Clarify. Signatures and references
-- aren't touched here: references have their own editor and lock, and signed documents stay as
-- signed. The stage is left alone: it's Clarify's.
-- If anything required is left blank, nothing is saved and the error reads "missing:key1,key2".

create or replace function public.update_my_submitted_application(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_missing text[];
  v_cities text[];
  v_services text[];
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  perform 1 from public.joey_applications where joey_id = v_uid and status = 'submitted' for update;
  if not found then raise exception 'No submitted application to change'; end if;
  if exists (select 1 from public.matches where joey_id = v_uid) then
    raise exception 'locked: your application can''t be changed once you''re matched';
  end if;

  select coalesce(array_agg(x), '{}') into v_cities from jsonb_array_elements_text(coalesce(p->'preferred_cities', '[]')) x;
  select coalesce(array_agg(x), '{}') into v_services from jsonb_array_elements_text(coalesce(p->'services', '[]')) x;

  update public.joey_applications set
    first_name = nullif(trim(p->>'first_name'), ''),
    last_name = nullif(trim(p->>'last_name'), ''),
    phone = nullif(trim(p->>'phone'), ''),
    date_of_birth = nullif(p->>'date_of_birth', '')::date,
    work_authorized = nullif(trim(p->>'work_authorized'), ''),
    work_auth_explanation = case when p->>'work_authorized' = 'Other' then nullif(trim(p->>'work_auth_explanation'), '') end,
    school_degree = nullif(trim(p->>'school_degree'), ''),
    host_preference = nullif(trim(p->>'host_preference'), ''),
    preferred_cities = v_cities,
    move_in_date = nullif(p->>'move_in_date', '')::date,
    services = v_services,
    why_joey = nullif(trim(p->>'why_joey'), ''),
    heard_about = nullif(trim(p->>'heard_about'), ''),
    news_opt_in = coalesce((p->>'news_opt_in')::boolean, news_opt_in),
    clarify_sync_requested_at = now()
  where joey_id = v_uid;

  -- Only the answers on this form must be complete. References and signatures have their own
  -- rules, and older applications may predate today's (no school reference, for example).
  select coalesce(array_agg(k), '{}') into v_missing
  from unnest(public.application_missing(v_uid)) k
  where k not like 'reference\_%' and k not like '%\_signature';
  if cardinality(v_missing) > 0 then
    -- Raising undoes the update; the caller shows what's missing.
    raise exception using message = 'missing:' || array_to_string(v_missing, ',');
  end if;
end $$;

revoke all on function public.update_my_submitted_application(jsonb) from public, anon;
grant execute on function public.update_my_submitted_application(jsonb) to authenticated;
