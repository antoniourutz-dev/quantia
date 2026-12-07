-- APRENDIZAJE-02.7: review-only DDL, NOT a deployed migration.
-- Apply only after staging validation, security review and approval.
-- Existing row-level owner policies and activity scoring stay unchanged.
-- This field is CLIENT-REPORTED telemetry, never trusted ObjectiveActivity.
-- Do not promote receipt timestamps, missing hints or historical answers into proof.
alter table public.user_question_activity
  add column if not exists learning_observation_v1 jsonb;

create or replace function private.capture_question_learning_observation_v1()
returns trigger language plpgsql security invoker
set search_path = pg_catalog
as $$
declare
  incoming jsonb := new.learning_observation_v1;
  previous jsonb := null;
  first_pick jsonb := null;
  final_pick jsonb := null;
  old_first jsonb := null;
  old_final jsonb := null;
  marks boolean := false;
  notes boolean := false;
  correction boolean := false;
  changed boolean := false;
  cleared boolean := false;
  conflict boolean := false;
  signals jsonb := '[]'::jsonb;
begin
  if new.curriculum is distinct from 'gv_adm_c1_2026'
    or new.surface is null or new.surface not in ('test','mistake-review') then
    new.learning_observation_v1 := null;
    return new;
  end if;
  if tg_op='UPDATE' then
    -- Do not associate reports with a different learner, session or question.
    if row(new.event_id,new.user_id,new.curriculum,new.session_id,new.question_id,new.surface)
       is distinct from row(old.event_id,old.user_id,old.curriculum,old.session_id,old.question_id,old.surface) then
      new.learning_observation_v1 := null;
      return new;
    end if;
    previous := old.learning_observation_v1;
  end if;

  -- Missing/malformed telemetry must not break ordinary question activity.
  if incoming is null or jsonb_typeof(incoming) is distinct from 'object'
    or incoming->'version' is distinct from '1'::jsonb or octet_length(incoming::text)>2048 then
    new.learning_observation_v1 := previous;
    return new;
  end if;

  if jsonb_typeof(incoming->'firstSelection')='object'
    and incoming#>>'{firstSelection,option}' in ('a','b','c','d')
    and incoming#>>'{firstSelection,at}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$' then
    first_pick := jsonb_build_object('option',incoming#>>'{firstSelection,option}','at',incoming#>>'{firstSelection,at}');
  end if;
  if jsonb_typeof(incoming->'submittedSelection')='object'
    and incoming#>>'{submittedSelection,option}' in ('a','b','c','d')
    and incoming#>>'{submittedSelection,at}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$' then
    final_pick := jsonb_build_object('option',incoming#>>'{submittedSelection,option}','at',incoming#>>'{submittedSelection,at}');
  end if;
  if jsonb_typeof(incoming->'supportSignals')='array' then
    marks := incoming->'supportSignals' ? 'saved_marks_visible';
    notes := incoming->'supportSignals' ? 'saved_note_opened';
    correction := incoming->'supportSignals' ? 'mistake_review';
  end if;
  changed := coalesce(incoming->'selectionChanged'='true'::jsonb,false);
  cleared := coalesce(incoming->'clearedAfterSelection'='true'::jsonb,false);

  if previous is not null then
    old_first := nullif(previous->'firstSelection','null'::jsonb);
    old_final := nullif(previous->'submittedSelection','null'::jsonb);
    conflict := coalesce(previous->'ingestConflict'='true'::jsonb,false);
    -- Preserve the first server-received report rather than trusting a
    -- retrospective claim that an earlier browser timestamp proves novelty.
    if old_first is not null then
      if first_pick is not null and first_pick is distinct from old_first then conflict:=true; end if;
      first_pick := old_first;
    elsif old_final is not null and first_pick is not null then
      conflict := true;
      first_pick := null;
    end if;
    if old_final is not null then
      if final_pick is not null and final_pick is distinct from old_final then conflict:=true; end if;
      final_pick := old_final;
    end if;
    marks := marks or coalesce(previous->'supportSignals' ? 'saved_marks_visible',false);
    notes := notes or coalesce(previous->'supportSignals' ? 'saved_note_opened',false);
    correction := correction or coalesce(previous->'supportSignals' ? 'mistake_review',false);
    changed := changed or coalesce(previous->'selectionChanged'='true'::jsonb,false);
    cleared := cleared or coalesce(previous->'clearedAfterSelection'='true'::jsonb,false);
  end if;
  changed := changed or coalesce(first_pick->>'option'<>final_pick->>'option',false);
  if marks then signals:=signals||jsonb_build_array('saved_marks_visible'); end if;
  if notes then signals:=signals||jsonb_build_array('saved_note_opened'); end if;
  if correction or new.surface='mistake-review' then signals:=signals||jsonb_build_array('mistake_review'); end if;
  new.learning_observation_v1 := jsonb_build_object(
    'version',1,'firstSelection',first_pick,'submittedSelection',final_pick,
    'selectionChanged',changed,'clearedAfterSelection',cleared,'supportSignals',signals,
    'ingestConflict',conflict,
    'firstReportReceivedAt',coalesce(previous->'firstReportReceivedAt',to_jsonb(statement_timestamp()))
  );
  return new;
end;
$$;
revoke all on function private.capture_question_learning_observation_v1() from public, anon, authenticated;
drop trigger if exists user_question_activity_learning_observation_v1 on public.user_question_activity;
create trigger user_question_activity_learning_observation_v1
before insert or update on public.user_question_activity
for each row execute function private.capture_question_learning_observation_v1();

comment on column public.user_question_activity.learning_observation_v1 is
'Untrusted client observation. Server receipt is not a trusted exposure or answer timestamp. Never use as verified mastery evidence.';
