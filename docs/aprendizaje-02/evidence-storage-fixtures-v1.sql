-- Run inside a rolled-back transaction. Fixture tables must be pg_temp copies
-- of the storage DDL, with auth.users replaced by pg_temp.gold_fixture_users.
do $test$
declare
 u1 uuid := '00000000-0000-4000-8000-000000000001';
 u2 uuid := '00000000-0000-4000-8000-000000000002';
 a1 uuid := '10000000-0000-4000-8000-000000000001';
 a2 uuid := '10000000-0000-4000-8000-000000000002';
 a3 uuid := '10000000-0000-4000-8000-000000000003';
 e1 uuid := '20000000-0000-4000-8000-000000000001';
 e2 uuid := '20000000-0000-4000-8000-000000000002';
 e3 uuid := '20000000-0000-4000-8000-000000000003';
 ec uuid := '20000000-0000-4000-8000-000000000004';
 src uuid := '30000000-0000-4000-8000-000000000001';
 opp uuid := '40000000-0000-4000-8000-000000000001';
begin
 insert into pg_temp.gold_fixture_users(id) values(u1),(u2);
 insert into pg_temp.gold_pedagogical_attempts_v1(user_id,attempt_id,curriculum,session_id,question_id,opposition_id,objective_id,map_version,scope_version,source_version_id,item_revision_id,independence_key,operation,purpose,issued_at,expires_at)
 values (u1,a1,'fixture','s1','q1',opp,'obj','map','scope',src,'r1','unit1','reconocimiento','practice','2026-01-01','2026-01-02'),
        (u1,a2,'fixture','s2','q2',opp,'obj','map','scope',src,'r1','unit2','aplicacion','retention','2026-01-15','2026-01-16'),
        (u2,a3,'fixture','s3','q3',opp,'obj','map','scope',src,'r1','unit3','aplicacion','practice','2026-01-15','2026-01-16');
 -- 1: retries do not duplicate events when same UUID reused.
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,attempt_id,question_id,selected_option,received_at)
 values (u1,ec,'fixture','s1','test','first_answer','client_reported',a1,'q1','b','2026-01-01T10:00:00Z'),
        (u1,e1,'fixture','s1','test','first_answer','server_observed',a1,'q1','b','2026-01-01T10:01:00Z'),
        (u1,e2,'fixture','s2','test','first_answer','server_observed',a2,'q2','c','2026-01-15T10:01:00Z'),
        (u2,e3,'fixture','s3','test','first_answer','server_observed',a3,'q3','a','2026-01-15T10:01:00Z');
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,attempt_id,question_id,selected_option)
 values(u1,ec,'fixture','s1','test','first_answer','client_reported',a1,'q1','b') on conflict(user_id,event_id) do nothing;
 if (select count(*) from pg_temp.gold_pedagogical_events_v1)<>4 then raise exception 'retry duplication'; end if;
 -- 2: second server first response for same attempt rejected.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,attempt_id,question_id,selected_option)
 values(u1,gen_random_uuid(),'fixture','s1','test','first_answer','server_observed',a1,'q1','d');
 raise exception 'duplicate first response accepted';
 exception when unique_violation then null; end;
 -- 3: event cannot use another owner attempt.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,attempt_id,question_id)
 values(u2,gen_random_uuid(),'fixture','s1','test','question_exposed','client_reported',a1,'q1');
 raise exception 'foreign owner accepted';
 exception when foreign_key_violation then null; end;
 -- 4: same owner but mismatched question/session rejected.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,attempt_id,question_id)
 values(u1,gen_random_uuid(),'fixture','wrong-session','test','question_exposed','client_reported',a1,'q1');
 raise exception 'wrong session accepted';
 exception when foreign_key_violation then null; end;
 -- 5: no selected option on first answer.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,question_id)
 values(u1,gen_random_uuid(),'fixture','s1','test','first_answer','client_reported','q1');
 raise exception 'missing selection accepted';
 exception when check_violation then null; end;
 -- 6: client timestamp cannot label server observed event.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,question_id,client_occurred_at)
 values(u1,gen_random_uuid(),'fixture','s1','test','question_exposed','server_observed','q1',now());
 raise exception 'client time accepted as server observed';
 exception when check_violation then null; end;
 -- 7: manual view needs version and anchor.
 begin
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin)
 values(u1,gen_random_uuid(),'fixture','s1','study','manual_section_viewed','client_reported');
 raise exception 'missing manual version accepted';
 exception when check_violation then null; end;
 -- 8: client-reported answer cannot be receipt evidence.
 begin
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,policy_version)
 values(u1,a1,'practice',ec,true,'v1');
 raise exception 'client evidence accepted';
 exception when foreign_key_violation then null; end;
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,policy_version)
 values(u1,a1,'practice',e1,true,'v1'),(u2,a3,'practice',e3,true,'v1');
 -- 9: unknown remains default, not positive evidence.
 if not exists(select 1 from pg_temp.gold_pedagogical_receipts_v1 where user_id=u1 and attempt_id=a1 and assistance='unknown' and novelty='unknown' and not gap_verified) then raise exception 'unsafe defaults';end if;
 -- 10: no duplicate receipt.
 begin
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,policy_version)
 values(u1,a1,'practice',e1,true,'v1');
 raise exception 'duplicate receipt accepted';
 exception when unique_violation then null; end;
 -- 11: receipt purpose must match issued context.
 begin
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,policy_version)
 values(u1,a2,'transfer',e2,true,'v1');
 raise exception 'wrong purpose accepted';
 exception when foreign_key_violation then null; end;
 -- 12: no gap without anchor.
 begin
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,gap_verified,policy_version)
 values(u1,a2,'retention',e2,true,true,'v1');
 raise exception 'missing anchor accepted';
 exception when check_violation then null; end;
 -- 13: no cross-user anchor.
 set constraints all immediate;
 begin
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,gap_verified,retention_anchor_attempt_id,policy_version)
 values(u1,a2,'retention',e2,true,true,a3,'v1');
 raise exception 'cross-owner anchor accepted';
 exception when foreign_key_violation then null; end;
 insert into pg_temp.gold_pedagogical_receipts_v1(user_id,attempt_id,purpose,event_id,is_correct,assistance,novelty,gap_verified,retention_anchor_attempt_id,policy_version)
 values(u1,a2,'retention',e2,true,'none','verified_unseen',true,a1,'v1');
 -- 14: valid non-question study observation.
 insert into pg_temp.gold_pedagogical_events_v1(user_id,event_id,curriculum,session_id,surface,event_kind,origin,manual_version_id,manual_anchor)
 values(u2,gen_random_uuid(),'fixture','s3','study','manual_section_viewed','client_reported',src,'fixture-anchor');
 -- 15: simulated owner deletion cascades without deleting other owner.
 delete from pg_temp.gold_fixture_users where id=u1;
 if exists(select 1 from pg_temp.gold_pedagogical_attempts_v1 where user_id=u1) or exists(select 1 from pg_temp.gold_pedagogical_events_v1 where user_id=u1) or exists(select 1 from pg_temp.gold_pedagogical_receipts_v1 where user_id=u1) then raise exception 'cascade failed';end if;
 if (select count(*) from pg_temp.gold_pedagogical_attempts_v1 where user_id=u2)<>1 or (select count(*) from pg_temp.gold_pedagogical_events_v1 where user_id=u2)<>2 or (select count(*) from pg_temp.gold_pedagogical_receipts_v1 where user_id=u2)<>1 then raise exception 'other owner affected';end if;
end $test$;
