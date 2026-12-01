-- Bloque 2 Technical Excellence:
-- 1. O(1) username lookup index (private.usernames) + service_role-only RPC (eliminates 1,000-user auth.admin.listUsers ceiling).
-- 2. Rewrite public.get_user_question_friction to use indexed app.question_attempt_events (no to_jsonb full scan) and revoke PUBLIC/anon execute.
-- 3. Replace residual email-based admin@oposik.app RLS policy on public.user_opposition_profiles with scoped permission check.
-- 4. Add composite indexes for high-frequency user queries and safe payload size checks.

-- 1. O(1) username resolution --------------------------------------------------
create schema if not exists private;

create table if not exists private.usernames (
  username_key text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  updated_at timestamptz not null default now()
);

create index if not exists private_usernames_user_id_idx
  on private.usernames (user_id);

alter table private.usernames enable row level security;
revoke all on private.usernames from public, anon, authenticated;

-- Backfill from auth.users (metadata usernames + email local part)
insert into private.usernames (username_key, user_id, email)
select distinct on (candidate.key)
  candidate.key,
  u.id,
  lower(trim(u.email))
from auth.users u
cross join lateral (
  select lower(trim(val)) as key
  from (
    values
      (u.raw_user_meta_data ->> 'current_username'),
      (u.raw_user_meta_data ->> 'username'),
      (u.raw_user_meta_data ->> 'preferred_username'),
      (u.raw_app_meta_data ->> 'current_username'),
      (u.raw_app_meta_data ->> 'username'),
      (case when position('@' in coalesce(u.email, '')) > 1 then split_part(u.email, '@', 1) else null end)
  ) as v(val)
  where nullif(trim(coalesce(val, '')), '') is not null
) as candidate
where u.deleted_at is null
  and nullif(trim(coalesce(u.email, '')), '') is not null
order by candidate.key, u.created_at asc
on conflict (username_key) do nothing;

-- Backfill from app.username_registry when present
do $$
begin
  if to_regclass('app.username_registry') is not null then
    execute $backfill$
      insert into private.usernames (username_key, user_id, email)
      select distinct on (lower(trim(ur.username)))
        lower(trim(ur.username)),
        u.id,
        lower(trim(u.email))
      from app.username_registry ur
      join auth.users u on u.id = ur.user_id
      where ur.is_current = true
        and u.deleted_at is null
        and nullif(trim(coalesce(ur.username, '')), '') is not null
        and nullif(trim(coalesce(u.email, '')), '') is not null
      order by lower(trim(ur.username)), u.created_at asc
      on conflict (username_key) do update
        set user_id = excluded.user_id,
            email = excluded.email,
            updated_at = now()
    $backfill$;
  end if;
end
$$;

create or replace function private.sync_auth_user_usernames()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  delete from private.usernames where user_id = new.id;

  if new.deleted_at is not null or v_email = '' then
    return new;
  end if;

  insert into private.usernames (username_key, user_id, email, updated_at)
  select distinct lower(trim(val)), new.id, v_email, now()
  from (
    values
      (new.raw_user_meta_data ->> 'current_username'),
      (new.raw_user_meta_data ->> 'username'),
      (new.raw_user_meta_data ->> 'preferred_username'),
      (new.raw_app_meta_data ->> 'current_username'),
      (new.raw_app_meta_data ->> 'username'),
      (case when position('@' in v_email) > 1 then split_part(v_email, '@', 1) else null end)
  ) as v(val)
  where nullif(trim(coalesce(val, '')), '') is not null
  on conflict (username_key) do nothing;

  return new;
end;
$$;

revoke all on function private.sync_auth_user_usernames() from public, anon, authenticated;

do $$
begin
  drop trigger if exists quantia_sync_auth_user_usernames on auth.users;
  create trigger quantia_sync_auth_user_usernames
    after insert or update of email, raw_user_meta_data, raw_app_meta_data, deleted_at
    on auth.users
    for each row
    execute function private.sync_auth_user_usernames();
exception
  when insufficient_privilege then
    -- Safe fallback: resolve_login_email_by_username still queries auth.users directly.
    null;
end
$$;

create or replace function public.resolve_login_email_by_username(p_username text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_norm text := lower(trim(coalesce(p_username, '')));
  v_email text;
begin
  if v_norm = '' then
    return null;
  end if;

  if position('@' in v_norm) > 1 then
    return v_norm;
  end if;

  -- 1. O(1) lookup via private.usernames
  select lower(trim(u.email))
  into v_email
  from private.usernames pu
  join auth.users u on u.id = pu.user_id
  where pu.username_key = v_norm
    and u.deleted_at is null
    and nullif(trim(coalesce(u.email, '')), '') is not null
  limit 1;

  if v_email is not null then
    return v_email;
  end if;

  -- 2. Lookup via app.username_registry (if available)
  if to_regclass('app.username_registry') is not null then
    execute $q$
      select lower(trim(u.email))
      from app.username_registry ur
      join auth.users u on u.id = ur.user_id
      where ur.is_current = true
        and lower(trim(ur.username)) = $1
        and u.deleted_at is null
        and nullif(trim(coalesce(u.email, '')), '') is not null
      limit 1
    $q$ into v_email using v_norm;

    if v_email is not null then
      return v_email;
    end if;
  end if;

  -- 3. Direct SQL fallback on auth.users (no 1,000-user pagination cap)
  select lower(trim(u.email))
  into v_email
  from auth.users u
  where u.deleted_at is null
    and nullif(trim(coalesce(u.email, '')), '') is not null
    and (
      lower(trim(coalesce(u.raw_user_meta_data ->> 'current_username', ''))) = v_norm
      or lower(trim(coalesce(u.raw_user_meta_data ->> 'username', ''))) = v_norm
      or lower(trim(coalesce(u.raw_user_meta_data ->> 'preferred_username', ''))) = v_norm
      or lower(trim(coalesce(u.raw_app_meta_data ->> 'current_username', ''))) = v_norm
      or lower(trim(coalesce(u.raw_app_meta_data ->> 'username', ''))) = v_norm
      or split_part(lower(trim(u.email)), '@', 1) = v_norm
    )
  order by u.created_at asc
  limit 1;

  return v_email;
end;
$$;

revoke all on function public.resolve_login_email_by_username(text) from public, anon, authenticated;
grant execute on function public.resolve_login_email_by_username(text) to service_role;

-- 2. Rewrite public.get_user_question_friction without to_jsonb full scan ------
create or replace function public.get_user_question_friction(
  p_user_id uuid,
  p_curriculum text,
  p_limit int default 20
)
returns table (
  question_id text,
  curriculum text,
  prompt text,
  topic text,
  attempts_total int,
  wrong_total int,
  correct_total int,
  error_rate numeric,
  wrong_streak int,
  repeat_wrong_count int,
  simulacro_wrong_count int,
  normal_wrong_count int,
  last_seen_at timestamptz,
  last_wrong_at timestamptz,
  friction_score numeric,
  primary_tag text
)
language sql
security definer
set search_path = ''
as $$
with raw_attempts as (
  select
    e.question_id::text as question_id,
    coalesce(e.answered_at, e.created_at, now()) as answered_at,
    coalesce(e.is_correct, false) as is_correct,
    lower(coalesce(nullif(ps.mode, ''), 'standard')) as mode
  from app.question_attempt_events e
  left join app.practice_sessions ps
    on ps.session_id = e.session_id
   and ps.user_id = e.user_id
  where (select auth.uid()) = p_user_id
    and e.user_id = p_user_id
    and e.question_id is not null
    and e.is_correct is not null
    and replace(lower(trim(coalesce(e.curriculum, ''))), '-', '_')
        = replace(lower(trim(coalesce(p_curriculum, ''))), '-', '_')
),
attempts_with_seq as (
  select
    ra.*,
    row_number() over (partition by ra.question_id order by ra.answered_at desc) as rn_desc,
    lag(ra.is_correct) over (partition by ra.question_id order by ra.answered_at asc) as prev_is_correct
  from raw_attempts ra
),
attempts_with_cut as (
  select
    aws.*,
    min(case when aws.is_correct then aws.rn_desc end) over (partition by aws.question_id) as first_correct_desc
  from attempts_with_seq aws
),
agg as (
  select
    awc.question_id,
    count(*)::int as attempts_total,
    count(*) filter (where not awc.is_correct)::int as wrong_total,
    count(*) filter (where awc.is_correct)::int as correct_total,
    count(*) filter (where not awc.is_correct and awc.mode = 'simulacro')::int as simulacro_wrong_count,
    count(*) filter (where not awc.is_correct and awc.mode <> 'simulacro')::int as normal_wrong_count,
    count(*) filter (where not awc.is_correct and awc.prev_is_correct = false)::int as repeat_wrong_count,
    count(*) filter (
      where not awc.is_correct and (
        awc.first_correct_desc is null or awc.rn_desc < awc.first_correct_desc
      )
    )::int as wrong_streak,
    max(awc.answered_at) as last_seen_at,
    max(awc.answered_at) filter (where not awc.is_correct) as last_wrong_at
  from attempts_with_cut awc
  group by awc.question_id
),
with_question as (
  select
    a.*,
    coalesce(nullif(p.pregunta, ''), concat('Pregunta ', a.question_id)) as prompt,
    nullif(p.temario_pregunta, '') as topic
  from agg a
  left join app.assignment_scoped_questions p on p.id::text = a.question_id
),
scored as (
  select
    wq.*,
    case when wq.attempts_total > 0 then (wq.wrong_total::numeric / wq.attempts_total::numeric) else 0::numeric end as error_rate,
    case
      when wq.last_wrong_at is null then 0::numeric
      when wq.last_wrong_at >= now() - interval '7 days' then 3::numeric
      when wq.last_wrong_at >= now() - interval '21 days' then 1::numeric
      else 0::numeric
    end as recency_boost
  from with_question wq
)
select
  s.question_id,
  p_curriculum as curriculum,
  s.prompt,
  s.topic,
  s.attempts_total,
  s.wrong_total,
  s.correct_total,
  round(s.error_rate, 4) as error_rate,
  s.wrong_streak,
  s.repeat_wrong_count,
  s.simulacro_wrong_count,
  s.normal_wrong_count,
  s.last_seen_at,
  s.last_wrong_at,
  round(
    (s.repeat_wrong_count * 4)::numeric
    + (s.wrong_streak * 3)::numeric
    + (s.error_rate * 10)
    + (s.simulacro_wrong_count * 2)::numeric
    + s.recency_boost,
    4
  ) as friction_score,
  (
    case
      when s.repeat_wrong_count >= 2 or s.wrong_streak >= 2 then 'repeated_error'
      when s.simulacro_wrong_count >= 2 and s.simulacro_wrong_count > s.normal_wrong_count then 'pressure_trouble'
      when s.last_wrong_at is not null and s.last_wrong_at >= now() - interval '14 days' and s.wrong_total >= 2 then 'recent_trouble'
      when s.error_rate >= 0.35 and s.attempts_total >= 3 then 'memory_fragile'
      else 'mixed'
    end
  ) as primary_tag
from scored s
where s.attempts_total >= 2
order by friction_score desc, s.last_wrong_at desc nulls last, s.question_id asc
limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

revoke all on function public.get_user_question_friction(uuid, text, int) from public, anon;
grant execute on function public.get_user_question_friction(uuid, text, int) to authenticated;

-- 3. Remove residual admin@oposik.app RLS policy on user_opposition_profiles ---
do $$
begin
  if to_regclass('public.user_opposition_profiles') is not null then
    execute 'drop policy if exists user_opposition_profiles_select_own on public.user_opposition_profiles';
    execute $pol$
      create policy user_opposition_profiles_select_own
        on public.user_opposition_profiles
        for select
        to authenticated
        using (
          (select auth.uid()) = user_id
          or public.has_quantia_permission('users.manage')
        )
    $pol$;
  end if;
end
$$;

-- 4. Composite performance indexes & safe payload size constraints -------------
do $$
begin
  if to_regclass('public.user_study_annotations') is not null then
    execute 'create index if not exists user_study_annotations_user_updated_idx on public.user_study_annotations (user_id, updated_at desc)';
  end if;

  if to_regclass('public.question_errata_reports') is not null then
    execute 'create index if not exists question_errata_reports_status_created_idx on public.question_errata_reports (status, created_at desc)';
  end if;

  if to_regclass('public.user_notes') is not null then
    execute 'create index if not exists user_notes_user_updated_idx on public.user_notes (user_id, updated_at desc)';
    if not exists (
      select 1 from pg_constraint
      where conrelid = 'public.user_notes'::regclass
        and conname = 'user_notes_content_length_chk'
    ) then
      execute 'alter table public.user_notes add constraint user_notes_content_length_chk check (char_length(content) <= 50000) not valid';
    end if;
  end if;

  if to_regclass('public.user_highlights_v2') is not null then
    execute 'create index if not exists user_highlights_v2_user_updated_idx on public.user_highlights_v2 (user_id, updated_at desc)';
    if not exists (
      select 1 from pg_constraint
      where conrelid = 'public.user_highlights_v2'::regclass
        and conname = 'user_highlights_v2_spans_bounds_chk'
    ) then
      execute $chk$
        alter table public.user_highlights_v2
          add constraint user_highlights_v2_spans_bounds_chk
          check (jsonb_typeof(spans) = 'array' and jsonb_array_length(spans) <= 400)
          not valid
      $chk$;
    end if;
  end if;

  if to_regclass('public.user_question_activity') is not null then
    execute 'create index if not exists user_question_activity_user_question_answered_idx on public.user_question_activity (user_id, question_id, answered_at desc)';
  end if;
end
$$;

notify pgrst, 'reload schema';
