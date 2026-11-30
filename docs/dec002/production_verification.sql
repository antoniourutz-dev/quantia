-- Production-only verification blocks executed with the recorded DEC002 migrations.
-- The study-progress verification uses a rolled-back subtransaction. Do not execute against an empty database.
-- 20261130195243 kuantia_dec002_c1_observed_metrics
DO $verify$
DECLARE u uuid; d record; expected_n bigint; expected_correct bigint; expected_seen bigint; tested integer:=0;
BEGIN
  FOR u IN SELECT DISTINCT x.user_id FROM public.student_opposition_access x JOIN public.oppositions o ON o.id=x.opposition_id
    WHERE o.slug='gv-administrativo-c1-2026' AND NOT EXISTS(SELECT 1 FROM app.user_roles r WHERE r.user_id=x.user_id AND r.role='admin')
    AND NOT EXISTS(SELECT 1 FROM public.quantia_admin_permissions p WHERE p.user_id=x.user_id)
  LOOP
    PERFORM set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u)::text,true);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    SELECT count(*),count(*) filter(where is_correct),count(distinct question_id)
      INTO expected_n,expected_correct,expected_seen
      FROM (SELECT DISTINCT ON (coalesce(e.session_id::text,e.id::text),e.question_id) e.question_id,e.is_correct
        FROM app.question_attempt_events e JOIN app.assignment_scoped_questions p ON p.id::text=e.question_id
        WHERE e.user_id=u AND e.curriculum='gv_adm_c1_2026' AND nullif(btrim(e.selected_option),'') IS NOT NULL
          AND e.is_correct IS NOT NULL AND app.pregunta_row_matches_practice_curriculum(p,'gv_adm_c1_2026')
        ORDER BY coalesce(e.session_id::text,e.id::text),e.question_id,e.answered_at DESC NULLS LAST,e.created_at DESC NULLS LAST,e.id DESC) ev;
    SELECT total_questions,seen_questions,observed_accuracy_n,observed_accuracy_rate,coverage_rate INTO d FROM app.get_readiness_dashboard_v2('gv_adm_c1_2026',NULL);
    IF d.observed_accuracy_n IS DISTINCT FROM expected_n OR d.seen_questions IS DISTINCT FROM expected_seen OR
       d.observed_accuracy_rate IS DISTINCT FROM coalesce(round(expected_correct::numeric/nullif(expected_n,0),4),0)
       OR d.coverage_rate IS DISTINCT FROM coalesce(round(expected_seen::numeric/nullif(d.total_questions,0),4),0)
       THEN RAISE EXCEPTION 'DEC002 observed metrics assertion failed'; END IF;
    tested:=tested+1;
  END LOOP;
  IF tested=0 THEN RAISE EXCEPTION 'DEC002 no eligible test accounts'; END IF;
  IF has_function_privilege('anon','app.get_readiness_dashboard_v2(text,uuid)','EXECUTE') OR has_function_privilege('anon','app.list_registered_players()','EXECUTE') OR has_function_privilege('anon','app.get_public_guest_practice_batch(text,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'DEC001 regression'; END IF;
END $verify$;

-- 20261130195743 kuantia_dec002_preserve_study_progress
DO $verify$
DECLARE u uuid; doc uuid; old_v uuid; new_v uuid; r public.user_study_progress; archive_count bigint; checked boolean:=false;
BEGIN
 SELECT p.user_id,p.document_id,p.version_id,v.id INTO u,doc,old_v,new_v
 FROM public.user_study_progress p
 JOIN public.study_document_versions v ON v.document_id=p.document_id AND v.status='published' AND v.id<>p.version_id
 JOIN public.study_documents d ON d.id=p.document_id JOIN public.study_topics t ON t.id=d.topic_id AND t.status='published'
 JOIN public.student_opposition_access a ON a.user_id=p.user_id AND a.opposition_id=t.opposition_id
 WHERE NOT EXISTS(SELECT 1 FROM app.user_roles ur WHERE ur.user_id=p.user_id AND ur.role='admin')
 LIMIT 1;
 IF u IS NULL THEN RAISE EXCEPTION 'DEC002 no eligible progress test row'; END IF;
 BEGIN
  PERFORM set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u)::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM set_config('request.jwt.claim.sub',u::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT * INTO r FROM public.save_user_study_progress(doc,new_v,0.3,'test',NULL);
  IF r.version_id<>new_v OR r.progress<>0.3 OR r.completed_at IS NOT NULL THEN RAISE EXCEPTION 'DEC002 changed version failed'; END IF;
  SELECT * INTO r FROM public.save_user_study_progress(doc,new_v,0.1,'test',NULL);
  IF r.progress<>0.3 THEN RAISE EXCEPTION 'DEC002 progress regression'; END IF;
  SELECT * INTO r FROM public.save_user_study_progress(doc,new_v,0.3,'test',TRUE);
  IF r.completed_at IS NULL OR r.progress<>1 THEN RAISE EXCEPTION 'DEC002 completion failed'; END IF;
  SELECT * INTO r FROM public.save_user_study_progress(doc,new_v,0.2,'test',NULL);
  IF r.completed_at IS NULL OR r.progress<>1 THEN RAISE EXCEPTION 'DEC002 autosave erased completion'; END IF;
  SELECT * INTO r FROM public.save_user_study_progress(doc,new_v,1,'test',FALSE);
  IF r.completed_at IS NOT NULL OR r.progress<>1 THEN RAISE EXCEPTION 'DEC002 unmark failed'; END IF;
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO archive_count FROM private.kuantia_study_progress_history WHERE user_id=u AND document_id=doc AND version_id=old_v;
  IF archive_count<>1 THEN RAISE EXCEPTION 'DEC002 archive failed'; END IF;
  RAISE EXCEPTION 'rollback synthetic progress test' USING ERRCODE='ZX002';
 EXCEPTION WHEN SQLSTATE 'ZX002' THEN checked:=true;
 END;
 IF NOT checked OR has_function_privilege('anon','public.save_user_study_progress(uuid,uuid,numeric,text,boolean)','EXECUTE') OR has_table_privilege('authenticated','private.kuantia_study_progress_history','SELECT') THEN RAISE EXCEPTION 'DEC002 progress permissions assertion failed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.user_study_progress WHERE user_id=u AND document_id=doc AND version_id=old_v) THEN RAISE EXCEPTION 'DEC002 test rollback failed'; END IF;
END $verify$;

-- 20261130200222 kuantia_dec002_c1_recovery_and_streak
DO $verify$
DECLARE u uuid; summary jsonb; expected_failed bigint; expected_corrected bigint; checks integer:=0;
BEGIN
 FOR u IN SELECT DISTINCT x.user_id FROM public.student_opposition_access x JOIN public.oppositions o ON o.id=x.opposition_id WHERE o.slug='gv-administrativo-c1-2026' AND NOT EXISTS(SELECT 1 FROM app.user_roles r WHERE r.user_id=x.user_id AND r.role='admin') AND NOT EXISTS(SELECT 1 FROM public.quantia_admin_permissions p WHERE p.user_id=x.user_id)
 LOOP
  PERFORM set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u)::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM set_config('request.jwt.claim.sub',u::text,true);
  WITH history AS (SELECT e.question_id,max(e.answered_at) FILTER(WHERE NOT e.is_correct) AS last_wrong,max(e.answered_at) FILTER(WHERE e.is_correct) AS last_right FROM app.question_attempt_events e JOIN app.assignment_scoped_questions p ON p.id::text=e.question_id WHERE e.user_id=u AND e.curriculum='gv_adm_c1_2026' AND nullif(btrim(e.selected_option),'') IS NOT NULL AND e.is_correct IS NOT NULL GROUP BY e.question_id)
  SELECT count(*) FILTER(WHERE last_wrong IS NOT NULL),count(*) FILTER(WHERE last_right>last_wrong) INTO expected_failed,expected_corrected FROM history;
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT app.get_c1_observed_practice_summary() INTO summary;
  EXECUTE 'RESET ROLE';
  IF (summary->>'totalFailed')::bigint<>expected_failed OR (summary->>'recovered')::bigint+(summary->>'recovering')::bigint<>expected_corrected OR (summary->>'recovered')::bigint+(summary->>'recovering')::bigint+(summary->>'pending')::bigint+(summary->>'reincident')::bigint<>expected_failed THEN RAISE EXCEPTION 'DEC002 recovery assertion failed'; END IF;
  checks:=checks+1;
 END LOOP;
 IF checks=0 OR has_function_privilege('anon','app.get_c1_observed_practice_summary()','EXECUTE') THEN RAISE EXCEPTION 'DEC002 summary security or test assertion failed'; END IF;
END $verify$;

