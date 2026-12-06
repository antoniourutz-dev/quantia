-- Owner-reviewed activation; no student grants or runtime switch are enabled here.
begin;
alter table public.gold_ai_source_links alter column reviewed_at drop not null, alter column reviewed_by drop not null,
 add constraint gold_ai_source_review_required check(not approved or (reviewed_at is not null and reviewed_by is not null));
alter table public.gold_ai_review_pairs alter column reviewed_at drop not null, alter column reviewed_by drop not null,
 add constraint gold_ai_pair_review_required check(not approved or (reviewed_at is not null and reviewed_by is not null));
alter table public.gold_ai_pilot_requests add column purpose text not null default 'learner' check(purpose in ('learner','validation')),
 add column validation_context_hash text,
 add column validation_lesson jsonb check(validation_lesson is null or (purpose='validation' and jsonb_typeof(validation_lesson)='object' and octet_length(validation_lesson::text)<=10000));
create function public.gold_ai_admin_owner(p_actor uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.admin_users a join app.user_roles r on r.user_id=a.user_id and r.role='admin' where a.user_id=p_actor)
$$;
-- An owner can preview only candidates already staged by the editorial workflow.
-- This context is not connected to any learner or fabricated practice attempt.
create function public.gold_ai_admin_context(p_actor uuid,p_question_id bigint) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('questionId',q.id::text,'questionRevision',q.updated_at,'versionId',v.id::text,
 'sourceLabel',t.title||' · Manual v'||v.version,'lawReference',q.ley_referencia,'excerpt',l.excerpt,
 'statement',q.pregunta,'options',jsonb_build_object('a',q.opcion_a,'b',q.opcion_b,'c',q.opcion_c,'d',q.opcion_d),
 'correct',lower(trim(q.respuesta_correcta)),
 'selected',case when lower(trim(q.respuesta_correcta))='a' then 'b' else 'a' end,
 'explanation',coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion))
 from public.gold_ai_source_links l
 join public.gold_ai_review_pairs p on p.question_id=l.question_id and p.question_revision=l.question_revision and p.version_id=l.version_id
 join public.preguntas q on q.id=l.question_id and q.updated_at=l.question_revision
 join public.preguntas a on a.id=p.transfer_id and a.updated_at=p.transfer_revision
 join public.preguntas b on b.id=p.retention_id and b.updated_at=p.retention_revision
 join public.study_document_versions v on v.id=l.version_id and v.status='published'
 join public.study_documents d on d.id=v.document_id and d.kind='manual'
 join public.study_topics t on t.id=d.topic_id and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 join public.oppositions o on o.id=t.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 where public.gold_ai_admin_owner(p_actor) and q.id=p_question_id
 and q.study_topic_id=t.id and a.study_topic_id=t.id and b.study_topic_id=t.id
 and q.opposition_id=o.id and a.opposition_id=o.id and b.opposition_id=o.id
 and q.curriculum_key=t.curriculum_key and a.curriculum_key=q.curriculum_key and b.curriculum_key=q.curriculum_key
 and q.question_origin='own' and a.question_origin='own' and b.question_origin='own'
 and q.audit_status='approved' and a.audit_status='approved' and b.audit_status='approved'
 and q.private_owner_user_id is null and a.private_owner_user_id is null and b.private_owner_user_id is null
 and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
 and lower(trim(a.respuesta_correcta)) in ('a','b','c','d') and lower(trim(b.respuesta_correcta)) in ('a','b','c','d')
 and position(l.excerpt in v.body_md)>0 and nullif(trim(q.ley_referencia),'') is not null
$$;
create function public.gold_ai_admin_status(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with candidates as (
 select l.question_id,public.gold_ai_admin_context(p_actor,l.question_id) ctx,l.approved and p.approved approved,
 p.transfer_id,p.retention_id from public.gold_ai_source_links l join public.gold_ai_review_pairs p on p.question_id=l.question_id
 ), rows as (
 select c.*,r.state,r.validation_lesson,r.charged_microusd,
 (select count(*) from public.gold_ai_pilot_requests all_r where all_r.purpose='validation' and all_r.question_id=c.question_id) attempts
 from candidates c left join lateral (
 select x.* from public.gold_ai_pilot_requests x where x.purpose='validation' and x.question_id=c.question_id
 and x.validation_context_hash=encode(sha256(convert_to(c.ctx::text,'UTF8')),'hex')
 order by x.created_at desc,x.id desc limit 1
 ) r on true
 )
 select case when not public.gold_ai_admin_owner(p_actor) then null else jsonb_build_object(
 'engineEnabled',(select enabled from public.gold_ai_pilot_control where singleton),
 'budget',(select budget_microusd from public.gold_ai_pilot_control where singleton),
 'spent',(select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) from public.gold_ai_pilot_requests),
 'grantCount',(select count(*) from public.kuantia_feature_grants where feature_key='gold_ai' and enabled),
 'candidates',coalesce((select jsonb_agg(jsonb_build_object('id',question_id::text,'context',ctx,'approved',approved,
 'transferId',transfer_id::text,'retentionId',retention_id::text,
 'state',coalesce(state,'not_tested'),'lesson',validation_lesson,'charged',charged_microusd,'attempts',attempts) order by question_id) from rows),'[]'::jsonb)) end
$$;
create function public.gold_ai_admin_reserve(p_actor uuid,p_question_id bigint,p_revision timestamptz,p_version uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_pilot_control%rowtype; ctx jsonb; digest text; spent bigint; result_id uuid;
begin
 if not public.gold_ai_admin_owner(p_actor) then return null;end if;
 select * into c from public.gold_ai_pilot_control where singleton for update;
 if not found or c.enabled then return null;end if;
 ctx:=public.gold_ai_admin_context(p_actor,p_question_id);
 if ctx is null or (ctx->>'questionRevision')::timestamptz is distinct from p_revision or ctx->>'versionId' is distinct from p_version::text then return null;end if;
 digest:=encode(sha256(convert_to(ctx::text,'UTF8')),'hex');
 if exists(select 1 from public.gold_ai_pilot_requests r where r.purpose='validation' and r.question_id=p_question_id and
   (r.state='reserved' or (r.state='completed' and r.validation_context_hash=digest))) then return null;end if;
 if (select count(*) from public.gold_ai_pilot_requests r where r.purpose='validation' and r.question_id=p_question_id)>=2 then return null;end if;
 select coalesce(sum(coalesce(charged_microusd,reserved_microusd)),0) into spent from public.gold_ai_pilot_requests;
 if spent+650000>c.budget_microusd then return null;end if;
 insert into public.gold_ai_pilot_requests(user_id,attempt_id,question_id,question_revision,version_id,purpose,validation_context_hash)
 values(p_actor,gen_random_uuid(),p_question_id,p_revision,p_version,'validation',digest) returning id into result_id;
 return result_id;
end $$;
create function public.gold_ai_admin_save(p_actor uuid,p_request uuid,p_lesson jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare r public.gold_ai_pilot_requests%rowtype; ctx jsonb;
begin
 if not public.gold_ai_admin_owner(p_actor) then return false;end if;
 select * into r from public.gold_ai_pilot_requests where id=p_request and user_id=p_actor and purpose='validation' and state='completed' for update;
 if not found then return false;end if;
 ctx:=public.gold_ai_admin_context(p_actor,r.question_id);
 if ctx is null or r.validation_context_hash is distinct from encode(sha256(convert_to(ctx::text,'UTF8')),'hex')
 or p_lesson->>'status' is distinct from 'ok' or p_lesson#>>'{source,versionId}' is distinct from r.version_id::text
 or p_lesson#>>'{source,lawReference}' is distinct from ctx->>'lawReference'
 or nullif(p_lesson#>>'{source,quote}','') is null or position(p_lesson#>>'{source,quote}' in ctx->>'excerpt')=0
 or octet_length(p_lesson::text)>10000 then return false;end if;
 update public.gold_ai_pilot_requests set validation_lesson=p_lesson where id=p_request and validation_lesson is null;
 return found;
end $$;
-- Activation is a deliberate action by the authenticated owner, after reading
-- the generated samples. Record that real identity, never an invented reviewer.
create function public.gold_ai_admin_activate(p_actor uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare l public.gold_ai_source_links%rowtype; ctx jsonb; n integer:=0;
begin
 if not public.gold_ai_admin_owner(p_actor) then return false;end if;
 perform 1 from public.gold_ai_pilot_control where singleton for update;
 if not found then return false;end if;
 if (select count(*) from public.gold_ai_source_links)<>3 or (select count(*) from public.gold_ai_review_pairs)<>3 then return false;end if;
 if (select count(*) from public.kuantia_feature_grants where feature_key='gold_ai' and enabled)<>1 then return false;end if;
 if not exists(
 select 1 from public.kuantia_feature_grants g
 join public.kuantia_feature_grants h on h.user_id=g.user_id and h.feature_key='gold_learning' and h.enabled
 join public.kuantia_feature_flags f on f.feature_key=g.feature_key and f.enabled
 join public.kuantia_feature_flags f2 on f2.feature_key=h.feature_key and f2.enabled
 join public.oppositions o on o.id=f.opposition_id and o.id=f2.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.student_opposition_access a on a.user_id=g.user_id and a.opposition_id=o.id
 where g.feature_key='gold_ai' and g.enabled and not exists(select 1 from public.restricted_question_bank_access r where r.user_id=g.user_id)
 ) then return false;end if;
 for l in select * from public.gold_ai_source_links order by question_id for update loop
   ctx:=public.gold_ai_admin_context(p_actor,l.question_id);
   if ctx is null or not exists(select 1 from public.gold_ai_pilot_requests r where r.purpose='validation' and r.state='completed'
     and r.question_id=l.question_id and r.validation_context_hash=encode(sha256(convert_to(ctx::text,'UTF8')),'hex')
     and r.validation_lesson is not null) then return false;end if;
   n:=n+1;
 end loop;
 if n<>3 then return false;end if;
 update public.gold_ai_source_links set approved=true,reviewed_by=p_actor,reviewed_at=now();
 update public.gold_ai_review_pairs set approved=true,reviewed_by=p_actor,reviewed_at=now();
 if (select count(*) from public.gold_ai_source_links sl cross join lateral public.gold_ai_current_pair(sl.question_id))<>3 then
   raise exception 'Invalid approved pilot pairs';end if;
 update public.gold_ai_pilot_control set enabled=true where singleton;
 return found;
end $$;
create function public.gold_ai_admin_stop(p_actor uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not public.gold_ai_admin_owner(p_actor) then return false;end if;
 update public.gold_ai_pilot_control set enabled=false where singleton;
 return found;
end $$;
revoke all on function public.gold_ai_admin_owner(uuid),public.gold_ai_admin_context(uuid,bigint),
 public.gold_ai_admin_status(uuid),public.gold_ai_admin_reserve(uuid,bigint,timestamptz,uuid),
 public.gold_ai_admin_save(uuid,uuid,jsonb),public.gold_ai_admin_activate(uuid),public.gold_ai_admin_stop(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_admin_owner(uuid),public.gold_ai_admin_context(uuid,bigint),
 public.gold_ai_admin_status(uuid),public.gold_ai_admin_reserve(uuid,bigint,timestamptz,uuid),
 public.gold_ai_admin_save(uuid,uuid,jsonb),public.gold_ai_admin_activate(uuid),public.gold_ai_admin_stop(uuid)
 to service_role;
commit;
