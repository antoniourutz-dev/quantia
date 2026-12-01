-- LE-03 candidate. NOT a production migration. Run only on an isolated test database.
-- The service must derive p_user from a verified session, never the request body.
begin;
create schema learning_private;
revoke all on schema learning_private from public, anon, authenticated;
grant usage on schema learning_private to service_role;
create table learning_private.activity_catalog (
 id uuid primary key default gen_random_uuid(),
 topic_id uuid not null references public.study_topics(id),
 manual_version_id uuid not null references public.study_document_versions(id),
 atlas_version_id uuid not null references public.study_document_versions(id),
 anchor text not null check(anchor ~ '^T[0-9]{2}-E[0-9]{2}-R[0-9]{3}$'),
 concept_id text not null check(length(concept_id) between 1 and 200),
 activity_id text not null check(length(activity_id) between 1 and 200),
 activity_version text not null check(length(activity_version) between 1 and 200),
 kind text not null check(kind in ('recognition','recall','transfer','delayed')),
 assessment text not null check(assessment in ('objective','self')),
 pool text not null check(pool in ('practice','reserved')),
 source_kind text not null check(source_kind in ('atlas','laboratory','bank')),
 options text[] not null,
 correct_option text,
 enabled boolean not null default false,
 unique(topic_id,manual_version_id,atlas_version_id,anchor,concept_id,activity_id,activity_version),
 check(pool <> 'reserved' or (assessment='objective' and kind in ('transfer','delayed'))),
 check(array_position(options,null) is null and cardinality(options) between 2 and 12),
 check(array_position(options,'') is null),
 check((assessment='objective' and correct_option is not null and correct_option=any(options))
    or (assessment='self' and correct_option is null and options=array['pass','fail','partial']::text[]))
);
alter table learning_private.activity_catalog enable row level security;
revoke all on learning_private.activity_catalog from public, anon, authenticated, service_role;
grant select,insert on learning_private.activity_catalog to service_role;
-- Published catalog identity and scoring key cannot be rewritten by the application.
grant update(enabled) on learning_private.activity_catalog to service_role;
-- One attempt per catalog entry. Multiple-concept submissions need an atomic batch in the next increment.
create table public.learning_memory_attempts (
 user_id uuid not null references auth.users(id) on delete cascade,
 attempt_id uuid not null,
 catalog_id uuid not null references learning_private.activity_catalog(id),
 curriculum text not null, topic text not null,
 manual_version_id uuid not null, atlas_version_id uuid not null, atlas_version text not null,
 anchor text not null, concept_id text not null, activity_id text not null, activity_version text not null,
 kind text not null check(kind in ('recognition','recall','transfer','delayed')),
 assessment text not null check(assessment in ('objective','self')),
 pool text not null check(pool in ('practice','reserved')),
 source_kind text not null check(source_kind in ('atlas','laboratory','bank')),
 exposed_at timestamptz not null default clock_timestamp(),
 previously_exposed boolean not null,
 assisted boolean not null default false,
 completed_at timestamptz,
 result text check(result in ('pass','fail','partial')),
 selected_option text check(length(selected_option) between 1 and 200),
 primary key(user_id,attempt_id),
 check((completed_at is null and result is null and selected_option is null)
 or (completed_at is not null and result is not null and selected_option is not null and completed_at>=exposed_at))
);
create index learning_memory_exposure_idx on public.learning_memory_attempts(user_id,catalog_id);
create index learning_memory_history_idx on public.learning_memory_attempts(user_id,exposed_at,attempt_id);
alter table public.learning_memory_attempts enable row level security;
revoke all on public.learning_memory_attempts from public, anon, authenticated, service_role;
grant select on public.learning_memory_attempts to authenticated;
grant select,insert,update,delete on public.learning_memory_attempts to service_role;
create policy learning_memory_read_own on public.learning_memory_attempts for select to authenticated
using ((select auth.uid())=user_id);

-- Service-only source and membership gate. Reuses the actual access table, not a user-editable JWT claim.
create function learning_private.allowed_activity(p_user uuid,p_activity uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(
 select 1 from learning_private.activity_catalog c
 join public.study_topics t on t.id=c.topic_id
 join public.oppositions o on o.id=t.opposition_id and o.is_active
 join public.student_opposition_access a on a.opposition_id=t.opposition_id and a.user_id=p_user
 join public.study_document_versions mv on mv.id=c.manual_version_id and mv.status='published'
 join public.study_documents md on md.id=mv.document_id and md.topic_id=t.id and md.kind='manual'
 join public.study_document_versions av on av.id=c.atlas_version_id and av.status='published'
 join public.study_documents ad on ad.id=av.document_id and ad.topic_id=t.id and ad.kind='eskema'
 where c.id=p_activity and c.enabled and t.status='published'
 and av.body_json#>>'{source,version_id}'=mv.id::text
 and av.body_json#>>'{source,body_sha256}'=mv.body_sha256
 and exists(select 1 from jsonb_array_elements(av.body_json->'sheets') s
 cross join lateral jsonb_array_elements(s->'rules') r where r->>'anchor'=c.anchor)
 );
$$;
revoke all on function learning_private.allowed_activity(uuid,uuid) from public,anon,authenticated;
grant execute on function learning_private.allowed_activity(uuid,uuid) to service_role;

create function public.learning_memory_open(p_user uuid,p_activity uuid,p_attempt uuid)
returns public.learning_memory_attempts language plpgsql security invoker set search_path='' as $$
declare old public.learning_memory_attempts; fresh public.learning_memory_attempts;
begin
 if p_user is null or p_activity is null or p_attempt is null then raise exception 'Missing identity'; end if;
 -- Serialize writes per learner, including retries from multiple devices.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 if not learning_private.allowed_activity(p_user,p_activity) then raise exception 'Activity unavailable' using errcode='42501'; end if;
 select * into old from public.learning_memory_attempts where user_id=p_user and attempt_id=p_attempt;
 if found then
  if old.catalog_id<>p_activity then raise exception 'Attempt identity conflict'; end if;
  return old;
 end if;
 insert into public.learning_memory_attempts(user_id,attempt_id,catalog_id,curriculum,topic,manual_version_id,atlas_version_id,atlas_version,anchor,concept_id,activity_id,activity_version,kind,assessment,pool,source_kind,previously_exposed)
 select p_user,p_attempt,c.id,t.curriculum_key,t.code,c.manual_version_id,c.atlas_version_id,v.version,c.anchor,c.concept_id,c.activity_id,c.activity_version,c.kind,c.assessment,c.pool,c.source_kind,
 exists(select 1 from public.learning_memory_attempts e where e.user_id=p_user and e.catalog_id=c.id)
 from learning_private.activity_catalog c join public.study_topics t on t.id=c.topic_id
 join public.study_document_versions v on v.id=c.atlas_version_id where c.id=p_activity returning * into fresh;
 return fresh;
end $$;

create function public.learning_memory_submit(p_user uuid,p_attempt uuid,p_option text)
returns public.learning_memory_attempts language plpgsql security invoker set search_path='' as $$
declare old public.learning_memory_attempts; c learning_private.activity_catalog; final public.learning_memory_attempts;
begin
 if p_user is null or p_attempt is null or p_option is null then raise exception 'Missing input'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into old from public.learning_memory_attempts where user_id=p_user and attempt_id=p_attempt for update;
 if not found then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 if old.completed_at is not null then
  if old.selected_option<>p_option then raise exception 'Attempt already completed'; end if;
  return old;
 end if;
 if not learning_private.allowed_activity(p_user,old.catalog_id) then raise exception 'Activity unavailable' using errcode='42501'; end if;
 select * into c from learning_private.activity_catalog where id=old.catalog_id;
 if not(p_option=any(c.options)) then raise exception 'Invalid option'; end if;
 update public.learning_memory_attempts set
 completed_at=clock_timestamp(),
 result=case when c.assessment='self' then p_option when p_option=c.correct_option then 'pass' else 'fail' end,
 selected_option=p_option
 where user_id=p_user and attempt_id=p_attempt returning * into final;
 return final;
end $$;
revoke all on function public.learning_memory_open(uuid,uuid,uuid),public.learning_memory_submit(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.learning_memory_open(uuid,uuid,uuid),public.learning_memory_submit(uuid,uuid,text) to service_role;
commit;
