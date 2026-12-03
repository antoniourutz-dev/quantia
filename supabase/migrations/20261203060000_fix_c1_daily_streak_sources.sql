-- Align C1 daily streak calculation with all scorable test activity:
-- 1. Include fallback timestamp coalesce(answered_at, created_at) for question_attempt_events.
-- 2. Union answered test activity from public.user_question_activity (surface = 'test', is_correct IS NOT NULL)
--    so partial/unclosed tests and C1 external-preview tests mark the active day consistently with the calendar.
-- 3. Keep DEC-002 recovery counters strictly sourced from scoped question_attempt_events.
-- 4. Add composite index on public.user_question_activity for instant streak queries.

CREATE INDEX IF NOT EXISTS user_question_activity_user_curriculum_surface_answered_idx
  ON public.user_question_activity (user_id, curriculum, surface, answered_at DESC);

CREATE OR REPLACE FUNCTION app.get_c1_observed_practice_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_summary jsonb;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  WITH scoped_c1 AS MATERIALIZED (
    SELECT p.id::text AS question_id
    FROM app.assignment_scoped_questions p
    WHERE p.id IS NOT NULL
      AND replace(lower(btrim(coalesce(nullif(btrim(p.curriculum_key), ''), nullif(btrim(p.curriculum), ''), ''))), '-', '_') = 'gv_adm_c1_2026'
  ),
  event_rows AS (
    SELECT DISTINCT ON (coalesce(e.session_id::text, e.id::text), e.question_id)
      e.id,
      e.question_id,
      e.is_correct,
      e.answered_at,
      e.created_at
    FROM app.question_attempt_events e
    JOIN scoped_c1 p ON p.question_id = e.question_id
    WHERE e.user_id = v_user
      AND e.curriculum = 'gv_adm_c1_2026'
      AND nullif(btrim(e.selected_option), '') IS NOT NULL
      AND e.is_correct IS NOT NULL
    ORDER BY coalesce(e.session_id::text, e.id::text), e.question_id,
      e.answered_at DESC NULLS LAST, e.created_at DESC NULLS LAST, e.id DESC
  ),
  ordered AS (
    SELECT *, row_number() OVER (PARTITION BY question_id ORDER BY answered_at NULLS FIRST, created_at NULLS FIRST, id) AS pos
    FROM event_rows
  ),
  per_question AS (
    SELECT
      question_id,
      count(*) FILTER (WHERE NOT is_correct) AS wrong_count,
      max(pos) FILTER (WHERE NOT is_correct) AS last_error,
      max(pos) AS last_pos
    FROM ordered
    GROUP BY question_id
  ),
  recovery AS (
    SELECT
      count(*) FILTER (WHERE wrong_count > 0) AS total_failed,
      count(*) FILTER (WHERE wrong_count > 0 AND last_pos - last_error >= 2) AS recovered,
      count(*) FILTER (WHERE wrong_count > 0 AND last_pos - last_error = 1) AS recovering,
      count(*) FILTER (WHERE wrong_count = 1 AND last_pos = last_error) AS pending,
      count(*) FILTER (WHERE wrong_count >= 2 AND last_pos = last_error) AS reincident
    FROM per_question
  ),
  active_days AS (
    SELECT day
    FROM (
      SELECT timezone('Europe/Madrid', coalesce(answered_at, created_at))::date AS day
      FROM event_rows
      WHERE coalesce(answered_at, created_at) IS NOT NULL
      UNION
      SELECT timezone('Europe/Madrid', coalesce(uqa.answered_at, uqa.viewed_at))::date AS day
      FROM public.user_question_activity uqa
      WHERE uqa.user_id = v_user
        AND replace(lower(btrim(coalesce(uqa.curriculum, ''))), '-', '_') IN ('gv_adm_c1_2026', 'gv_administrativo_c1_2026')
        AND uqa.surface = 'test'
        AND uqa.is_correct IS NOT NULL
        AND coalesce(uqa.answered_at, uqa.viewed_at) IS NOT NULL
    ) all_days
    WHERE day IS NOT NULL
      AND day <= timezone('Europe/Madrid', now())::date
  ),
  day_order AS (
    SELECT day, max(day) OVER () AS latest, row_number() OVER (ORDER BY day DESC) AS rn
    FROM active_days
  ),
  streak AS (
    SELECT count(*) FILTER (
      WHERE latest >= timezone('Europe/Madrid', now())::date - 1
        AND day = latest - (rn - 1)::integer
    ) AS days
    FROM day_order
  )
  SELECT jsonb_build_object(
    'totalFailed', coalesce(r.total_failed, 0),
    'recovered', coalesce(r.recovered, 0),
    'recovering', coalesce(r.recovering, 0),
    'pending', coalesce(r.pending, 0),
    'reincident', coalesce(r.reincident, 0),
    'streak', coalesce(s.days, 0)
  )
  INTO v_summary
  FROM recovery r
  CROSS JOIN streak s;

  RETURN v_summary;
END
$fn$;

REVOKE ALL ON FUNCTION app.get_c1_observed_practice_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.get_c1_observed_practice_summary() TO authenticated;

DO $verify$
DECLARE
  u uuid;
  summary jsonb;
BEGIN
  FOR u IN
    SELECT DISTINCT e.user_id
    FROM app.question_attempt_events e
    WHERE e.curriculum = 'gv_adm_c1_2026'
    LIMIT 5
  LOOP
    PERFORM set_config('statement_timeout', '5000', true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', u)::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', u::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    SELECT app.get_c1_observed_practice_summary() INTO summary;

    EXECUTE 'RESET ROLE';

    IF summary IS NULL OR (summary ->> 'streak')::bigint < 0 THEN
      RAISE EXCEPTION 'C1 streak verification failed for user %', u;
    END IF;
    IF (summary ->> 'recovered')::bigint + (summary ->> 'recovering')::bigint
       + (summary ->> 'pending')::bigint + (summary ->> 'reincident')::bigint
       <> (summary ->> 'totalFailed')::bigint THEN
      RAISE EXCEPTION 'C1 recovery breakdown mismatch for user %', u;
    END IF;
  END LOOP;
END
$verify$;

NOTIFY pgrst, 'reload schema';
