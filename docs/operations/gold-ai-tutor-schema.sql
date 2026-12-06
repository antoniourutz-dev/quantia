-- GOLD AI 0.3. REVIEW/STAGING ONLY. Run AFTER gold-ai-pilot-schema.sql in
-- an isolated database, not as a production migration. Keep the global gate off.
begin;
create table public.gold_ai_review_pairs (
  question_id bigint primary key references public.preguntas(id) on delete cascade,
  question_revision timestamptz not null,
  version_id uuid not null references public.study_document_versions(id) on delete restrict,
  concept text not null check(length(concept) between 1 and 150),
  transfer_id bigint not null references public.preguntas(id) on delete restrict,
  transfer_revision timestamptz not null,
  retention_id bigint not null references public.preguntas(id) on delete restrict,
  retention_revision timestamptz not null,
  reviewed_by uuid not null,
  reviewed_at timestamptz not null,
  approved boolean not null default false,
  check(question_id<>transfer_id and question_id<>retention_id and transfer_id<>retention_id)
);
create table public.gold_ai_cycles (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.gold_ai_pilot_requests(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_question_id bigint not null,
  source_revision timestamptz not null,
  version_id uuid not null,
  transfer_id bigint not null,
  transfer_revision timestamptz not null,
  retention_id bigint not null,
  retention_revision timestamptz not null,
  lesson jsonb not null check(jsonb_typeof(lesson)='object' and octet_length(lesson::text)<=10000),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  transfer_opened_at timestamptz,
  transfer_previous_exposure boolean,
  retention_opened_at timestamptz,
  retention_previous_exposure boolean,
  transfer_answered_at timestamptz,
  transfer_selected text check(transfer_selected in ('a','b','c','d')),
  transfer_correct boolean,
  retention_due_at timestamptz,
  retention_answered_at timestamptz,
  retention_selected text check(retention_selected in ('a','b','c','d')),
  retention_correct boolean,
  check(source_question_id<>transfer_id and source_question_id<>retention_id and transfer_id<>retention_id)
);
create index gold_ai_cycles_user_due on public.gold_ai_cycles(user_id,retention_due_at);
alter table public.gold_ai_review_pairs enable row level security;
alter table public.gold_ai_cycles enable row level security;
revoke all on public.gold_ai_review_pairs,public.gold_ai_cycles from public,anon,authenticated,service_role;
grant select,insert,update on public.gold_ai_review_pairs,public.gold_ai_cycles to service_role;

-- Explicit editorial pairing is intentional: same topic is not sufficient
-- evidence of transfer. No dynamic question generation or unaudited links.
create function public.gold_ai_current_pair(p_question_id bigint)
returns setof public.gold_ai_review_pairs
language sql stable security invoker set search_path='' as $$
 select p.* from public.gold_ai_review_pairs p
 join public.gold_ai_source_links l on l.question_id=p.question_id
   and l.question_revision=p.question_revision and l.version_id=p.version_id and l.approved
 join public.study_document_versions v on v.id=p.version_id and v.status='published'
 join public.study_documents d on d.id=v.document_id and d.kind='manual'
 join public.study_topics t on t.id=d.topic_id and t.status='published' and t.curriculum_key='gv_adm_c1_2026'
 join public.oppositions o on o.id=t.opposition_id and o.slug='gv-administrativo-c1-2026' and o.is_active
 join public.preguntas q on q.id=p.question_id and q.updated_at=p.question_revision
 join public.preguntas a on a.id=p.transfer_id and a.updated_at=p.transfer_revision
 join public.preguntas b on b.id=p.retention_id and b.updated_at=p.retention_revision
 where p.question_id=p_question_id and p.approved
 and position(l.excerpt in v.body_md)>0
 and q.study_topic_id=t.id and a.study_topic_id=t.id and b.study_topic_id=t.id
 and q.opposition_id=o.id and a.opposition_id=o.id and b.opposition_id=o.id
 and q.curriculum_key='gv_adm_c1_2026' and a.curriculum_key=q.curriculum_key and b.curriculum_key=q.curriculum_key
 and q.question_origin='own' and a.question_origin='own' and b.question_origin='own'
 and q.audit_status='approved' and a.audit_status='approved' and b.audit_status='approved'
 and q.private_owner_user_id is null and a.private_owner_user_id is null and b.private_owner_user_id is null
 and lower(trim(q.respuesta_correcta)) in ('a','b','c','d')
 and lower(trim(a.respuesta_correcta)) in ('a','b','c','d')
 and lower(trim(b.respuesta_correcta)) in ('a','b','c','d')
 and length(trim(a.pregunta))>0 and length(trim(b.pregunta))>0
 and lower(trim(q.pregunta))<>lower(trim(a.pregunta))
 and lower(trim(q.pregunta))<>lower(trim(b.pregunta))
 and lower(trim(a.pregunta))<>lower(trim(b.pregunta))
 and coalesce(nullif(trim(a.opcion_a),''),null) is not null and nullif(trim(a.opcion_b),'') is not null
 and nullif(trim(a.opcion_c),'') is not null and nullif(trim(a.opcion_d),'') is not null
 and nullif(trim(b.opcion_a),'') is not null and nullif(trim(b.opcion_b),'') is not null
 and nullif(trim(b.opcion_c),'') is not null and nullif(trim(b.opcion_d),'') is not null
$$;

-- Resolve the stored attempt from the identifiers that the actual correction UI
-- already has. Ambiguous or unsynced attempts are unavailable, never synthesized.
create function public.gold_ai_tutor_resolve(p_user_id uuid,p_session_id uuid,p_question_id bigint)
returns uuid language sql stable security invoker set search_path='' as $$
 select case when count(*)=1 then (array_agg(e.id))[1] else null end
 from app.question_attempt_events e
 where e.user_id=p_user_id and e.session_id=p_session_id and e.question_id=p_question_id::text
 and e.curriculum='gv_adm_c1_2026'
 and public.gold_ai_pilot_context(p_user_id,e.id) is not null
 and exists(select 1 from public.gold_ai_current_pair(p_question_id))
$$;

create function public.gold_ai_cycle_valid(p_user_id uuid,p_cycle_id uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select public.gold_ai_pilot_authorized(p_user_id) and exists(
   select 1 from public.gold_ai_cycles c
   join lateral public.gold_ai_current_pair(c.source_question_id) p
     on p.question_revision=c.source_revision and p.version_id=c.version_id
     and p.transfer_id=c.transfer_id and p.transfer_revision=c.transfer_revision
     and p.retention_id=c.retention_id and p.retention_revision=c.retention_revision
   join public.gold_ai_pilot_requests r on r.id=c.request_id and r.user_id=p_user_id and r.state='completed'
   where c.id=p_cycle_id and c.user_id=p_user_id
 )
$$;

-- One lesson per billed attempt. Store only the supplemental tutor output and
-- references; do not save user free text, API keys, or duplicate the full manual.
create function public.gold_ai_tutor_create(p_user_id uuid,p_attempt_id uuid,p_lesson jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare req public.gold_ai_pilot_requests%rowtype; pair public.gold_ai_review_pairs%rowtype;
        cid uuid; ctx jsonb;
begin
 if not public.gold_ai_pilot_authorized(p_user_id) then return null; end if;
 select * into req from public.gold_ai_pilot_requests r where r.user_id=p_user_id
   and r.attempt_id=p_attempt_id and r.state='completed' for update;
 if not found then return null; end if;
 select * into pair from public.gold_ai_current_pair(req.question_id) p
   where p.question_revision=req.question_revision and p.version_id=req.version_id;
 if not found then return null; end if;
 ctx:=public.gold_ai_pilot_context(p_user_id,p_attempt_id);
 if ctx is null or ctx->>'questionRevision' is null
   or (ctx->>'questionRevision')::timestamptz is distinct from req.question_revision
   or p_lesson->>'status' is distinct from 'ok'
   or p_lesson#>>'{source,versionId}' is distinct from req.version_id::text
   or p_lesson#>>'{source,lawReference}' is distinct from ctx->>'lawReference'
   or nullif(p_lesson#>>'{source,quote}','') is null
   or position((p_lesson#>>'{source,quote}') in (ctx->>'excerpt'))=0
   or octet_length(p_lesson::text)>10000 then return null; end if;
 insert into public.gold_ai_cycles(request_id,user_id,source_question_id,source_revision,version_id,
   transfer_id,transfer_revision,retention_id,retention_revision,lesson)
 values(req.id,p_user_id,req.question_id,req.question_revision,req.version_id,
   pair.transfer_id,pair.transfer_revision,pair.retention_id,pair.retention_revision,p_lesson)
 on conflict(request_id) do nothing returning id into cid;
 if cid is null then select c.id into cid from public.gold_ai_cycles c where c.request_id=req.id and c.user_id=p_user_id; end if;
 return cid;
end $$;

create function public.gold_ai_tutor_state(p_user_id uuid,p_attempt_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select case
   when c.id is not null and public.gold_ai_cycle_valid(p_user_id,c.id) then
     jsonb_build_object('status','lesson','cycleId',c.id,'lesson',c.lesson,
       'stage',case when c.retention_answered_at is not null then 'finished'
         when c.transfer_answered_at is not null then 'scheduled'
         when c.started_at is not null then 'practice' else 'learn' end,
       'dueAt',c.retention_due_at)
   when r.id is not null then jsonb_build_object('status','unavailable')
   when public.gold_ai_pilot_context(p_user_id,p_attempt_id) is not null then jsonb_build_object('status','available')
   else jsonb_build_object('status','unavailable') end
 from (select 1) x
 left join public.gold_ai_pilot_requests r on r.attempt_id=p_attempt_id and r.user_id=p_user_id
 left join public.gold_ai_cycles c on c.request_id=r.id and c.user_id=p_user_id
$$;

-- An assessment is separate from the official test score. The answer key is
-- never returned by this RPC. A logged prior exposure is labelled, not called novel.
create function public.gold_ai_review_next(p_user_id uuid,p_cycle_id uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_cycles%rowtype; q public.preguntas%rowtype;
        phase text; target_id bigint; exposure boolean;
begin
 select * into c from public.gold_ai_cycles z
 where z.user_id=p_user_id and (p_cycle_id is null or z.id=p_cycle_id)
   and z.started_at is not null and z.retention_answered_at is null
   and (z.transfer_answered_at is null or z.retention_due_at<=now())
   and public.gold_ai_cycle_valid(p_user_id,z.id)
 order by case when z.transfer_answered_at is not null then 0 else 1 end,
   coalesce(z.retention_due_at,z.started_at),z.id limit 1 for update;
 if not found then return jsonb_build_object('status','none'); end if;
 if c.transfer_answered_at is null then phase:='transfer'; target_id:=c.transfer_id;
 else phase:='retention'; target_id:=c.retention_id; end if;
 select * into q from public.preguntas where id=target_id
   and updated_at=(case when phase='transfer' then c.transfer_revision else c.retention_revision end);
 if not found or not public.gold_ai_cycle_valid(p_user_id,c.id) then return jsonb_build_object('status','unavailable'); end if;
 -- Snapshot logged exposure on first presentation. Reopening the dialog does
 -- not rewrite this flag, and prior appearances in other cycles count as exposure.
 exposure:=exists(select 1 from app.question_attempt_events a where a.user_id=p_user_id
       and a.curriculum='gv_adm_c1_2026' and a.question_id=q.id::text)
       or exists(select 1 from public.user_question_activity a where a.user_id=p_user_id
       and a.curriculum='gv_adm_c1_2026' and a.question_id=q.id::text)
       or exists(select 1 from public.gold_ai_cycles other where other.user_id=p_user_id
       and other.id<>c.id and ((other.transfer_id=q.id and other.transfer_opened_at is not null)
         or (other.retention_id=q.id and other.retention_opened_at is not null)));
 if phase='transfer' then
   if c.transfer_opened_at is null then
     update public.gold_ai_cycles set transfer_opened_at=now(),transfer_previous_exposure=exposure where id=c.id;
   else exposure:=c.transfer_previous_exposure; end if;
 else
   if c.retention_opened_at is null then
     update public.gold_ai_cycles set retention_opened_at=now(),retention_previous_exposure=exposure where id=c.id;
   else exposure:=c.retention_previous_exposure; end if;
 end if;
 return jsonb_build_object('status','question','cycleId',c.id,'phase',phase,'text',q.pregunta,
   'options',jsonb_build_array(jsonb_build_object('id','a','text',q.opcion_a),
     jsonb_build_object('id','b','text',q.opcion_b),jsonb_build_object('id','c','text',q.opcion_c),
     jsonb_build_object('id','d','text',q.opcion_d)),
   'previousExposure',coalesce(exposure,true));
end $$;

create function public.gold_ai_review_begin(p_user_id uuid,p_cycle_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not public.gold_ai_cycle_valid(p_user_id,p_cycle_id) then return jsonb_build_object('status','unavailable'); end if;
 update public.gold_ai_cycles set started_at=coalesce(started_at,now())
 where id=p_cycle_id and user_id=p_user_id;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 return public.gold_ai_review_next(p_user_id,p_cycle_id);
end $$;

create function public.gold_ai_review_answer(p_user_id uuid,p_cycle_id uuid,p_phase text,p_selected text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.gold_ai_cycles%rowtype; q public.preguntas%rowtype; is_right boolean; due timestamptz;
begin
 if p_selected is null or p_selected not in ('a','b','c','d') or p_phase is null
    or p_phase not in ('transfer','retention') then return jsonb_build_object('status','unavailable'); end if;
 select * into c from public.gold_ai_cycles where id=p_cycle_id and user_id=p_user_id for update;
 if not found or c.started_at is null or not public.gold_ai_cycle_valid(p_user_id,p_cycle_id) then
   return jsonb_build_object('status','unavailable'); end if;
 if p_phase='transfer' then
   if c.transfer_opened_at is null or c.transfer_answered_at is not null then return jsonb_build_object('status','unavailable'); end if;
   select * into q from public.preguntas where id=c.transfer_id and updated_at=c.transfer_revision;
 else
   if c.transfer_answered_at is null or c.retention_due_at is null or c.retention_due_at>now()
      or c.retention_opened_at is null or c.retention_answered_at is not null then return jsonb_build_object('status','unavailable'); end if;
   select * into q from public.preguntas where id=c.retention_id and updated_at=c.retention_revision;
 end if;
 if not found or lower(trim(q.respuesta_correcta)) not in ('a','b','c','d') then
   return jsonb_build_object('status','unavailable'); end if;
 is_right:=lower(trim(q.respuesta_correcta))=p_selected;
 if p_phase='transfer' then
   -- Failed immediate checks need more practice, not a mastery claim.
   -- The same independent seven-day measurement window applies to both outcomes.
   due:=now()+interval '7 days';
   update public.gold_ai_cycles set transfer_answered_at=now(),transfer_selected=p_selected,
     transfer_correct=is_right,retention_due_at=due where id=c.id;
 else
   update public.gold_ai_cycles set retention_answered_at=now(),retention_selected=p_selected,
     retention_correct=is_right where id=c.id;
   due:=null;
 end if;
 return jsonb_build_object('status','graded','phase',p_phase,'correct',is_right,'dueAt',due,
   'correctOption',lower(trim(q.respuesta_correcta)),
   'explanation',coalesce(nullif(trim(q.explicacion_editorial),''),q.explicacion),
   'lawReference',q.ley_referencia);
end $$;

revoke all on function public.gold_ai_current_pair(bigint),public.gold_ai_tutor_resolve(uuid,uuid,bigint),
 public.gold_ai_cycle_valid(uuid,uuid),public.gold_ai_tutor_create(uuid,uuid,jsonb),
 public.gold_ai_tutor_state(uuid,uuid),public.gold_ai_review_next(uuid,uuid),
 public.gold_ai_review_begin(uuid,uuid),public.gold_ai_review_answer(uuid,uuid,text,text)
 from public,anon,authenticated,service_role;
grant execute on function public.gold_ai_current_pair(bigint),public.gold_ai_tutor_resolve(uuid,uuid,bigint),
 public.gold_ai_cycle_valid(uuid,uuid),public.gold_ai_tutor_create(uuid,uuid,jsonb),
 public.gold_ai_tutor_state(uuid,uuid),public.gold_ai_review_next(uuid,uuid),
 public.gold_ai_review_begin(uuid,uuid),public.gold_ai_review_answer(uuid,uuid,text,text)
 to service_role;
commit;
