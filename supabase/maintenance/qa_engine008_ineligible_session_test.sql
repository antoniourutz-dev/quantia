-- Isolated synthetic branch only. Requires fixture user profile created by earlier QA.
begin;
insert into app.practice_sessions(session_id,user_id,curriculum,mode,title,started_at,finished_at,score,total) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','gv_adm_c1_2026','standard','QA fixture',now(),now(),1,2);
insert into app.user_question_state(user_id,question_id,curriculum,attempts,correct_attempts,incorrect_attempts) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','gv_adm_c1_2026',1,0,1),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','gv_adm_c1_2026',1,1,0);
insert into app.question_attempt_events(user_id,question_id,session_id,curriculum,selected_option,correct_option,is_correct) values ('20000000-0000-0000-0000-000000000001','qa007-fixture-a','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','a','a',true),('20000000-0000-0000-0000-000000000001','qa007-fixture-b','30000000-0000-0000-0000-000000000001','gv_adm_c1_2026','b','a',false);

update app.practice_sessions set score=0,total=1 where session_id='30000000-0000-0000-0000-000000000001';
do $$ declare p record; begin
 select * into p from app.qa_c1_reconciliation_preview();
 if p.candidates<>2 or p.eligible<>0 then raise exception 'suspect session not excluded: %',p; end if;
 begin perform app.qa_c1_reconciliation_apply('40000000-0000-0000-0000-000000000008',2,p.fingerprint);
 raise exception 'ineligible repair accepted';
 exception when others then if sqlerrm<>'stale or ineligible preview' then raise; end if; end;
 if (select count(*) from app.qa_c1_reconciliation_backup where run_id='40000000-0000-0000-0000-000000000008')<>0 then raise exception 'backup unexpectedly written'; end if;
end $$;
select 'suspect session excluded; no repair applied' as status;
rollback;
