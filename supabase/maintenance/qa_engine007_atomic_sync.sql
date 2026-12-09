-- Draft atomic write transaction; do not deploy without full integration testing.
create function app.qa_commit_practice_session(p_session jsonb,p_states jsonb,p_expected jsonb,p_events jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare s app.practice_sessions; q record; actual timestamptz;
begin
  s:=jsonb_populate_record(null::app.practice_sessions,p_session);
  if s.user_id is null or s.session_id is null or s.curriculum is null then raise exception 'missing session identity'; end if;
  -- Locks are shared with reconciliation and serialize the short write portion.
  lock table app.user_question_state,app.question_attempt_events,app.practice_sessions,app.practice_profiles in share row exclusive mode;
  if exists(select 1 from app.practice_sessions where session_id=s.session_id) then raise exception 'session already recorded'; end if;
  if jsonb_array_length(p_events)<>s.total or s.total<=0 or
     (select count(*) from jsonb_populate_recordset(null::app.question_attempt_events,p_events) e where e.is_correct)<>s.score then
    raise exception 'session score mismatch';
  end if;
  if exists(select 1 from jsonb_populate_recordset(null::app.question_attempt_events,p_events) e
    where e.user_id is distinct from s.user_id or e.curriculum is distinct from s.curriculum or e.session_id is distinct from s.session_id
       or e.is_correct is distinct from coalesce(e.selected_option=e.correct_option,false)) then raise exception 'event mismatch'; end if;
  if exists(select 1 from jsonb_populate_recordset(null::app.question_attempt_events,p_events) e
    group by e.question_id,e.answered_at having count(*)>1) then raise exception 'duplicate event'; end if;
  if exists(select 1 from jsonb_populate_recordset(null::app.user_question_state,p_states) st
    where st.user_id is distinct from s.user_id or st.curriculum is distinct from s.curriculum or not (p_expected ? st.question_id)) then raise exception 'state mismatch'; end if;
  if exists(select question_id from jsonb_populate_recordset(null::app.question_attempt_events,p_events)
     except select question_id from jsonb_populate_recordset(null::app.user_question_state,p_states))
     or exists(select question_id from jsonb_populate_recordset(null::app.user_question_state,p_states)
     except select question_id from jsonb_populate_recordset(null::app.question_attempt_events,p_events)) then raise exception 'question set mismatch'; end if;
  for q in select * from jsonb_populate_recordset(null::app.user_question_state,p_states) loop
    select updated_at into actual from app.user_question_state where user_id=s.user_id and curriculum=s.curriculum and question_id=q.question_id;
    if actual is distinct from (p_expected->>q.question_id)::timestamptz then raise exception 'state changed: retry'; end if;
  end loop;
  insert into app.practice_sessions(session_id,user_id,curriculum,mode,title,started_at,finished_at,score,total,batch_number,batch_size,batch_start_index,next_standard_batch_start_index) select s.session_id,s.user_id,s.curriculum,s.mode,s.title,s.started_at,s.finished_at,s.score,s.total,s.batch_number,s.batch_size,s.batch_start_index,s.next_standard_batch_start_index;
  insert into app.user_question_state(user_id,curriculum,question_id,question_number,statement,category,explanation,attempts,correct_attempts,incorrect_attempts,consecutive_correct,consecutive_incorrect,distinct_successful_days,last_result,last_selected_option,last_seen_at,last_correct_at,next_review_at,mastery_level,stability_score,retrievability_score,p_correct_estimated,avg_response_time_ms,median_response_time_ms,last_response_time_ms,fast_correct_count,slow_correct_count,lapse_count,exam_retention_probability,reviews_needed_before_exam,dominant_error_type,times_explanation_opened,times_changed_answer)
    select user_id,curriculum,question_id,question_number,statement,category,explanation,attempts,correct_attempts,incorrect_attempts,consecutive_correct,consecutive_incorrect,distinct_successful_days,last_result,last_selected_option,last_seen_at,last_correct_at,next_review_at,mastery_level,stability_score,retrievability_score,p_correct_estimated,avg_response_time_ms,median_response_time_ms,last_response_time_ms,fast_correct_count,slow_correct_count,lapse_count,exam_retention_probability,reviews_needed_before_exam,dominant_error_type,times_explanation_opened,times_changed_answer from jsonb_populate_recordset(null::app.user_question_state,p_states)
    on conflict(user_id,curriculum,question_id) do update set question_number=excluded.question_number,statement=excluded.statement,category=excluded.category,explanation=excluded.explanation,attempts=excluded.attempts,correct_attempts=excluded.correct_attempts,incorrect_attempts=excluded.incorrect_attempts,consecutive_correct=excluded.consecutive_correct,consecutive_incorrect=excluded.consecutive_incorrect,distinct_successful_days=excluded.distinct_successful_days,last_result=excluded.last_result,last_selected_option=excluded.last_selected_option,last_seen_at=excluded.last_seen_at,last_correct_at=excluded.last_correct_at,next_review_at=excluded.next_review_at,mastery_level=excluded.mastery_level,stability_score=excluded.stability_score,retrievability_score=excluded.retrievability_score,p_correct_estimated=excluded.p_correct_estimated,avg_response_time_ms=excluded.avg_response_time_ms,median_response_time_ms=excluded.median_response_time_ms,last_response_time_ms=excluded.last_response_time_ms,fast_correct_count=excluded.fast_correct_count,slow_correct_count=excluded.slow_correct_count,lapse_count=excluded.lapse_count,exam_retention_probability=excluded.exam_retention_probability,reviews_needed_before_exam=excluded.reviews_needed_before_exam,dominant_error_type=excluded.dominant_error_type,times_explanation_opened=excluded.times_explanation_opened,times_changed_answer=excluded.times_changed_answer;
  insert into app.question_attempt_events(user_id,question_id,session_id,curriculum,answered_at,answer_presentation,selected_option,correct_option,is_correct,response_time_ms,time_to_first_selection_ms,changed_answer,error_type_inferred,mastery_before,mastery_after,p_correct_before,p_correct_after,stability_before,stability_after,next_review_before,next_review_after)
    select user_id,question_id,session_id,curriculum,answered_at,answer_presentation,selected_option,correct_option,is_correct,response_time_ms,time_to_first_selection_ms,changed_answer,error_type_inferred,mastery_before,mastery_after,p_correct_before,p_correct_after,stability_before,stability_after,next_review_before,next_review_after from jsonb_populate_recordset(null::app.question_attempt_events,p_events);
  insert into app.practice_profiles(user_id,curriculum) values(s.user_id,s.curriculum) on conflict(user_id,curriculum) do nothing;
  if s.mode='standard' and s.batch_start_index is not null and s.next_standard_batch_start_index is not null then
    update app.practice_profiles set next_standard_batch_start_index=greatest(0,s.next_standard_batch_start_index)
      where user_id=s.user_id and curriculum=s.curriculum and next_standard_batch_start_index=s.batch_start_index;
  end if;
end $$;
revoke all on function app.qa_commit_practice_session(jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function app.qa_commit_practice_session(jsonb,jsonb,jsonb,jsonb) to service_role;
