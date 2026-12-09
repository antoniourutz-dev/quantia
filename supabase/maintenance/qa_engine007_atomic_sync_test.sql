-- Isolated synthetic branch only. Requires fixture user profile created by earlier QA.
begin;
insert into app.user_question_state(user_id,question_id,curriculum,statement) values ('20000000-0000-0000-0000-000000000001','1','gv_adm_c1_2026','QA synthetic');
do $$ declare st jsonb; sess jsonb; ev jsonb; ver jsonb; begin
 select jsonb_build_array(to_jsonb(s)||'{"attempts":1,"incorrect_attempts":1}'::jsonb),jsonb_build_object('1',updated_at) into st,ver from app.user_question_state s where question_id='1';
 sess:='{"session_id":"30000000-0000-0000-0000-000000000007","user_id":"20000000-0000-0000-0000-000000000001","curriculum":"gv_adm_c1_2026","mode":"standard","title":"QA synthetic","started_at":"2026-01-01T10:00:00Z","finished_at":"2026-01-01T10:01:00Z","score":0,"total":1,"batch_start_index":0,"next_standard_batch_start_index":10}'::jsonb;
 ev:='[{"session_id":"30000000-0000-0000-0000-000000000007","user_id":"20000000-0000-0000-0000-000000000001","curriculum":"gv_adm_c1_2026","question_id":"1","answered_at":"2026-01-01T10:00:30Z","selected_option":"c","correct_option":"a","is_correct":false,"changed_answer":true,"changed_from_correct":true}]'::jsonb;
 begin perform app.qa_commit_practice_session(sess,st,ver,jsonb_set(ev,'{0,correct_option}','"b"')); raise exception 'forged canonical key accepted'; exception when others then if sqlerrm<>'canonical question validation failed' then raise; end if; end;
 begin perform app.qa_commit_practice_session(jsonb_set(sess,'{user_id}','"20000000-0000-0000-0000-000000000003"'),st,ver,jsonb_set(ev,'{0,user_id}','"20000000-0000-0000-0000-000000000003"')); raise exception 'out-of-scope user accepted'; exception when others then if sqlerrm<>'canonical question validation failed' then raise; end if; end;
 begin perform app.qa_commit_practice_session(sess,st,ver,jsonb_set(ev,'{0,question_id}','"999999999"')); raise exception 'unknown question accepted'; exception when others then if sqlerrm<>'canonical question validation failed' then raise; end if; end;
 begin perform app.qa_commit_practice_session(sess,st,ver,jsonb_set(ev,'{0,changed_answer}','false')); raise exception 'inconsistent changed evidence accepted'; exception when others then if sqlerrm<>'invalid answer change evidence' then raise; end if; end;
 begin perform app.qa_commit_practice_session(sess,st,'{"1":null}',ev); raise exception 'stale accepted'; exception when others then if sqlerrm<>'state changed: retry' then raise; end if; end;
 begin perform app.qa_commit_practice_session(sess,st,ver,jsonb_set(ev,'{0,response_time_ms}','-1')); raise exception 'bad event accepted'; exception when check_violation then null; end;
 if exists(select 1 from app.practice_sessions where session_id=(sess->>'session_id')::uuid) or (select attempts from app.user_question_state where question_id='1')<>0 then raise exception 'partial write'; end if;
 perform app.qa_commit_practice_session(sess,st,ver,ev);
 if (select count(*) from app.question_attempt_events where session_id=(sess->>'session_id')::uuid and curriculum='gv_adm_c1_2026')<>1 then raise exception 'event not recorded'; end if;
 if not exists(select 1 from app.question_attempt_events where session_id=(sess->>'session_id')::uuid and changed_from_correct is true) then raise exception 'lost changed_from_correct'; end if;
 if (select attempts from app.user_question_state where question_id='1')<>1 then raise exception 'state not recorded'; end if;
 begin perform app.qa_commit_practice_session(sess,st,ver,ev); raise exception 'duplicate accepted'; exception when others then if sqlerrm<>'session already recorded' then raise; end if; end;
end $$;
select 'atomic fixture passed' status,not has_function_privilege('authenticated','app.qa_commit_practice_session(jsonb,jsonb,jsonb,jsonb)','execute') as authenticated_denied;
rollback;
