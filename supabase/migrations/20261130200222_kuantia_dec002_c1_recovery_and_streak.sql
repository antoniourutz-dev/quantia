-- DEC002 C1: factual recovery and streak from complete, scoped response history.
CREATE FUNCTION app.get_c1_observed_practice_summary()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid(); v_summary jsonb;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE='42501'; END IF;
 WITH event_rows AS (
   SELECT DISTINCT ON (coalesce(e.session_id::text,e.id::text),e.question_id)
     e.id,e.question_id,e.is_correct,e.answered_at,e.created_at
   FROM app.question_attempt_events e
   JOIN app.assignment_scoped_questions p ON p.id::text=e.question_id
   WHERE e.user_id=v_user AND e.curriculum='gv_adm_c1_2026'
     AND nullif(btrim(e.selected_option),'') IS NOT NULL AND e.is_correct IS NOT NULL
     AND app.pregunta_row_matches_practice_curriculum(p,'gv_adm_c1_2026')
   ORDER BY coalesce(e.session_id::text,e.id::text),e.question_id,e.answered_at DESC NULLS LAST,e.created_at DESC NULLS LAST,e.id DESC
 ), ordered AS (
   SELECT *,row_number() OVER(PARTITION BY question_id ORDER BY answered_at NULLS FIRST,created_at NULLS FIRST,id) AS pos
   FROM event_rows
 ), per_question AS (
   SELECT question_id,count(*) FILTER(WHERE NOT is_correct) AS wrong_count,
     max(pos) FILTER(WHERE NOT is_correct) AS last_error,max(pos) AS last_pos
   FROM ordered GROUP BY question_id
 ), recovery AS (
   SELECT count(*) FILTER(WHERE wrong_count>0) AS total_failed,
     count(*) FILTER(WHERE wrong_count>0 AND last_pos-last_error>=2) AS recovered,
     count(*) FILTER(WHERE wrong_count>0 AND last_pos-last_error=1) AS recovering,
     count(*) FILTER(WHERE wrong_count=1 AND last_pos=last_error) AS pending,
     count(*) FILTER(WHERE wrong_count>=2 AND last_pos=last_error) AS reincident
   FROM per_question
 ), active_days AS (
   SELECT DISTINCT timezone('Europe/Madrid',answered_at)::date AS day
   FROM event_rows WHERE answered_at IS NOT NULL
     AND timezone('Europe/Madrid',answered_at)::date<=timezone('Europe/Madrid',now())::date
 ), day_order AS (
   SELECT day,max(day) OVER() AS latest,row_number() OVER(ORDER BY day DESC) AS rn FROM active_days
 ), streak AS (
   SELECT count(*) FILTER(WHERE latest>=timezone('Europe/Madrid',now())::date-1 AND day=latest-(rn-1)::integer) AS days FROM day_order
 )
 SELECT jsonb_build_object('totalFailed',r.total_failed,'recovered',r.recovered,'recovering',r.recovering,'pending',r.pending,'reincident',r.reincident,'streak',s.days)
 INTO v_summary FROM recovery r CROSS JOIN streak s;
 RETURN v_summary;
END $fn$;
REVOKE ALL ON FUNCTION app.get_c1_observed_practice_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app.get_c1_observed_practice_summary() TO authenticated;

NOTIFY pgrst,'reload schema';
