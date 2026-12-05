-- Extend the existing, individually granted C1 pilot to topics 01–34.
-- The pilot access function, grants, question text, manuals, cases and all
-- learner history stay unchanged. Reviewed legacy notes are not removed.
--
-- Depends on the deployed GOLD journey/section RPCs. These guards prevent a
-- stale migration from silently replacing a newer eligibility/access policy.
DO $guard$
BEGIN
  IF md5(pg_get_functiondef('private.gold_pilot_allowed_v1()'::regprocedure))
       <> '901e2d944f97417027d25271a451b15c'
     OR md5(pg_get_functiondef('private.gold_training_eligible_ids_v1()'::regprocedure))
       <> '7cb70c96c83a9880b982d66aa3e3e157' THEN
    RAISE EXCEPTION 'GOLD access or eligibility changed; review this migration again';
  END IF;
  IF (SELECT pg_get_constraintdef(oid)
      FROM pg_constraint
      WHERE conrelid='gold_learning_internal.journeys'::regclass
        AND conname='journeys_check') IS DISTINCT FROM
    'CHECK (((kind <> ''focus''::text) OR ((focus_question_id IS NOT NULL) AND (family IS NOT NULL) AND ((topic_number >= 1) AND (topic_number <= 11)) AND (manual_version_id IS NOT NULL) AND (manual_anchor IS NOT NULL))))' THEN
    RAISE EXCEPTION 'GOLD journey topic constraint changed; review this migration again';
  END IF;
END
$guard$;

-- Keep this predicate aligned with hasGoldManualAnchor in goldCoachPlan.ts:
-- one exact literal anchor in the whole published body, on an ATX heading or
-- a complete standalone bold title. An optional trailing code must match.
-- The whitespace classes below match JavaScript trim()/\s, including NBSP.
CREATE FUNCTION private.gold_manual_anchors_v1(p_body_md text)
RETURNS SETOF text
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
SECURITY INVOKER
SET search_path = ''
ROWS 100
AS $function$
  WITH unique_tags AS MATERIALIZED (
    SELECT matches[1] AS anchor
    FROM regexp_matches(p_body_md,'<a id="(T[0-9]{2}-E[0-9]{2}-R[0-9]{3})"></a>','g') AS matches
    GROUP BY matches[1]
    HAVING count(*)=1
  ), lines AS MATERIALIZED (
    SELECT line,
      regexp_match(
        line,
        '^\*\*([^*<>`\r\n]+)\*\*[ \t]+<a id="(T[0-9]{2}-E[0-9]{2}-R[0-9]{3})"></a>(?:[ \t]*`(R[0-9]{3})`)?[ \t]*$'
      ) AS bold
    FROM regexp_split_to_table(p_body_md,E'\\r?\\n') AS split(line)
    WHERE line ~ $rx$^#{1,6}[\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]$rx$
      OR line LIKE '**%'
  ), headings AS (
    SELECT matches[1] AS anchor
    FROM lines
    CROSS JOIN LATERAL regexp_matches(
      line,'<a id="(T[0-9]{2}-E[0-9]{2}-R[0-9]{3})"></a>','g'
    ) AS matches
    WHERE line ~ $rx$^#{1,6}[\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]$rx$
    UNION ALL
    SELECT bold[2] AS anchor
    FROM lines
    WHERE bold IS NOT NULL
      AND bold[1] ~ $rx$[^\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]$rx$
      AND (bold[3] IS NULL OR bold[3]=right(bold[2],4))
  )
  SELECT DISTINCT h.anchor
  FROM headings h JOIN unique_tags u ON u.anchor=h.anchor
$function$;

REVOKE ALL ON FUNCTION private.gold_manual_anchors_v1(text)
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION private.gold_manual_anchors_v1(text) IS
  'Exact, unique published GOLD heading anchors; parsed once per current manual by the eligibility selector.';

CREATE FUNCTION private.gold_manual_anchor_exists_v1(p_body_md text, p_anchor text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT p_anchor ~ '^T[0-9]{2}-E[0-9]{2}-R[0-9]{3}$'
    AND EXISTS (
      SELECT 1 FROM private.gold_manual_anchors_v1(p_body_md) AS anchors(anchor)
      WHERE anchor=p_anchor
    )
$function$;

REVOKE ALL ON FUNCTION private.gold_manual_anchor_exists_v1(text,text)
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION private.gold_manual_anchor_exists_v1(text,text) IS
  'Exact, unique published GOLD heading anchor; ATX or standalone bold title only. Internal eligibility predicate.';

-- CREATE OR REPLACE preserves the existing function owner and EXECUTE ACL.
-- No caller can widen the pool: every load and journey action uses this same
-- selector, and the unchanged access gate still requires the sole pilot grant.
CREATE OR REPLACE FUNCTION private.gold_training_eligible_ids_v1()
RETURNS SETOF bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH access AS MATERIALIZED (
    SELECT private.gold_pilot_allowed_v1() AS allowed
  ), manuals AS MATERIALIZED (
    SELECT v.id, v.body_md
    FROM public.study_topics t
    JOIN public.study_documents d ON d.topic_id=t.id AND d.kind='manual'
    JOIN public.study_document_versions v ON v.document_id=d.id AND v.status='published'
    CROSS JOIN access a
    WHERE a.allowed
      AND t.curriculum_key='gv_adm_c1_2026'
      AND t.opposition_id='d6414eb0-9de5-4180-a01f-ad2ce932166f'::uuid
      AND t.status='published' AND t.topic_number BETWEEN 1 AND 34
      AND (SELECT count(*) FROM public.study_document_versions v2
           WHERE v2.document_id=d.id AND v2.status='published')=1
  ), published_anchors AS MATERIALIZED (
    SELECT m.id AS version_id, anchors.anchor
    FROM manuals m
    CROSS JOIN LATERAL private.gold_manual_anchors_v1(m.body_md) AS anchors(anchor)
  ), reserved AS MATERIALIZED (
    SELECT m.live_question_id, m.origin_item_key,
      CASE WHEN nullif(btrim(m.question_text),'') IS NOT NULL
        THEN lower(regexp_replace(btrim(m.question_text),'[[:space:]]+',' ','g'))
      END AS normalized_text
    FROM oposik_editorial.master_question_intake m
    CROSS JOIN access a
    WHERE a.allowed
      AND m.topic_code LIKE 'GV-ADM-C1-2026-%'
      AND (m.usage_kind IN ('assessment','reserve') OR m.selection_decision ILIKE 'RESERVA%')
  ), candidates AS MATERIALIZED (
  SELECT DISTINCT p.id, v.id AS version_id, f.g->>'rule_id' AS anchor
  FROM public.preguntas p
  JOIN public.study_topics t ON t.id=p.study_topic_id
  JOIN public.study_documents d ON d.topic_id=t.id AND d.kind='manual'
  JOIN public.study_document_versions v ON v.document_id=d.id AND v.status='published'
  CROSS JOIN LATERAL (SELECT p.audit_metadata->'gold_families_v1' AS g) f
  CROSS JOIN LATERAL (SELECT f.g->'training_release_v1' AS decision) r
  CROSS JOIN access a
  WHERE a.allowed
    AND p.curriculum_key='gv_adm_c1_2026'
    AND p.opposition_id='d6414eb0-9de5-4180-a01f-ad2ce932166f'::uuid
    AND t.opposition_id=p.opposition_id AND t.curriculum_key=p.curriculum_key
    AND t.status='published' AND t.topic_number BETWEEN 1 AND 34
    AND (SELECT count(*) FROM public.study_document_versions v2
         WHERE v2.document_id=d.id AND v2.status='published')=1
    AND p.audit_status='approved' AND p.private_owner_user_id IS NULL
    AND p.question_origin IN ('own','academy','official')
    AND nullif(btrim(p.respuesta_correcta),'') IS NOT NULL
    AND jsonb_typeof(p.audit_metadata)='object' AND jsonb_typeof(f.g)='object'
    AND f.g->>'release'='GOLD-FAMILIES-T'||lpad(t.topic_number::text,2,'0')||'-0.1.0'
    AND f.g->>'map_version'='GOLD-MAP-0.5.0'
    AND f.g->>'activation_status'='staged' AND f.g->>'link_status'='direct'
    AND f.g->>'source_version_id'=v.id::text
    -- Explicit GOLD reservations and every other legacy reservation stay closed.
    AND NOT (f.g ?| ARRAY['normative_reservation','documentary_reservation'])
    AND NOT (p.audit_metadata ?| ARRAY[
      'regulatory_reserve','reserve','assessment','assessment_reserved','usage_kind'
    ])
    AND (
      NOT (p.audit_metadata ? 'normative_reservations')
      OR (
        -- Only individually reviewed contextual legacy notes in T24–T26.
        -- This is a content-bound decision, never an unconditional override.
        t.topic_number IN (24,25,26)
        AND jsonb_typeof(r.decision)='object'
        AND r.decision->>'decision'='release_legacy_context_only'
        AND r.decision->>'question_id'=p.id::text
        AND r.decision->>'source_version_id'=v.id::text
        AND r.decision->>'map_version'=f.g->>'map_version'
        AND r.decision->>'question_content_md5'
          = md5((to_jsonb(p)-'audit_metadata'-'updated_at')::text)
        AND r.decision ? 'legacy_normative_reservations'
        AND r.decision->'legacy_normative_reservations'
          = p.audit_metadata->'normative_reservations'
        AND (
          NOT (f.g ? 'inherited_reservations')
          OR f.g->'inherited_reservations'=jsonb_build_object(
            'normative_reservations',p.audit_metadata->'normative_reservations'
          )
        )
        AND jsonb_typeof(r.decision->'rationale')='string'
        AND nullif(btrim(r.decision->>'rationale'),'') IS NOT NULL
        AND jsonb_typeof(r.decision->'reviewed_at')='string'
        AND r.decision->>'reviewed_at'
          ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?Z$'
      )
    )
    AND f.g->>'canonical_family_key' LIKE 'GF-T'||lpad(t.topic_number::text,2,'0')||'-%'
    AND f.g->>'rule_id' ~ ('^T'||lpad(t.topic_number::text,2,'0')||'-E[0-9]{2}-R[0-9]{3}$')
    AND NOT EXISTS (SELECT 1 FROM public.practical_case_questions c WHERE c.question_id=p.id)
    AND p.id NOT IN (SELECT r.live_question_id FROM reserved r WHERE r.live_question_id IS NOT NULL)
    AND (p.origin_item_key IS NULL OR p.origin_item_key NOT IN (
      SELECT r.origin_item_key FROM reserved r WHERE nullif(btrim(r.origin_item_key),'') IS NOT NULL
    ))
    AND (p.pregunta IS NULL OR lower(regexp_replace(btrim(p.pregunta),'[[:space:]]+',' ','g')) NOT IN (
      SELECT r.normalized_text FROM reserved r WHERE r.normalized_text IS NOT NULL
    ))
  )
  SELECT DISTINCT c.id
  FROM candidates c
  JOIN published_anchors a ON a.version_id=c.version_id AND a.anchor=c.anchor
$function$;

-- Focus journeys inherit the selected topic. Preserve every other invariant
-- and validate all existing rows; do not rewrite or reset any journey.
ALTER TABLE gold_learning_internal.journeys
  DROP CONSTRAINT journeys_check,
  ADD CONSTRAINT journeys_check CHECK (
    kind <> 'focus'
    OR (
      focus_question_id IS NOT NULL
      AND family IS NOT NULL
      AND topic_number BETWEEN 1 AND 34
      AND manual_version_id IS NOT NULL
      AND manual_anchor IS NOT NULL
    )
  );
