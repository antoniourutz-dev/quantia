-- C1 coverage uses existing direct semantic mappings, not invented legal approvals.
-- Deploy schema with engine/expansion off; keep owner-controlled pilot unchanged.
begin;
alter table public.gold_ai_pilot_control
 add column expansion_enabled boolean not null default false,
 add column expansion_authorized_by uuid,
 add column expansion_authorized_at timestamptz,
 add constraint gold_ai_expansion_authorization check(not expansion_enabled or (expansion_authorized_by is not null and expansion_authorized_at is not null));
alter table public.gold_ai_pilot_requests
 add column practical_context_hash text check(practical_context_hash is null or practical_context_hash ~ '^[0-9a-f]{64}$'),
 add column practical_lesson jsonb check(practical_lesson is null or (purpose='learner' and practical_context_hash is not null and jsonb_typeof(practical_lesson)='object' and octet_length(practical_lesson::text)<=10000));
create index gold_ai_practical_lookup on public.gold_ai_pilot_requests(user_id,practical_context_hash) where practical_context_hash is not null;

-- The metadata comes from GOLD's existing individual-question mapping. Extract
-- the whole section, including child headings, not a truncated rule or guessed URL.
create function public.gold_ai_c1_mapped_source(p_question_id bigint)
returns table(version_id uuid,excerpt text)
language sql stable security invoker set search_path='' as $$
 with base as (
 select v.id,v.body_md,q.audit_metadata#>>'{gold_families_v1,rule_id}' as rule
 from public.preguntas q
 join public.study_topics t on t.id=q.study_topic_id and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 join public.oppositions o on o.id=t.opposition_id and o.id=q.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.study_documents d on d.topic_id=t.id and d.kind='manual'
 join public.study_document_versions v on v.document_id=d.id and v.status='published'
 where q.id=p_question_id and q.curriculum_key=t.curriculum_key and q.question_origin='own' and q.audit_status='approved'
   and q.private_owner_user_id is null
   and q.audit_metadata#>>'{gold_families_v1,link_status}'='direct'
   and q.audit_metadata#>>'{gold_families_v1,source_version_id}'=v.id::text
   and q.audit_metadata#>>'{gold_families_v1,rule_id}' ~ '^T[0-9]{2}-E[0-9]{2}-R[0-9]{3}$'
   and length(trim(q.pregunta)) between 1 and 2000 and length(q.pregunta)<=2000
   and length(trim(coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion))) between 10 and 3000
   and length(coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion))<=3000
   and length(trim(q.ley_referencia)) between 1 and 500 and length(q.ley_referencia)<=500
   and length(t.title||' · Manual v'||v.version)<=350
   and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
   and q.opcion_a is not null and q.opcion_b is not null and q.opcion_c is not null and q.opcion_d is not null
   and least(length(trim(q.opcion_a)),length(trim(q.opcion_b)),length(trim(q.opcion_c)),length(trim(q.opcion_d)))>=1
   and greatest(length(q.opcion_a),length(q.opcion_b),length(q.opcion_c),length(q.opcion_d))<=1200
 ), located as (
 select *,position('<a id="'||rule||'"></a>' in body_md) as pos from base
 ), bounds as (
 select *,length(substring(reverse(split_part(reverse(left(body_md,pos-1)),chr(10),1)) from '^#{1,6}')) as depth,
 substring(body_md from pos) as tail
 from located where pos>0
 and position('<a id="'||rule||'"></a>' in substring(body_md from pos+length('<a id="'||rule||'"></a>')))=0
 ), sections as (
 select id,btrim((regexp_split_to_array(substring(tail from position(chr(10) in tail)+1),E'\\r?\\n#{1,'||depth||E'}[ \\t]+'))[1],E' \\n\\r\\t') as part,body_md
 from bounds where depth between 1 and 6 and position(chr(10) in tail)>0
 )
 select id,part from sections where length(part) between 30 and 12500 and position(part in body_md)>0
$$;

-- Prefer the original individually reviewed pilot pair. Expanded sources are
-- only accessible after the owner has authorized the existing mapping policy.
create function public.gold_ai_current_source(p_question_id bigint)
returns table(version_id uuid,excerpt text,source_kind text)
language sql stable security invoker set search_path='' as $$
 select a.version_id,a.excerpt,a.source_kind from (
  select l.version_id,l.excerpt,'paired'::text as source_kind,0 as rank
  from public.gold_ai_source_links l where l.question_id=p_question_id and l.approved
    and exists(select 1 from public.gold_ai_current_pair(p_question_id))
  union all
  select m.version_id,m.excerpt,'expansion'::text,1
  from public.gold_ai_c1_mapped_source(p_question_id) m
  where exists(select 1 from public.gold_ai_pilot_control c where c.singleton and c.expansion_enabled and c.expansion_authorized_by is not null)
    and (select count(*) from public.gold_ai_c1_mapped_source(p_question_id))=1
 ) a order by a.rank limit 1
$$;
create function public.gold_ai_admin_coverage(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with bank as (
 select q.id,q.question_origin,q.study_topic_id from public.preguntas q
 where q.curriculum_key='gv_adm_c1_2026' and q.audit_status='approved' and q.private_owner_user_id is null
 and q.question_origin in ('own','academy')
 ), eligible as (
 select q.id,q.study_topic_id from bank q
 where q.question_origin='own' and (select count(*) from public.gold_ai_c1_mapped_source(q.id))=1
 )
 select case when public.gold_ai_admin_owner(p_actor) then jsonb_build_object(
 'enabled',(select expansion_enabled from public.gold_ai_pilot_control where singleton),
 'own',(select count(*) from bank where question_origin='own'),
 'academy',(select count(*) from bank where question_origin='academy'),
 'eligible',(select count(*) from eligible),
 'topics',(select count(distinct study_topic_id) from eligible),
 'missing',(select count(*) from bank where question_origin='own')-(select count(*) from eligible)
 ) else null end
$$;
create function public.gold_ai_admin_set_expansion(p_actor uuid,p_enabled boolean) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 if not public.gold_ai_admin_owner(p_actor) or p_enabled is null then return false;end if;
 if p_enabled and not exists(select 1 from public.gold_ai_pilot_control where singleton and enabled) then return false;end if;
 update public.gold_ai_pilot_control set expansion_enabled=p_enabled,
 expansion_authorized_by=case when p_enabled then p_actor else expansion_authorized_by end,
 expansion_authorized_at=case when p_enabled then now() else expansion_authorized_at end where singleton;
 return found;
end $$;
create or replace function public.gold_ai_pilot_context(p_user_id uuid,p_attempt_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'questionId',q.id::text,'questionRevision',q.updated_at,'versionId',v.id::text,
   'sourceLabel',t.title||' · Manual v'||v.version,
   'lawReference',q.ley_referencia,'sourceKind',l.source_kind,'excerpt',l.excerpt,'statement',q.pregunta,
   'options',jsonb_build_object('a',q.opcion_a,'b',q.opcion_b,'c',q.opcion_c,'d',q.opcion_d),
   'correct',lower(trim(q.respuesta_correcta)),'selected',lower(trim(e.selected_option)),
   'explanation',coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion)
 )
 from app.question_attempt_events e
 join app.practice_sessions s on s.session_id=e.session_id and s.user_id=e.user_id and s.curriculum=e.curriculum
 join public.preguntas q on q.id=case when e.question_id ~ '^[1-9][0-9]{0,14}$' then e.question_id::bigint else null end
 join public.oppositions o on o.id=q.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join lateral public.gold_ai_current_source(q.id) l on true
 join public.study_document_versions v on v.id=l.version_id and v.status='published'
 join public.study_documents d on d.id=v.document_id and d.kind='manual'
 join public.study_topics t on t.id=d.topic_id and t.id=q.study_topic_id and t.opposition_id=o.id
   and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 where public.gold_ai_pilot_authorized(p_user_id)
   and e.id=p_attempt_id and e.user_id=p_user_id and e.curriculum='gv_adm_c1_2026'
   and e.is_correct=false and e.answered_at is not null and s.finished_at>=e.answered_at
   and s.mode in ('standard','quick_five','weakest','random','review','mixed','anti_trap','custom')
   and q.curriculum_key='gv_adm_c1_2026' and q.audit_status='approved'
   and q.question_origin='own' and q.private_owner_user_id is null
   and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
   and lower(trim(e.correct_option))=lower(trim(q.respuesta_correcta))
   and lower(trim(e.selected_option)) in ('a','b','c','d')
   and lower(trim(e.selected_option))<>lower(trim(q.respuesta_correcta))
   and nullif(trim(q.ley_referencia),'') is not null
   and position(l.excerpt in v.body_md)>0
$$;


create or replace function public.gold_ai_pilot_reserve(
 p_user_id uuid,p_attempt_id uuid,p_question_id bigint,p_question_revision timestamptz,p_version_id uuid
) returns uuid
language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_pilot_control%rowtype; ctx jsonb; spent bigint; result_id uuid; digest text;
begin
 select * into c from public.gold_ai_pilot_control where singleton for update;
 if not found or not c.enabled then return null; end if;
 ctx:=public.gold_ai_pilot_context(p_user_id,p_attempt_id);
 if ctx is null or ctx->>'questionId' is distinct from p_question_id::text
   or (ctx->>'questionRevision')::timestamptz is distinct from p_question_revision
   or ctx->>'versionId' is distinct from p_version_id::text then return null; end if;
 if exists(select 1 from public.gold_ai_pilot_requests r where r.user_id=p_user_id and r.attempt_id=p_attempt_id) then return null; end if;
 if ctx->>'sourceKind'='expansion' then
   digest:=encode(sha256(convert_to(ctx::text,'UTF8')),'hex');
   if exists(select 1 from public.gold_ai_pilot_requests r where r.user_id=p_user_id and r.purpose='learner'
       and r.practical_context_hash=digest and r.state in ('reserved','completed','rejected','uncertain')) then return null; end if;
 end if;
 if (select count(*) from public.gold_ai_pilot_requests r where r.user_id=p_user_id
   and (r.created_at at time zone 'Europe/Madrid')::date=(now() at time zone 'Europe/Madrid')::date)>=c.daily_limit then return null; end if;
 select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) into spent from public.gold_ai_pilot_requests;
 if spent+650000>c.budget_microusd then return null; end if;
 insert into public.gold_ai_pilot_requests(user_id,attempt_id,question_id,question_revision,version_id,practical_context_hash)
 values(p_user_id,p_attempt_id,p_question_id,p_question_revision,p_version_id,digest) returning id into result_id;
 return result_id;
end $$;


create or replace function public.gold_ai_tutor_resolve(p_user_id uuid,p_session_id uuid,p_question_id bigint)
returns uuid language sql stable security invoker set search_path='' as $$
 select case when count(*)=1 then (array_agg(e.id))[1] else null end
 from app.question_attempt_events e
 where e.user_id=p_user_id and e.session_id=p_session_id and e.question_id=p_question_id::text
 and e.curriculum='gv_adm_c1_2026'
 and public.gold_ai_pilot_context(p_user_id,e.id) is not null
$$;


create or replace function public.gold_ai_tutor_create(p_user_id uuid,p_attempt_id uuid,p_lesson jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare req public.gold_ai_pilot_requests%rowtype; pair public.gold_ai_review_pairs%rowtype;
        cid uuid; ctx jsonb;
begin
 if not public.gold_ai_pilot_authorized(p_user_id) then return null; end if;
 select * into req from public.gold_ai_pilot_requests r where r.user_id=p_user_id
   and r.attempt_id=p_attempt_id and r.purpose='learner' and r.state='completed' for update;
 if not found then return null; end if;
 ctx:=public.gold_ai_pilot_context(p_user_id,p_attempt_id);
 if ctx is null or ctx->>'questionRevision' is null
   or (ctx->>'questionRevision')::timestamptz is distinct from req.question_revision
   or ctx->>'versionId' is distinct from req.version_id::text
   or ctx->>'questionId' is distinct from req.question_id::text
   or p_lesson->>'status' is distinct from 'ok'
   or p_lesson#>>'{source,versionId}' is distinct from req.version_id::text
   or p_lesson#>>'{source,lawReference}' is distinct from ctx->>'lawReference'
   or nullif(p_lesson#>>'{source,quote}','') is null
   or position((p_lesson#>>'{source,quote}') in (ctx->>'excerpt'))=0
   or octet_length(p_lesson::text)>10000 then return null; end if;
 if ctx->>'sourceKind'='expansion' then
   if req.practical_context_hash is distinct from encode(sha256(convert_to(ctx::text,'UTF8')),'hex') then return null;end if;
   update public.gold_ai_pilot_requests set practical_lesson=p_lesson
     where id=req.id and practical_lesson is null;
   return req.id;
 end if;
 select * into pair from public.gold_ai_current_pair(req.question_id) p
   where p.question_revision=req.question_revision and p.version_id=req.version_id;
 if not found then return null;end if;
 insert into public.gold_ai_cycles(request_id,user_id,source_question_id,source_revision,version_id,
   transfer_id,transfer_revision,retention_id,retention_revision,lesson)
 values(req.id,p_user_id,req.question_id,req.question_revision,req.version_id,
   pair.transfer_id,pair.transfer_revision,pair.retention_id,pair.retention_revision,p_lesson)
 on conflict(request_id) do nothing returning id into cid;
 if cid is null then select c.id into cid from public.gold_ai_cycles c where c.request_id=req.id and c.user_id=p_user_id; end if;
 return cid;
end $$;


-- Repeat the same mistake with identical material: reuse only this learner's
-- saved explanation. Do not copy unreviewed output between accounts or invent
-- a review pair when none was reviewed. A failed paid context stays blocked.
create or replace function public.gold_ai_tutor_state(p_user_id uuid,p_attempt_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 with current_context as (
 select public.gold_ai_pilot_context(p_user_id,p_attempt_id) as ctx
 ), identified as (
 select ctx,case when ctx->>'sourceKind'='expansion' then encode(sha256(convert_to(ctx::text,'UTF8')),'hex') else null end as digest from current_context
 ), existing as (
 select r.* from public.gold_ai_pilot_requests r where r.user_id=p_user_id and r.attempt_id=p_attempt_id and r.purpose='learner'
 ), prior as (
 select r.id,r.practical_lesson,r.state from public.gold_ai_pilot_requests r cross join identified i
 where r.user_id=p_user_id and r.purpose='learner' and r.practical_context_hash=i.digest and r.state<>'cancelled'
 order by case when r.state='completed' and r.practical_lesson is not null then 0 else 1 end,r.created_at desc limit 1
 )
 select case
 when c.id is not null and public.gold_ai_cycle_valid(p_user_id,c.id) then
 jsonb_build_object('status','lesson','cycleId',c.id,'lesson',c.lesson,
 'stage',case when c.retention_answered_at is not null then 'finished' when c.transfer_answered_at is not null then 'scheduled'
 when c.started_at is not null then 'practice' else 'learn' end,'dueAt',c.retention_due_at)
 when i.ctx is not null and p.state='completed' and p.practical_lesson is not null then
 jsonb_build_object('status','lesson','cycleId',p.id,'lesson',p.practical_lesson,'stage','practical','dueAt',null)
 when e.id is not null or p.id is not null then jsonb_build_object('status','unavailable')
 when i.ctx is not null then jsonb_build_object('status','available')
 else jsonb_build_object('status','unavailable') end
 from identified i left join existing e on true
 left join public.gold_ai_cycles c on c.request_id=e.id and c.user_id=p_user_id
 left join prior p on true
$$;

revoke all on function public.gold_ai_c1_mapped_source(bigint),public.gold_ai_current_source(bigint),
 public.gold_ai_admin_coverage(uuid),public.gold_ai_admin_set_expansion(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_c1_mapped_source(bigint),public.gold_ai_current_source(bigint),
 public.gold_ai_admin_coverage(uuid),public.gold_ai_admin_set_expansion(uuid,boolean) to service_role;
commit;
