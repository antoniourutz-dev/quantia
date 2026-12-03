-- Single-roundtrip lightweight bootstrap RPC for C1 Personal Coach ("Tu sesión de hoy").
-- Returns only planning metadata (IDs, topic/section refs, cases, and user test activity)
-- without question stems, options, or editorial explanations (~95% smaller payload),
-- running as SECURITY INVOKER so every table read enforces the caller's exact RLS policies.

CREATE INDEX IF NOT EXISTS preguntas_c1_approved_origin_idx
  ON public.preguntas (curriculum_key, audit_status, question_origin, numero, id)
  WHERE curriculum_key = 'gv_adm_c1_2026' AND audit_status = 'approved';

CREATE OR REPLACE FUNCTION public.get_c1_personal_coach_bootstrap(
  p_origin_preference text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_pref text := lower(btrim(coalesce(p_origin_preference, 'all')));
  v_origins text[];
  v_include_external boolean;
  v_practical_ids text[];
  v_topics jsonb := '[]'::jsonb;
  v_theory jsonb := '[]'::jsonb;
  v_external jsonb := '[]'::jsonb;
  v_cases jsonb := '[]'::jsonb;
  v_activity jsonb := '[]'::jsonb;
  v_unread_constitution boolean := false;
  v_practical_unavailable boolean := false;
  v_manual_doc_id uuid;
  v_manual_ver_id uuid;
  v_total_cases integer := 0;
  v_complete_cases integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF v_pref = 'own' THEN
    v_origins := ARRAY['own'];
    v_include_external := false;
  ELSIF v_pref = 'external' THEN
    v_origins := ARRAY['academy', 'official'];
    v_include_external := true;
  ELSE
    v_origins := ARRAY['own', 'academy', 'official'];
    v_include_external := true;
  END IF;

  -- Fail-closed classification of practical-case questions (existing SECURITY DEFINER helper).
  v_practical_ids := public.c1_practical_question_ids();
  IF v_practical_ids IS NULL THEN
    RAISE EXCEPTION 'No se ha podido verificar la separación entre teoría y casos prácticos.';
  END IF;

  -- 1. C1 topics catalog (minimal fields)
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', st.id::text,
        'topic_number', st.topic_number,
        'title', st.title
      )
      ORDER BY st.topic_number
    ),
    '[]'::jsonb
  )
  INTO v_topics
  FROM public.study_topics st
  WHERE st.curriculum_key = 'gv_adm_c1_2026';

  -- 2. Approved C1 theory question metadata only (no stems, options, or editorial text)
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id::text,
        'number', p.numero,
        'topicId', p.study_topic_id::text,
        'sectionKey', nullif(btrim(coalesce(p.study_section_key, '')), ''),
        'lawRef', nullif(btrim(coalesce(p.ley_referencia, '')), ''),
        'originKey', nullif(btrim(coalesce(p.origin_item_key, '')), ''),
        'origin', p.question_origin::text
      )
      ORDER BY p.numero NULLS LAST, p.id
    ),
    '[]'::jsonb
  )
  INTO v_theory
  FROM public.preguntas p
  WHERE p.curriculum_key = 'gv_adm_c1_2026'
    AND p.audit_status::text = 'approved'
    AND p.question_origin::text = ANY(v_origins)
    AND lower(btrim(coalesce(p.respuesta_correcta::text, ''))) IN ('a', 'b', 'c', 'd', '1', '2', '3', '4')
    AND NOT (p.id::text = ANY(v_practical_ids));

  -- 3. Owner-scoped external preview metadata (if preference allows and table exists)
  IF v_include_external AND to_regclass('public.external_question_preview') IS NOT NULL THEN
    BEGIN
      EXECUTE $ext$
        SELECT coalesce(
          jsonb_agg(
            jsonb_build_object(
              'originItemKey', e.origin_item_key,
              'topicNumber', e.topic_number,
              'number', e.original_number,
              'lawRef', nullif(btrim(coalesce(e.law_reference, '')), '')
            )
            ORDER BY e.topic_number, e.original_number NULLS LAST, e.origin_item_key
          ),
          '[]'::jsonb
        )
        FROM public.external_question_preview e
        WHERE lower(btrim(coalesce(e.answer, ''))) IN ('a', 'b', 'c', 'd')
      $ext$
      INTO v_external;
    EXCEPTION
      WHEN insufficient_privilege OR undefined_table THEN
        v_external := '[]'::jsonb;
    END;
  END IF;

  -- 4. Unread Tema 1 manual v1.5 check (1-row lookup)
  BEGIN
    SELECT d.id, v.id
    INTO v_manual_doc_id, v_manual_ver_id
    FROM public.study_topics st
    JOIN public.study_documents d ON d.topic_id = st.id AND d.kind = 'manual'
    JOIN public.study_document_versions v ON v.document_id = d.id AND v.status = 'published' AND v.version = '1.5'
    WHERE st.curriculum_key = 'gv_adm_c1_2026'
      AND st.topic_number = 1
      AND st.status IN ('published', 'draft')
    LIMIT 1;

    IF v_manual_doc_id IS NOT NULL AND v_manual_ver_id IS NOT NULL THEN
      v_unread_constitution := NOT EXISTS (
        SELECT 1
        FROM public.user_study_progress usp
        WHERE usp.user_id = v_user
          AND usp.document_id = v_manual_doc_id
          AND usp.version_id = v_manual_ver_id
          AND (coalesce(usp.progress, 0) > 0 OR usp.completed_at IS NOT NULL)
      );
    END IF;
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table THEN
      v_unread_constitution := false;
  END;

  -- 5. Published C1 practical cases validated against approved practical questions
  BEGIN
    WITH published_cases AS (
      SELECT
        c.id,
        c.curriculum_key,
        c.case_number,
        c.title,
        c.statement,
        c.source_title,
        c.source_pages
      FROM public.practical_cases c
      WHERE c.curriculum_key = 'gv_adm_c1_2026'
        AND c.status = 'published'
    ),
    case_links AS (
      SELECT
        l.case_id,
        count(*)::integer AS linked_count,
        array_agg(l.question_id::text ORDER BY l.position) AS ordered_qids,
        bool_and(
          p.id IS NOT NULL
          AND p.id::text = ANY(v_practical_ids)
          AND p.audit_status::text = 'approved'
          AND p.question_origin::text = ANY(v_origins)
          AND lower(btrim(coalesce(p.respuesta_correcta::text, ''))) IN ('a', 'b', 'c', 'd', '1', '2', '3', '4')
        ) AS all_questions_valid
      FROM public.practical_case_questions l
      JOIN published_cases pc ON pc.id = l.case_id
      LEFT JOIN public.preguntas p ON p.id = l.question_id
      GROUP BY l.case_id
    ),
    evaluated AS (
      SELECT
        pc.*,
        coalesce(cl.linked_count, 0) AS linked_count,
        coalesce(cl.ordered_qids, ARRAY[]::text[]) AS ordered_qids,
        (coalesce(cl.linked_count, 0) > 0 AND coalesce(cl.all_questions_valid, false)) AS is_complete
      FROM published_cases pc
      LEFT JOIN case_links cl ON cl.case_id = pc.id
    )
    SELECT
      count(*)::integer,
      count(*) FILTER (WHERE is_complete)::integer,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'case', jsonb_build_object(
              'id', e.id::text,
              'curriculum_key', e.curriculum_key,
              'case_number', e.case_number,
              'title', e.title,
              'statement', e.statement,
              'source_title', e.source_title,
              'source_pages', coalesce(to_jsonb(e.source_pages), '[]'::jsonb),
              'practical_case_questions', jsonb_build_array(jsonb_build_object('count', e.linked_count))
            ),
            'questionIds', to_jsonb(e.ordered_qids)
          )
          ORDER BY e.case_number
        ) FILTER (WHERE e.is_complete),
        '[]'::jsonb
      )
    INTO v_total_cases, v_complete_cases, v_cases
    FROM evaluated e;

    v_practical_unavailable := (v_complete_cases <> v_total_cases);
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table THEN
      v_cases := '[]'::jsonb;
      v_practical_unavailable := true;
  END;

  -- 6. User scored test activity for C1 (uses composite index on user_question_activity)
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'eventId', a.event_id::text,
        'sessionId', a.session_id::text,
        'questionId', a.question_id::text,
        'answeredAt', a.answered_at,
        'isCorrect', a.is_correct
      )
    ),
    '[]'::jsonb
  )
  INTO v_activity
  FROM (
    SELECT DISTINCT ON (uqa.event_id)
      uqa.event_id,
      uqa.session_id,
      uqa.question_id,
      uqa.answered_at,
      uqa.is_correct
    FROM public.user_question_activity uqa
    WHERE uqa.user_id = v_user
      AND uqa.curriculum = 'gv_adm_c1_2026'
      AND uqa.surface = 'test'
      AND uqa.is_correct IS NOT NULL
      AND uqa.answered_at IS NOT NULL
    ORDER BY uqa.event_id, uqa.answered_at DESC
  ) a;

  RETURN jsonb_build_object(
    'topics', v_topics,
    'theory', v_theory,
    'external', v_external,
    'unreadConstitution', v_unread_constitution,
    'cases', v_cases,
    'practicalUnavailable', v_practical_unavailable,
    'activity', v_activity
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.get_c1_personal_coach_bootstrap(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_c1_personal_coach_bootstrap(text) TO authenticated;

DO $verify$
DECLARE
  u uuid;
  payload jsonb;
BEGIN
  FOR u IN
    SELECT DISTINCT uqa.user_id
    FROM public.user_question_activity uqa
    WHERE uqa.curriculum = 'gv_adm_c1_2026'
    LIMIT 3
  LOOP
    PERFORM set_config('statement_timeout', '5000', true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', u)::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', u::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    SELECT public.get_c1_personal_coach_bootstrap('all') INTO payload;

    EXECUTE 'RESET ROLE';

    IF payload IS NULL
       OR jsonb_typeof(payload -> 'topics') <> 'array'
       OR jsonb_typeof(payload -> 'theory') <> 'array'
       OR jsonb_typeof(payload -> 'cases') <> 'array'
       OR jsonb_typeof(payload -> 'activity') <> 'array' THEN
      RAISE EXCEPTION 'C1 personal coach bootstrap verification failed for user %', u;
    END IF;
  END LOOP;
END
$verify$;

NOTIFY pgrst, 'reload schema';
