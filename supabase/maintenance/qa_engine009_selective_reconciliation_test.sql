-- Isolated synthetic branch only. Requires fixture user profile created by earlier QA.
begin;
insert into app.practice_sessions(session_id,user_id,curriculum,mode,title,started_at,finished_at,score,total) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','gv_adm_c1_2026','standard','QA fixture',now(),now(),1,2);
insert into app.user_question_state(user_id,question_id,curriculum,attempts,correct_attempts,incorrect_attempts) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','gv_adm_c1_2026',1,0,1),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','gv_adm_c1_2026',1,1,0);
insert into app.question_attempt_events(user_id,question_id,session_id,curriculum,selected_option,correct_option,is_correct) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','a','a',true),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','b','a',false);

update app.practice_sessions set score=0,total=1 where session_id='30000000-0000-0000-0000-000000000001';
insert into app.practice_sessions(session_id,user_id,curriculum,mode,title,started_at,finished_at,score,total) values ('30000000-0000-0000-0000-000000000009','20000000-0000-0000-0000-000000000001','gv_adm_c1_2026','standard','QA eligible',now(),now(),1,1);
insert into app.user_question_state(user_id,question_id,curriculum,attempts,correct_attempts,incorrect_attempts) values ('20000000-0000-0000-0000-000000000001','qa009-eligible','gv_adm_c1_2026',1,0,1);
insert into app.question_attempt_events(user_id,question_id,session_id,curriculum,selected_option,correct_option,is_correct) values ('20000000-0000-0000-0000-000000000001','qa009-eligible','30000000-0000-0000-0000-000000000009','gv_adm_c1_2026','a','a',true);
do $$ declare p record; n integer; before_events text; before_sessions text; begin
 select md5(string_agg(to_jsonb(a)::text,'' order by id)) into before_events from app.question_attempt_events a;
 select md5(string_agg(to_jsonb(a)::text,'' order by session_id)) into before_sessions from app.practice_sessions a;
 select * into p from app.qa_c1_reconciliation_preview();
 if p.candidates<>3 or p.eligible<>1 then raise exception 'unexpected preview %',p; end if;
 begin perform app.qa_c1_reconciliation_apply_eligible('40000000-0000-0000-0000-000000000009',3,2,p.fingerprint); raise exception 'wrong count accepted'; exception when others then if sqlerrm<>'stale or ineligible preview' then raise; end if; end;
 n:=app.qa_c1_reconciliation_apply_eligible('40000000-0000-0000-0000-000000000009',3,1,p.fingerprint);
 if n<>1 or (select correct_attempts from app.user_question_state where question_id='qa009-eligible')<>1 then raise exception 'repair failed'; end if;
 if (select correct_attempts from app.user_question_state where question_id='qa007-fixture-a')<>0 then raise exception 'quarantine changed'; end if;
 if before_events<>(select md5(string_agg(to_jsonb(a)::text,'' order by id)) from app.question_attempt_events a) or before_sessions<>(select md5(string_agg(to_jsonb(a)::text,'' order by session_id)) from app.practice_sessions a) then raise exception 'source modified'; end if;
 n:=app.qa_c1_reconciliation_rollback('40000000-0000-0000-0000-000000000009'); if n<>1 then raise exception 'rollback failed'; end if;
end $$;
select 'selective fixture passed' status,not has_function_privilege('authenticated','app.qa_c1_reconciliation_apply_eligible(uuid,integer,integer,text)','execute') as authenticated_denied;
rollback;
