-- HIGHWAYLOT: product activity for the admin dashboard.
-- Run after sql/partslot_schema.sql (it reuses partslot_is_admin, so the
-- dashboard uses the same admin secret as the partsLOT review page).
-- Reads the existing `events` table (type, payload jsonb, created_at).
-- Safe to re-run.

create index if not exists events_type_created on public.events (type, created_at);

-- Daily counts per event type and product.
create or replace function public.lot_admin_activity(p_secret text, p_days int default 30)
returns table (day date, type text, product text, n bigint)
language plpgsql stable security definer set search_path = public, private as $$
begin
  if not public.partslot_is_admin(p_secret) then raise exception 'not authorized'; end if;
  return query
    select (e.created_at at time zone 'UTC')::date, e.type, coalesce(e.payload->>'product', ''), count(*)
    from public.events e
    where e.created_at > now() - make_interval(days => least(greatest(p_days, 1), 365))
      and e.type in ('page_view', 'parts_search', 'parts_store_click', 'garage_car_added', 'garage_log_added', 'garage_part_saved', 'valuation_submitted', 'quiz_complete', 'parts_quick')
    group by 1, 2, 3
    order by 1;
end $$;

-- Top values: which stores, parts, cars and pages people use most.
create or replace function public.lot_admin_top(p_secret text, p_days int default 30)
returns table (metric text, key text, n bigint)
language plpgsql stable security definer set search_path = public, private as $$
declare since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not public.partslot_is_admin(p_secret) then raise exception 'not authorized'; end if;
  return query
    with ev as (select e.type, e.payload from public.events e where e.created_at > since and e.type like any (array['parts_%', 'garage_%', 'page_view']))
    select x.metric, x.key, count(*) from (
      select 'store'::text as metric, payload->>'supplier' as key from ev where type = 'parts_store_click'
      union all select 'store_part', payload->>'component' from ev where type = 'parts_store_click' and payload->>'component' is not null
      union all select 'store_car', concat_ws('/', payload->>'make', payload->>'model') from ev where type = 'parts_store_click'
      union all select 'garage_car', concat_ws('/', payload->>'make', payload->>'model') from ev where type = 'garage_car_added'
      union all select 'saved_part', payload->>'component' from ev where type = 'garage_part_saved'
      union all select 'log_kind', payload->>'kind' from ev where type = 'garage_log_added'
      union all select 'search', case when (payload->>'hits')::int > 0 then 'found results' else 'no results' end from ev where type = 'parts_search'
      union all select 'page', payload->>'path' from ev where type = 'page_view'
      union all select 'quick', concat_ws(' · ', payload->>'q', payload->>'a') from ev where type = 'parts_quick' and payload->>'q' <> 'cause'
      union all select 'quick_cause', concat_ws(' → ', split_part(payload->>'page', ':', 2), payload->>'a') from ev where type = 'parts_quick' and payload->>'q' = 'cause'
    ) x
    where x.key is not null and x.key <> ''
    group by 1, 2
    order by 1, 3 desc;
end $$;

revoke all on function public.lot_admin_activity(text, int) from public;
revoke all on function public.lot_admin_top(text, int) from public;
grant execute on function public.lot_admin_activity(text, int) to anon, authenticated;
grant execute on function public.lot_admin_top(text, int) to anon, authenticated;
