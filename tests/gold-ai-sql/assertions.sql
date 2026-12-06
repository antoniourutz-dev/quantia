-- All records and enablement below belong only to the disposable test DB.
do $$
begin
 if exists(select 1 from public.gold_ai_pilot_control where enabled) then raise exception 'global pilot must default off';end if;
 if exists(select 1 from public.kuantia_feature_flags where feature_key='gold_ai' and enabled) then raise exception 'feature must default off';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'gold_ai_%' and c.relkind='r' and not c.relrowsecurity) then raise exception 'missing RLS';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'gold_ai_%' and c.relkind='r' and (has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'private table access';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'gold_ai_%' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE') or p.prosecdef)) then raise exception 'public or elevated RPC';end if;
end $$;
insert into public.gold_ai_source_links(question_id,question_revision,version_id,excerpt,reviewed_at,reviewed_by,approved)
values(1,'2026-01-01T00:00:00Z','00000000-0000-4000-8000-000000000022','This synthetic source supports the example rule and its distinction.',now(),'00000000-0000-4000-8000-000000000001',true);
insert into public.gold_ai_review_pairs(question_id,question_revision,version_id,concept,transfer_id,transfer_revision,retention_id,retention_revision,reviewed_by,reviewed_at,approved)
values(1,'2026-01-01T00:00:00Z','00000000-0000-4000-8000-000000000022','Synthetic concept',2,'2026-01-01T00:00:00Z',3,'2026-01-01T00:00:00Z','00000000-0000-4000-8000-000000000001',now(),true);
insert into public.kuantia_feature_grants values('gold_ai','00000000-0000-4000-8000-000000000001',true);
update public.kuantia_feature_flags set enabled=true where feature_key='gold_ai';
update public.gold_ai_pilot_control set enabled=true;
set role service_role;
do $$
declare
 a constant uuid:='00000000-0000-4000-8000-000000000001';
 b constant uuid:='00000000-0000-4000-8000-000000000002';
 attempt constant uuid:='00000000-0000-4000-8000-000000000040';
 sess constant uuid:='00000000-0000-4000-8000-000000000030';
 v constant uuid:='00000000-0000-4000-8000-000000000022';
 r uuid; c uuid; q jsonb; lesson jsonb;
begin
 if not public.gold_ai_pilot_authorized(a) or public.gold_ai_pilot_authorized(b) then raise exception 'grant check failed';end if;
 if public.gold_ai_tutor_resolve(a,sess,1) is distinct from attempt then raise exception 'attempt not resolved';end if;
 if public.gold_ai_tutor_resolve(b,sess,1) is not null or public.gold_ai_pilot_context(b,attempt) is not null then raise exception 'cross-user leak';end if;
 if public.gold_ai_pilot_context(a,attempt) is null then raise exception 'context unavailable';end if;
 r:=public.gold_ai_pilot_reserve(a,attempt,1,'2026-01-01T00:00:00Z',v);
 if r is null then raise exception 'reservation failed';end if;
 if public.gold_ai_pilot_reserve(a,attempt,1,'2026-01-01T00:00:00Z',v) is not null then raise exception 'duplicate reservation';end if;
 if not public.gold_ai_pilot_finalize(r,'completed',3000,800) then raise exception 'settlement failed';end if;
 if public.gold_ai_pilot_finalize(r,'completed',3000,800) then raise exception 'replayed settlement';end if;
 if (select charged_microusd from public.gold_ai_pilot_requests where id=r)<>1700 then raise exception 'incorrect conservative charge';end if;
 lesson:=jsonb_build_object('status','ok','explanation','Synthetic lesson','contrast','','remember','Synthetic cue','selfCheck','Explain the rule','source',jsonb_build_object('versionId',v,'label','Synthetic manual','lawReference','Synthetic reference','quote','This synthetic source supports the example rule'));
 c:=public.gold_ai_tutor_create(a,attempt,lesson);
 if c is null or public.gold_ai_tutor_create(a,attempt,lesson) is distinct from c then raise exception 'lesson cache failed';end if;
 if public.gold_ai_tutor_state(a,attempt)->>'status'<>'lesson' then raise exception 'cached lesson missing';end if;
 if public.gold_ai_cycle_valid(b,c) then raise exception 'cross-user cycle';end if;
 q:=public.gold_ai_review_answer(a,c,'transfer','a');
 if q->>'status'='graded' then raise exception 'unopened question scored';end if;
 q:=public.gold_ai_review_begin(a,c);
 if q->>'status'<>'question' or q->>'phase'<>'transfer' or q ? 'correctOption' or q ? 'correct' or q ? 'explanation' then raise exception 'transfer payload invalid';end if;
 if public.gold_ai_review_answer(b,c,'transfer','a')->>'status'='graded' then raise exception 'cross-user answer';end if;
 q:=public.gold_ai_review_answer(a,c,'transfer','a');
 if q->>'status'<>'graded' or q->>'correct'<>'true' or (q->>'dueAt')::timestamptz<now()+interval '6 days 23 hours' then raise exception 'grade/due failed';end if;
 if public.gold_ai_review_answer(a,c,'transfer','a')->>'status'='graded' then raise exception 'duplicate grading';end if;
 if public.gold_ai_review_answer(a,c,'retention','a')->>'status'='graded' then raise exception 'premature retention';end if;
 if public.gold_ai_review_next(a)->>'status'<>'none' then raise exception 'retention available too soon';end if;
 update public.gold_ai_cycles set retention_due_at=now()-interval '1 minute' where id=c;
 q:=public.gold_ai_review_next(a);
 if q->>'phase'<>'retention' or q->>'status'<>'question' or q ? 'correctOption' then raise exception 'retention missing';end if;
 q:=public.gold_ai_review_answer(a,c,'retention','b');
 if q->>'status'<>'graded' or q->>'correct'<>'false' then raise exception 'retention scoring';end if;
 if public.gold_ai_review_next(a)->>'status'<>'none' then raise exception 'completed cycle repeated';end if;
end $$;
reset role;
update public.kuantia_feature_grants set enabled=false where feature_key='gold_ai';
set role service_role;
do $$begin
 if public.gold_ai_pilot_authorized('00000000-0000-4000-8000-000000000001') then raise exception 'revocation ignored';end if;
end$$;
reset role;
select 'GOLD AI synthetic lifecycle checks passed' as result;
