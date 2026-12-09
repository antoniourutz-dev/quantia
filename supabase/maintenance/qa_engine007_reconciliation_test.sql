-- Isolated synthetic branch only. Requires fixture user profile created by earlier QA.
begin;
insert into app.practice_sessions(session_id,user_id,curriculum,mode,title,started_at,finished_at,score,total) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','gv_adm_c1_2026','standard','QA fixture',now(),now(),1,2);
insert into app.user_question_state(user_id,question_id,curriculum,attempts,correct_attempts,incorrect_attempts) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','gv_adm_c1_2026',1,0,1),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','gv_adm_c1_2026',1,1,0);
insert into app.question_attempt_events(user_id,question_id,session_id,curriculum,selected_option,correct_option,is_correct) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','a','a',true),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','b','a',false);

do $$ declare p record; n integer; h text; begin
 select md5(string_agg(to_jsonb(a)::text,'' order by id)) into h from app.question_attempt_events a;
 select * into p from app.qa_c1_reconciliation_preview(); if p.candidates<>2 or p.eligible<>2 then raise exception 'preview failed %',p; end if;
 begin perform app.qa_c1_reconciliation_apply('40000000-0000-0000-0000-000000000001',2,'bad'); raise exception 'stale accepted'; exception when others then if sqlerrm<>'stale or ineligible preview' then raise; end if; end;
 n:=app.qa_c1_reconciliation_apply('40000000-0000-0000-0000-000000000001',2,p.fingerprint); if n<>2 then raise exception 'apply failed'; end if;
 if (select candidates from app.qa_c1_reconciliation_preview())<>0 then raise exception 'remaining drift'; end if;
 if h<>(select md5(string_agg(to_jsonb(a)::text,'' order by id)) from app.question_attempt_events a) then raise exception 'event mutation'; end if;
 if (select score from app.practice_sessions where session_id='30000000-0000-0000-0000-000000000001')<>1 then raise exception 'score changed'; end if;
 n:=app.qa_c1_reconciliation_rollback('40000000-0000-0000-0000-000000000001'); if n<>2 then raise exception 'rollback failed'; end if;
 if (select candidates from app.qa_c1_reconciliation_preview())<>2 then raise exception 'rollback drift'; end if;
end $$;

set local role service_role;
select * from app.qa_c1_reconciliation_preview();
reset role;
select 'fixture passed' as status,not has_function_privilege('authenticated','app.qa_c1_reconciliation_apply(uuid,integer,text)','execute') as authenticated_denied,not has_function_privilege('anon','app.qa_c1_reconciliation_preview()','execute') as anon_denied;
rollback;
