-- HIGHWAYLOT — partsLOT stage 2: the evidence loop (structured feedback)
--
-- Run after sql/round2_abuse_protection.sql (for check_rate_limit) and
-- sql/partslot_schema.sql. Idempotent.
--
-- What people report (one row per report):
--   install_success      a part fit and was installed on this car
--   incompatible         a part did not fit this car
--   return               a part was returned (reason given)
--   repair_confirmed     replacing this component fixed this symptom
--   longevity            how long a part lasted before it failed again
--   supplier_fulfillment how a store did: on time, correct part, as described
--   search_miss          someone searched partsLOT and found nothing
--   substitution         a different part number was used in place of the listed one
--
-- Rules
--   * Reports are evidence, never facts. Anyone can submit; nobody can read
--     them back except the admin. Nothing here changes fitment, knowledge or
--     supplier data by itself: an admin reviews, then records any change in
--     the catalog with the report as evidence (partslot_evidence_links).
--   * Only approved reports count in the public summaries, and summaries
--     show counts, never the reports themselves.
--   * No names, emails or free contact fields are collected.

do $$ begin
  create type partslot_feedback_kind as enum (
    'install_success', 'incompatible', 'return', 'repair_confirmed',
    'longevity', 'supplier_fulfillment', 'search_miss', 'substitution'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.partslot_feedback (
  id               bigint generated always as identity primary key,
  kind             partslot_feedback_kind not null,
  -- the car, as precise as the person knew it
  model_id         text references public.partslot_models(id),   -- 'toyota/camry'
  year             smallint check (year between 1950 and 2100),
  trim_name        text check (length(trim_name) <= 60),
  engine           text check (length(engine) <= 60),
  vin_prefix       text check (vin_prefix ~ '^[A-HJ-NPR-Z0-9]{8,11}$'), -- first 8–11 VIN characters only: identifies the build, not the car
  -- what it was about
  component_id     text references public.partslot_components(id),
  symptom_id       text references public.partslot_symptoms(id),
  part_brand       text check (length(part_brand) <= 60),
  part_number      text check (length(part_number) <= 40),
  part_number_norm text generated always as (upper(regexp_replace(coalesce(part_number, ''), '[^A-Za-z0-9]', '', 'g'))) stored,
  substitute_brand  text check (length(substitute_brand) <= 60),
  substitute_number text check (length(substitute_number) <= 40),
  supplier_id      text references public.partslot_suppliers(id),
  -- outcomes (each kind uses a few of these)
  fixed            boolean,             -- repair_confirmed: did it fix the symptom?
  fit_notes        text check (length(fit_notes) <= 300),   -- e.g. "needed the longer bolt"
  return_reason    text check (return_reason in ('wrong_fit','defective','wrong_item','not_needed','other')),
  miles_on_part    integer check (miles_on_part between 0 and 500000),
  months_on_part   smallint check (months_on_part between 0 and 600),
  on_time          boolean,
  correct_part     boolean,
  as_described     boolean,
  search_query     text check (length(search_query) <= 120),
  notes            text check (length(notes) <= 1000),
  page             text check (length(page) <= 200),
  session_id       text check (length(session_id) <= 64),   -- the site's anonymous per-tab id, to spot one visitor filing many reports
  terms_version    text check (length(terms_version) <= 20),  -- which Terms the person agreed to when sending (shown next to the send button)
  -- review
  state            partslot_review_state not null default 'pending',
  review_note      text,
  created_at       timestamptz not null default now(),
  reviewed_at      timestamptz,
  -- each kind must carry what makes it useful
  check (kind <> 'search_miss' or search_query is not null),
  check (kind <> 'repair_confirmed' or (component_id is not null and fixed is not null)),
  check (kind not in ('install_success','incompatible','longevity') or component_id is not null),
  check (kind <> 'return' or return_reason is not null),
  check (kind <> 'substitution' or (component_id is not null and substitute_number is not null)),
  check (kind <> 'supplier_fulfillment' or supplier_id is not null),
  check (kind <> 'longevity' or miles_on_part is not null or months_on_part is not null),
  check (kind in ('search_miss','supplier_fulfillment') or model_id is not null)
);
-- Safe on a table created before terms_version existed.
alter table public.partslot_feedback add column if not exists terms_version text check (length(terms_version) <= 20);

create index if not exists partslot_feedback_pending on public.partslot_feedback (state, created_at) where state = 'pending';
create index if not exists partslot_feedback_component on public.partslot_feedback (component_id, kind) where state = 'approved';
create index if not exists partslot_feedback_part on public.partslot_feedback (part_number_norm) where part_number_norm <> '';

-- Links an approved report to the catalog row it changed or supports.
create table if not exists public.partslot_evidence_links (
  feedback_id  bigint not null references public.partslot_feedback(id) on delete cascade,
  entity       text not null,        -- 'partslot_fitments', 'partslot_part_links', 'partslot_knowledge', ...
  entity_id    text not null,
  effect       text not null check (effect in ('supports','contradicts','created')),
  created_at   timestamptz not null default now(),
  primary key (feedback_id, entity, entity_id)
);

-- ---------- access ----------
alter table public.partslot_feedback enable row level security;
alter table public.partslot_evidence_links enable row level security;
drop policy if exists "anon can submit feedback" on public.partslot_feedback;
create policy "anon can submit feedback" on public.partslot_feedback
  for insert to anon, authenticated
  with check (state = 'pending' and review_note is null and reviewed_at is null);
-- No select policy: reports can't be read back through the public API.

-- Rate limit: 12 reports per connection per hour.
create or replace function public.enforce_partslot_feedback_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.check_rate_limit('partslot_feedback', 12, 3600) then
    raise exception 'Too many reports from this connection recently — please try again later.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_partslot_feedback_rate_limit on public.partslot_feedback;
create trigger trg_partslot_feedback_rate_limit
  before insert on public.partslot_feedback
  for each row execute function public.enforce_partslot_feedback_rate_limit();

-- ---------- public summaries (approved reports only, counts only) ----------
create or replace function public.partslot_feedback_summary(p_component text, p_model text default null)
returns table (kind partslot_feedback_kind, reports bigint, fixed_yes bigint, median_miles integer, median_months integer)
language sql stable security definer set search_path = public as $$
  select f.kind,
         count(*),
         count(*) filter (where f.fixed),
         (percentile_cont(0.5) within group (order by f.miles_on_part))::int,
         (percentile_cont(0.5) within group (order by f.months_on_part))::int
  from public.partslot_feedback f
  where f.state = 'approved' and f.component_id = p_component and (p_model is null or f.model_id = p_model)
  group by f.kind;
$$;
grant execute on function public.partslot_feedback_summary(text, text) to anon, authenticated;

create or replace function public.partslot_supplier_summary(p_supplier text)
returns table (reports bigint, on_time_pct integer, correct_pct integer, as_described_pct integer)
language sql stable security definer set search_path = public as $$
  select count(*),
         (100.0 * avg(case when on_time then 1 else 0 end) filter (where on_time is not null))::int,
         (100.0 * avg(case when correct_part then 1 else 0 end) filter (where correct_part is not null))::int,
         (100.0 * avg(case when as_described then 1 else 0 end) filter (where as_described is not null))::int
  from public.partslot_feedback
  where state = 'approved' and kind = 'supplier_fulfillment' and supplier_id = p_supplier;
$$;
grant execute on function public.partslot_supplier_summary(text) to anon, authenticated;

-- ---------- admin ----------
create or replace function public.partslot_admin_feedback(p_secret text, p_state partslot_review_state default 'pending', p_limit int default 200)
returns setof public.partslot_feedback language plpgsql stable security definer set search_path = public, private as $$
begin
  if not public.partslot_is_admin(p_secret) then raise exception 'not authorized'; end if;
  return query select * from public.partslot_feedback where state = p_state order by created_at desc limit least(p_limit, 1000);
end $$;

create or replace function public.partslot_admin_review_feedback(p_secret text, p_id bigint, p_state partslot_review_state, p_note text default null)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if not public.partslot_is_admin(p_secret) then raise exception 'not authorized'; end if;
  update public.partslot_feedback set state = p_state, review_note = coalesce(p_note, review_note), reviewed_at = now() where id = p_id;
end $$;

-- Most-searched terms with no match: what to research next.
create or replace function public.partslot_admin_search_misses(p_secret text, p_days int default 30)
returns table (query text, searches bigint, last_seen timestamptz) language plpgsql stable security definer set search_path = public, private as $$
begin
  if not public.partslot_is_admin(p_secret) then raise exception 'not authorized'; end if;
  return query
    select lower(trim(f.search_query)), count(*), max(f.created_at)
    from public.partslot_feedback f
    where f.kind = 'search_miss' and f.created_at > now() - make_interval(days => p_days)
    group by 1 order by 2 desc, 3 desc limit 200;
end $$;

grant execute on function public.partslot_admin_feedback(text, partslot_review_state, int) to anon, authenticated;
grant execute on function public.partslot_admin_review_feedback(text, bigint, partslot_review_state, text) to anon, authenticated;
grant execute on function public.partslot_admin_search_misses(text, int) to anon, authenticated;
