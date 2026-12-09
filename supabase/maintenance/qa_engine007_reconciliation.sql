-- Administrative migration candidate. Review and test in isolated branch first.
-- No data repair on install. Explicit fingerprint + count required to apply.
create table app.qa_c1_reconciliation_backup (
  run_id uuid not null,
  user_id uuid not null,
  question_id text not null,
  old_correct integer not null,
  old_incorrect integer not null,
  new_correct integer not null,
  new_incorrect integer not null,
  attempts integer not null,
  source_hash text not null,
  applied_updated_at timestamptz not null,
  reverted_at timestamptz,
  primary key(run_id,user_id,question_id)
);
alter table app.qa_c1_reconciliation_backup enable row level security;
revoke all on app.qa_c1_reconciliation_backup from public,anon,authenticated;

create function app.qa_c1_reconciliation_candidates()
returns table(user_id uuid,question_id text,attempts integer,old_correct integer,old_incorrect integer,new_correct integer,new_incorrect integer,source_hash text,eligible boolean)
language sql stable security definer set search_path='' as $$
  with session_events as (
    select session_id,count(*) n,count(*) filter(where is_correct) c
    from app.question_attempt_events where curriculum='gv_adm_c1_2026' group by 1
  ), suspect_sessions as (
    select e.session_id from session_events e
    left join app.practice_sessions p using(session_id)
    where p.session_id is null or p.curriculum is distinct from 'gv_adm_c1_2026'
      or p.total is distinct from e.n or p.score is distinct from e.c
  ), e as (
    select a.user_id,a.question_id,count(*)::integer n,
      count(*) filter(where a.is_correct)::integer c,
      count(*) filter(where not a.is_correct)::integer i,
      bool_and(a.is_correct=coalesce(a.selected_option=a.correct_option,false)) consistent,
      md5(string_agg(to_jsonb(a)::text,E'\n' order by a.id)) source_hash
    from app.question_attempt_events a where a.curriculum='gv_adm_c1_2026' group by 1,2
  )
  select s.user_id,s.question_id,s.attempts,s.correct_attempts,s.incorrect_attempts,e.c,e.i,e.source_hash,
    s.attempts=e.n and e.consistent and not exists (
      select 1 from app.question_attempt_events a join suspect_sessions x using(session_id)
      where a.curriculum=s.curriculum and a.user_id=s.user_id and a.question_id=s.question_id
    )
  from app.user_question_state s join e using(user_id,question_id)
  where s.curriculum='gv_adm_c1_2026'
    and (s.attempts<>e.n or s.correct_attempts<>e.c or s.incorrect_attempts<>e.i)
$$;
revoke all on function app.qa_c1_reconciliation_candidates() from public,anon,authenticated;
grant execute on function app.qa_c1_reconciliation_candidates() to service_role;

create function app.qa_c1_reconciliation_preview()
returns table(candidates bigint,eligible bigint,fingerprint text)
language sql stable security definer set search_path='' as $$
  select count(*),count(*) filter(where c.eligible),
    md5(coalesce(string_agg(to_jsonb(c)::text,E'\n' order by c.user_id,c.question_id),''))
  from app.qa_c1_reconciliation_candidates() c
$$;
revoke all on function app.qa_c1_reconciliation_preview() from public,anon,authenticated;
grant execute on function app.qa_c1_reconciliation_preview() to service_role;

create function app.qa_c1_reconciliation_apply(p_run uuid,p_expected integer,p_fingerprint text)
returns integer language plpgsql security definer set search_path='' as $$
declare p record; n integer;
begin
  if p_run is null or p_expected is null or p_expected<=0 or p_fingerprint is null then raise exception 'explicit preview required'; end if;
  -- Maintenance window: exclude concurrent writers until commit.
  lock table app.user_question_state, app.question_attempt_events, app.practice_sessions in share row exclusive mode;
  select * into p from app.qa_c1_reconciliation_preview();
  if p.candidates<>p_expected or p.eligible<>p_expected or p.fingerprint<>p_fingerprint then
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
  if n<>p_expected then raise exception 'unexpected row count'; end if;
  return n;
end $$;
revoke all on function app.qa_c1_reconciliation_apply(uuid,integer,text) from public,anon,authenticated;
grant execute on function app.qa_c1_reconciliation_apply(uuid,integer,text) to service_role;

create function app.qa_c1_reconciliation_rollback(p_run uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer; expected integer;
begin
  lock table app.user_question_state,app.question_attempt_events in share row exclusive mode;
  select count(*) into expected from app.qa_c1_reconciliation_backup where run_id=p_run and reverted_at is null;
  if expected=0 then raise exception 'no active run'; end if;
  update app.user_question_state s set correct_attempts=b.old_correct,incorrect_attempts=b.old_incorrect
  from app.qa_c1_reconciliation_backup b
  where b.run_id=p_run and b.reverted_at is null and s.curriculum='gv_adm_c1_2026'
    and s.user_id=b.user_id and s.question_id=b.question_id and s.attempts=b.attempts
    and s.correct_attempts=b.new_correct and s.incorrect_attempts=b.new_incorrect and s.updated_at=b.applied_updated_at
    and b.source_hash=(select md5(string_agg(to_jsonb(a)::text,E'\n' order by a.id)) from app.question_attempt_events a
      where a.user_id=b.user_id and a.question_id=b.question_id and a.curriculum='gv_adm_c1_2026');
  get diagnostics n=row_count;
  if n<>expected then raise exception 'new activity or state drift: rollback aborted'; end if;
  update app.qa_c1_reconciliation_backup set reverted_at=now() where run_id=p_run and reverted_at is null;
  return n;
end $$;
revoke all on function app.qa_c1_reconciliation_rollback(uuid) from public,anon,authenticated;
grant execute on function app.qa_c1_reconciliation_rollback(uuid) to service_role;
-- Backup access remains restricted to the function owner.
