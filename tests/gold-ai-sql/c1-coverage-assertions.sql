-- Test-only, use existing fixture and preserve the original pilot assertions.
alter table public.preguntas add column if not exists audit_metadata jsonb;
-- The new source helper needs metadata before migration compilation. Fixture
-- adds that column; this block creates synthetic mapped and excluded questions.
update public.study_document_versions set body_md=body_md||E'\n\n### Rule 4 <a id="T01-E01-R004"></a> R004\n\n#### Example\n\nA complete synthetic rule supports this example.\n\n### Next section\n\nDo not include this unrelated next section.';
insert into public.preguntas(id,updated_at,opposition_id,study_topic_id,curriculum_key,audit_status,question_origin,private_owner_user_id,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,ley_referencia,explicacion_editorial,explicacion,audit_metadata)
select n,'2026-01-01T00:00:00Z'::timestamptz,'00000000-0000-4000-8000-000000000010'::uuid,'00000000-0000-4000-8000-000000000020'::uuid,'gv_adm_c1_2026',
 case when n=7 then 'review' else 'approved' end,case when n=6 then 'academy' else 'own' end,null,'Synthetic expanded question '||n,'Choice A','Choice B','Choice C','Choice D','a','Synthetic reference','Synthetic audited explanation.',null,
 jsonb_build_object('gold_families_v1',jsonb_build_object('rule_id','T01-E01-R004','source_version_id','00000000-0000-4000-8000-000000000022','link_status',case when n=5 then 'partial' else 'direct' end))
from generate_series(4,7)n;
insert into app.question_attempt_events values
('00000000-0000-4000-8000-000000000060','00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','4',false,now()-interval '2 minutes','a','b'),
('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000002','gv_adm_c1_2026','4',false,now()-interval '2 minutes','a','b');
insert into app.practice_sessions values ('00000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','custom',now()),('00000000-0000-4000-8000-000000000033','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','simulacro',now());
insert into app.question_attempt_events values
('00000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','4',false,now()-interval '1 minute','a','b'),
('00000000-0000-4000-8000-000000000063','00000000-0000-4000-8000-000000000033','00000000-0000-4000-8000-000000000001','gv_adm_c1_2026','4',false,now()-interval '1 minute','a','b');
-- Synthetic restoration of the previous pilot gate (no live approval).
update public.gold_ai_pilot_control set enabled=true;
set role service_role;
do $$
declare a constant uuid:='00000000-0000-4000-8000-000000000001';b constant uuid:='00000000-0000-4000-8000-000000000002';
 v constant uuid:='00000000-0000-4000-8000-000000000022';
 att constant uuid:='00000000-0000-4000-8000-000000000060';repeat_att constant uuid:='00000000-0000-4000-8000-000000000062';r uuid;ctx jsonb;lesson jsonb;prior bigint;
begin
 if public.gold_ai_admin_coverage(b) is not null then raise exception 'coverage exposed';end if;
 if (public.gold_ai_admin_coverage(a)->>'eligible')::int<>1 then raise exception 'wrong corpus coverage';end if;
 if public.gold_ai_pilot_context(a,att) is not null then raise exception 'expansion enabled by default';end if;
 if public.gold_ai_admin_set_expansion(b,true) then raise exception 'non-owner expansion';end if;
 if not public.gold_ai_admin_set_expansion(a,true) then raise exception 'owner expansion';end if;
 ctx:=public.gold_ai_pilot_context(a,att);
 if ctx is null or ctx->>'sourceKind'<>'expansion' or position('#### Example' in ctx->>'excerpt')=0
 or position('unrelated next section' in ctx->>'excerpt')>0 then raise exception 'incorrect exact source bounds';end if;
 if exists(select 1 from public.gold_ai_c1_mapped_source(5)) or exists(select 1 from public.gold_ai_c1_mapped_source(6)) or exists(select 1 from public.gold_ai_c1_mapped_source(7)) then raise exception 'excluded item admitted';end if;
 if public.gold_ai_pilot_context(b,'00000000-0000-4000-8000-000000000061') is not null then raise exception 'ungranted learner';end if;
 if public.gold_ai_pilot_context(a,'00000000-0000-4000-8000-000000000063') is not null then raise exception 'simulation admitted';end if;
 if public.gold_ai_tutor_state(a,att)->>'status'<>'available' then raise exception 'no help available';end if;
 r:=public.gold_ai_pilot_reserve(a,att,4,'2026-01-01T00:00:00Z',v);
 if r is null then raise exception 'expansion reserve failed';end if;
 if public.gold_ai_pilot_reserve(a,repeat_att,4,'2026-01-01T00:00:00Z',v) is not null then raise exception 'duplicate context in flight';end if;
 if not public.gold_ai_pilot_finalize(r,'completed',3000,800) then raise exception 'settlement';end if;
 lesson:=jsonb_build_object('status','ok','explanation','A synthetic everyday example.','contrast','','remember','Recall rule','selfCheck','Explain the changed example',
 'source',jsonb_build_object('versionId',v,'label','Synthetic manual','lawReference','Synthetic reference','quote','A complete synthetic rule supports this example.'));
 if public.gold_ai_tutor_create(a,att,lesson) is distinct from r then raise exception 'practical save';end if;
 if public.gold_ai_tutor_state(a,att)->>'stage'<>'practical' then raise exception 'wrong practical stage';end if;
 if public.gold_ai_tutor_state(a,repeat_att)->>'stage'<>'practical' then raise exception 'cache missed';end if;
 select sum(charged_microusd) into prior from public.gold_ai_pilot_requests;
 if public.gold_ai_pilot_reserve(a,repeat_att,4,'2026-01-01T00:00:00Z',v) is not null then raise exception 'cached context charged again';end if;
 if (select sum(charged_microusd) from public.gold_ai_pilot_requests)<>prior then raise exception 'cache changed charges';end if;
 if exists(select 1 from public.gold_ai_cycles where source_question_id=4) then raise exception 'invented retention cycle';end if;
 if not public.gold_ai_admin_set_expansion(a,false) then raise exception 'stop expansion';end if;
 if public.gold_ai_tutor_state(a,repeat_att)->>'status'<>'unavailable' then raise exception 'cache survived revocation';end if;
end$$;
reset role;
do $$begin
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'gold_ai_%' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE') or p.prosecdef)) then raise exception 'unsafe gold rpc';end if;
end$$;
select 'GOLD AI C1 mapped coverage and cache checks passed' as result;
