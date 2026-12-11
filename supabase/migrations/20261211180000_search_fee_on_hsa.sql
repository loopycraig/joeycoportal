-- The $500 search fee is due when the Host signs the Host Services Agreement (HSA Exhibit A: "payable
-- on the Effective Date"), not when they sign up for the portal. Hosts now sign the HSA at the end of
-- Getting to Know You, before JoeyCo starts searching for their Joey.

-- 1. Stop charging it at sign-up.
drop trigger if exists charge_application_fee on public.profiles;
drop function if exists public.charge_application_fee();

-- 2. Charge it when the Host Services Agreement is signed (one per Host; a second HSA, after one was
--    withdrawn, never charges again). The daily host_fee run bills it, as before.
create or replace function public.charge_search_fee_on_hsa() returns trigger
  language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone public.billing_tz())::date;
begin
  if new.kind = 'host_services' and new.status = 'executed' and old.status is distinct from 'executed' then
    insert into public.host_fees (host_id, code, amount_cents, incurred_on)
    values (new.host_id, 'application', public.fee_amount('application', v_today), v_today)
    on conflict do nothing;
  end if;
  return new;
end $$;

revoke all on function public.charge_search_fee_on_hsa() from public, anon, authenticated;

drop trigger if exists charge_search_fee_on_hsa on public.agreements;
create trigger charge_search_fee_on_hsa
  after update of status on public.agreements
  for each row execute function public.charge_search_fee_on_hsa();

-- 3. Undo search fees charged at sign-up to Hosts who haven't signed an HSA in the portal and have no
--    match. They're charged again, properly, when they sign. (Hosts with a match came from Clarify
--    deals and signed their HSA outside the portal; their fees are left for the team.) The payment
--    processor is still a stub, so no money moved; this removes the records. Each of these fees went
--    out in a run of its own, which goes with it.
create temporary table wrong_search_fees as
  select f.id, f.payment_line_id
    from public.host_fees f
   where f.code = 'application'
     and not exists (select 1 from public.matches m where m.host_id = f.host_id)
     and not exists (select 1 from public.agreements a
                      where a.host_id = f.host_id and a.kind = 'host_services' and a.status = 'executed');

delete from public.host_fees f using wrong_search_fees w where f.id = w.id;

-- Runs holding nothing but those fees (their lines and payments go with them).
delete from public.payment_runs r
 where exists (select 1 from public.payment_lines l join wrong_search_fees w on w.payment_line_id = l.id where l.run_id = r.id)
   and not exists (select 1 from public.payment_lines l
                    where l.run_id = r.id
                      and l.id not in (select payment_line_id from wrong_search_fees where payment_line_id is not null));

drop table wrong_search_fees;
