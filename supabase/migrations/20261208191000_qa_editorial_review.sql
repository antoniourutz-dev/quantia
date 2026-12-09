-- Owner-only editorial review, separate from canonical question fields.
create function public.qa_editorial_review_list(p_after bigint default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.gold_ai_admin_owner(auth.uid()) then
   raise exception 'Forbidden' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(r order by (r->>'id')::bigint) from (
   select jsonb_build_object('id',q.id::text,'statement',q.pregunta,
     'options',jsonb_build_array(q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d),
     'correct',q.respuesta_correcta,'original',q.explicacion,'originalEditorial',q.explicacion_editorial,
     'content',q.audit_metadata->'qa_aleatoriedad_004',
     'revision',md5(jsonb_build_array(q.pregunta,q.opcion_a,q.opcion_b,q.opcion_c,q.opcion_d,
       q.respuesta_correcta,q.explicacion,q.explicacion_editorial,q.audit_metadata->'qa_aleatoriedad_004')::text)) r
   from public.preguntas q where q.id>p_after and q.curriculum_key='gv_adm_c1_2026'
   and q.audit_status='approved' and q.question_origin in ('own','academy') and q.private_owner_user_id is null
   and q.audit_metadata ? 'qa_aleatoriedad_004' order by q.id limit 20
 ) x),'[]'::jsonb);
end $$;
create function public.qa_editorial_review_decide(p_id bigint,p_revision text,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare q public.preguntas%rowtype; c jsonb; canon jsonb; rev text; editorial jsonb; old_approval jsonb;
begin
 if auth.uid() is null or not public.gold_ai_admin_owner(auth.uid()) then
   raise exception 'Forbidden' using errcode='42501';
 end if;
 select * into q from public.preguntas where id=p_id and curriculum_key='gv_adm_c1_2026'
 and audit_status='approved' and question_origin in ('own','academy') and private_owner_user_id is null
 and audit_metadata ? 'qa_aleatoriedad_004' for update;
 if not found then return false; end if;
 c:=q.audit_metadata->'qa_aleatoriedad_004';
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
 update public.preguntas set audit_metadata=jsonb_set(audit_metadata,'{qa_aleatoriedad_004}',c) where id=p_id;
 return true;
end $$;
revoke all on function public.qa_editorial_review_list(bigint),public.qa_editorial_review_decide(bigint,text,text) from public,anon,authenticated;
grant execute on function public.qa_editorial_review_list(bigint),public.qa_editorial_review_decide(bigint,text,text) to authenticated;
