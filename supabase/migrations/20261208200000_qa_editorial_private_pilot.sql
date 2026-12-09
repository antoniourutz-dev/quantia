-- Staged migration. Run transactionally only after staging/RLS acceptance.
-- Move editorial metadata out of the student-visible question relation.
create table app.qa_editorial_content (
 question_id bigint primary key references public.preguntas(id) on delete restrict,
 content jsonb not null check(jsonb_typeof(content)='object')
);
alter table app.qa_editorial_content enable row level security;
revoke all on app.qa_editorial_content from public,anon,authenticated;
insert into app.qa_editorial_content(question_id,content)
select id,audit_metadata->'qa_aleatoriedad_004' from public.preguntas
where curriculum_key='gv_adm_c1_2026' and audit_metadata ? 'qa_aleatoriedad_004';
do $$
begin
 if exists(select 1 from public.preguntas q where q.curriculum_key='gv_adm_c1_2026' and q.audit_metadata ? 'qa_aleatoriedad_004'
 and not exists(select 1 from app.qa_editorial_content e where e.question_id=q.id and e.content=q.audit_metadata->'qa_aleatoriedad_004'))
 then raise exception 'Editorial migration copy mismatch'; end if;
end $$;
update public.preguntas set audit_metadata=audit_metadata-'qa_aleatoriedad_004'
where curriculum_key='gv_adm_c1_2026' and audit_metadata ? 'qa_aleatoriedad_004';

-- Per-user grants; empty by default. Access also requires C1 opposition scope.
create table app.qa_editorial_pilot_users(user_id uuid primary key references auth.users(id) on delete cascade);
alter table app.qa_editorial_pilot_users enable row level security;
revoke all on app.qa_editorial_pilot_users from public,anon,authenticated;

create function public.qa_editorial_published(p_ids bigint[]) returns setof jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',q.id,'pregunta',q.pregunta,'opcion_a',q.opcion_a,'opcion_b',q.opcion_b,
 'opcion_c',q.opcion_c,'opcion_d',q.opcion_d,'respuesta_correcta',q.respuesta_correcta,
 'explicacion',q.explicacion,'explicacion_editorial',q.explicacion_editorial,'curriculum_key',q.curriculum_key,
 'audit_status',q.audit_status,'question_origin',q.question_origin,'private_owner_user_id',q.private_owner_user_id,
 'qa_explanation',jsonb_build_object(
 'status','approved','canonical_revision_md5',e.content->'canonical_revision_md5',
 'approval',jsonb_build_object('approved_by','editorial','approved_at',e.content->'approval'->'approved_at',
 'canonical_revision_md5',e.content->'approval'->'canonical_revision_md5',
 'canonical_snapshot',e.content->'approval'->'canonical_snapshot','editorial_snapshot',e.content->'approval'->'editorial_snapshot'),
 'explanation_neutral',e.content->'explanation_neutral',
 'conceptual_clarification',e.content->'conceptual_clarification','practical_example',e.content->'practical_example',
 'diagram',e.content->'diagram','calculation',e.content->'calculation','source_reference',e.content->'source_reference',
 'source_urls',e.content->'source_urls','source_url',e.content->'source_url'))
 from public.preguntas q join app.qa_editorial_content e on e.question_id=q.id
 where auth.uid() is not null and cardinality(p_ids) between 1 and 100
 and q.id=any(p_ids) and q.curriculum_key='gv_adm_c1_2026'
 and q.audit_status='approved' and q.question_origin in ('own','academy') and q.private_owner_user_id is null
 and q.opposition_id in (select public.student_allowed_opposition_ids())
 and exists(select 1 from app.qa_editorial_pilot_users p where p.user_id=auth.uid())
 and e.content->>'status'='approved'
 and nullif(e.content->'approval'->>'approved_by','') is not null
 and e.content->'approval'->>'canonical_revision_md5'=e.content->>'canonical_revision_md5'
 and e.content->'approval'->'editorial_snapshot'=jsonb_build_object(
 'explanation_neutral',e.content->'explanation_neutral','conceptual_clarification',e.content->'conceptual_clarification',
 'practical_example',e.content->'practical_example','diagram',e.content->'diagram','calculation',e.content->'calculation',
 'source_reference',e.content->'source_reference','source_urls',e.content->'source_urls','source_url',e.content->'source_url')
 and e.content->'approval'->'canonical_snapshot'=jsonb_build_array(q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d,q.respuesta_correcta,q.explicacion,q.explicacion_editorial)
 and e.content->>'canonical_revision_md5'=md5(jsonb_build_array(q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d,q.respuesta_correcta,q.explicacion,q.explicacion_editorial)::text)
$$;
revoke all on function public.qa_editorial_published(bigint[]) from public,anon,authenticated;
grant execute on function public.qa_editorial_published(bigint[]) to authenticated;

-- Owner-only editorial review, separate from canonical question fields.
create or replace function public.qa_editorial_review_list(p_after bigint default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.gold_ai_admin_owner(auth.uid()) then
   raise exception 'Forbidden' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(r order by (r->>'id')::bigint) from (
   select jsonb_build_object('id',q.id::text,'statement',q.pregunta,
     'options',jsonb_build_array(q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d),
     'correct',q.respuesta_correcta,'original',q.explicacion,'originalEditorial',q.explicacion_editorial,
     'content',e.content,
     'revision',md5(jsonb_build_array(q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d,
       q.respuesta_correcta,q.explicacion,q.explicacion_editorial,e.content)::text)) r
   from public.preguntas q join app.qa_editorial_content e on e.question_id=q.id where q.id>p_after and q.curriculum_key='gv_adm_c1_2026'
   and q.audit_status='approved' and q.question_origin in ('own','academy') and q.private_owner_user_id is null
    order by q.id limit 20
 ) x),'[]'::jsonb);
end $$;
create or replace function public.qa_editorial_review_decide(p_id bigint,p_revision text,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare q public.preguntas%rowtype; c jsonb; canon jsonb; rev text; editorial jsonb; old_approval jsonb;
begin
 if auth.uid() is null or not public.gold_ai_admin_owner(auth.uid()) then
   raise exception 'Forbidden' using errcode='42501';
 end if;
 select * into q from public.preguntas where id=p_id and curriculum_key='gv_adm_c1_2026'
 and audit_status='approved' and question_origin in ('own','academy') and private_owner_user_id is null
 for update;
 if not found then return false; end if;
 select content into c from app.qa_editorial_content where question_id=p_id for update;
 if not found then return false; end if;
 canon:=jsonb_build_array(q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d,q.respuesta_correcta,q.explicacion,q.explicacion_editorial);
 if p_revision is distinct from md5((canon||jsonb_build_array(c))::text) then return false; end if;
 old_approval:=c->'approval';
 if p_action='approve' and c->>'status' in ('draft_pending_editorial','withdrawn') then
   if nullif(trim(c->>'explanation_neutral'),'') is null or nullif(trim(c->>'source_reference'),'') is null
      or (c->>'original_explanation') is distinct from q.explicacion
      or (c->>'original_editorial_explanation') is distinct from q.explicacion_editorial then return false; end if;
   rev:=md5(canon::text);
   editorial:=jsonb_build_object('explanation_neutral',c->'explanation_neutral','conceptual_clarification',c->'conceptual_clarification',
   'practical_example',c->'practical_example','diagram',c->'diagram','calculation',c->'calculation',
   'source_reference',c->'source_reference','source_urls',c->'source_urls','source_url',c->'source_url');
   c:=c||jsonb_build_object('status','approved','canonical_revision_md5',rev,'approval',
   jsonb_build_object('approved_by',auth.uid()::text,'approved_at',now(),'review_kind','owner_review',
   'canonical_revision_md5',rev,'canonical_snapshot',canon,'editorial_snapshot',editorial));
 elsif p_action='withdraw' and c->>'status'='approved' then
   c:=c||jsonb_build_object('status','withdrawn','withdrawal',jsonb_build_object('by',auth.uid(),'at',now()));
 else return false;
 end if;
 c:=c||jsonb_build_object('review_history',coalesce(c->'review_history','[]'::jsonb)||
 jsonb_build_array(jsonb_build_object('action',p_action,'by',auth.uid(),'at',now(),'prior_approval',old_approval)));
 update app.qa_editorial_content set content=c where question_id=p_id;
 return true;
end $$;
revoke all on function public.qa_editorial_review_list(bigint),public.qa_editorial_review_decide(bigint,text,text) from public,anon,authenticated;
grant execute on function public.qa_editorial_review_list(bigint),public.qa_editorial_review_decide(bigint,text,text) to authenticated;

-- Both the client and the isolated sync endpoint use this same authenticated gate.
-- No question data or user identities are returned.
create function public.qa_editorial_pilot_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
 and exists(select 1 from app.qa_editorial_pilot_users p where p.user_id=auth.uid())
 and exists(select 1 from public.preguntas q
   where q.curriculum_key='gv_adm_c1_2026'
   and q.opposition_id in (select public.student_allowed_opposition_ids()))
$$;
revoke all on function public.qa_editorial_pilot_enabled() from public,anon,authenticated;
grant execute on function public.qa_editorial_pilot_enabled() to authenticated;
