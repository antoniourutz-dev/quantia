-- Explicit selective repair. Quarantined candidates remain untouched; fingerprint includes all candidates.
create function app.qa_c1_reconciliation_apply_eligible(p_run uuid,p_expected_total integer,p_expected_eligible integer,p_fingerprint text)
returns integer language plpgsql security definer set search_path='' as $$
declare p record; n integer;
begin
  if p_run is null or p_expected_total is null or p_expected_eligible is null or p_expected_eligible<=0 or p_expected_total<p_expected_eligible or p_fingerprint is null then raise exception 'explicit preview required'; end if;
  -- Maintenance window: exclude concurrent writers until commit.
  lock table app.user_question_state, app.question_attempt_events, app.practice_sessions in share row exclusive mode;
  select * into p from app.qa_c1_reconciliation_preview();
  if p.candidates<>p_expected_total or p.eligible<>p_expected_eligible or p.fingerprint<>p_fingerprint then
    raise exception 'stale or ineligible preview';
  end if;
  if exists(select 1 from app.qa_c1_reconciliation_backup where run_id=p_run) then raise exception 'run already exists'; end if;
  with candidate as materialized (select * from app.qa_c1_reconciliation_candidates() where eligible),
  changed as (
    update app.user_question_state s set correct_attempts=c.new_correct,incorrect_attempts=c.new_incorrect
    from candidate c where s.curriculum='gv_adm_c1_2026' and s.user_id=c.user_id and s.question_id=c.question_id
    returning c.*,s.updated_at
  )
  insert into app.qa_c1_reconciliation_backup(run_id,user_id,question_id,old_correct,old_incorrect,new_correct,new_incorrect,attempts,source_hash,applied_updated_at)
  select p_run,user_id,question_id,old_correct,old_incorrect,new_correct,new_incorrect,attempts,source_hash,updated_at from changed;
  get diagnostics n=row_count;
  if n<>p_expected_eligible then raise exception 'unexpected row count'; end if;
  return n;
end $$;
revoke all on function app.qa_c1_reconciliation_apply_eligible(uuid,integer,integer,text) from public,anon,authenticated;
grant execute on function app.qa_c1_reconciliation_apply_eligible(uuid,integer,integer,text) to service_role;
