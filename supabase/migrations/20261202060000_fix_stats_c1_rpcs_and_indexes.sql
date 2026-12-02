-- Fix C1 statistics RPC reliability and latency:
-- 1. Add missing composite indexes for question_attempt_events, user_question_state, and preguntas.
-- 2. Optimize app.get_readiness_dashboard_v2 to materialize scoped_catalog and user_state once
--    (eliminating 5x full view scans, correlated EXISTS, repeated to_jsonb(p), and avoiding
--    row(p.*)::public.preguntas cast mismatches for gv_adm_c1_2026).
-- 3. Optimize app.get_c1_observed_practice_summary to materialize scoped_c1 once and match
--    C1 questions directly via curriculum_key/curriculum.
-- 4. Verify both RPCs as authenticated role under a 5s statement_timeout against real C1 accounts.

-- 1. Indexes ------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS question_attempt_events_user_curriculum_answered_idx
  ON app.question_attempt_events (user_id, curriculum, answered_at DESC);

CREATE INDEX IF NOT EXISTS user_question_state_user_curriculum_idx
  ON app.user_question_state (user_id, curriculum);

CREATE INDEX IF NOT EXISTS preguntas_curriculum_key_idx
  ON public.preguntas (curriculum_key);

CREATE INDEX IF NOT EXISTS preguntas_curriculum_idx
  ON public.preguntas (curriculum);

-- 2. Fast, cast-safe app.get_readiness_dashboard_v2 ---------------------------
CREATE OR REPLACE FUNCTION app.get_readiness_dashboard_v2(
  p_curriculum text DEFAULT 'general'::text,
  p_user_id uuid DEFAULT NULL::uuid
)
RETURNS TABLE(
  total_questions integer,
  seen_questions integer,
  coverage_rate numeric,
  observed_accuracy_rate numeric,
  observed_accuracy_n integer,
  observed_accuracy_ci_low numeric,
  observed_accuracy_ci_high numeric,
  observed_accuracy_sample_ok boolean,
  retention_seen_rate numeric,
  retention_seen_n integer,
  retention_seen_confidence_flag text,
  unseen_prior_rate numeric,
  exam_readiness_rate numeric,
  exam_readiness_ci_low numeric,
  exam_readiness_ci_high numeric,
  exam_readiness_confidence_flag text,
  backlog_overdue_count integer,
  fragile_count integer,
  consolidating_count integer,
  solid_count integer,
  mastered_count integer,
  recommended_review_count integer,
  recommended_new_count integer,
  recommended_today_count integer,
  recommended_mode text,
  focus_message text,
  law_breakdown jsonb,
  topic_breakdown jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'public', 'auth'
AS $function$
declare
  v_user_id uuid;
  v_raw_curriculum text := coalesce(nullif(btrim(p_curriculum), ''), 'general');
  v_curriculum text := case
    when replace(lower(coalesce(nullif(btrim(p_curriculum), ''), 'general')), '-', '_')
         in ('gv_adm_c1_2026', 'gv_administrativo_c1_2026')
    then 'gv_adm_c1_2026'
    else coalesce(nullif(btrim(p_curriculum), ''), 'general')
  end;
  v_unseen_prior numeric := 0.25;
begin
  v_user_id := coalesce(p_user_id, auth.uid());
  if auth.uid() is null or v_user_id is null or (v_user_id <> auth.uid() and not app.is_admin(auth.uid())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with
  target as (
    select
      et.exam_date::date as exam_date,
      coalesce(et.daily_review_capacity, 35)::integer as daily_review_capacity,
      coalesce(et.daily_new_capacity, 10)::integer as daily_new_capacity,
      greatest(
        0,
        coalesce(et.exam_date::date - timezone('utc', now())::date, 0)
      )::integer as days_to_exam
    from app.exam_targets et
    where et.user_id = v_user_id
      and et.curriculum in (v_curriculum, v_raw_curriculum)
    order by (et.curriculum = v_curriculum) desc
    limit 1
  ),
  scoped_catalog as materialized (
    select
      p.id::text as question_id,
      nullif(btrim(coalesce(p.ley_referencia, '')), '') as ley_referencia,
      nullif(btrim(coalesce(p.temario_pregunta, '')), '') as topic_label,
      coalesce(
        nullif(btrim(p.grupo::text), ''),
        nullif(btrim(p.question_scope_key::text), '')
      ) as raw_scope
    from app.assignment_scoped_questions p
    where p.id is not null
      and (
        (
          v_curriculum = 'gv_adm_c1_2026'
          and replace(lower(btrim(coalesce(nullif(btrim(p.curriculum_key), ''), nullif(btrim(p.curriculum), ''), ''))), '-', '_') = 'gv_adm_c1_2026'
        )
        or (
          v_curriculum <> 'gv_adm_c1_2026'
          and app.pregunta_row_matches_practice_curriculum(p, v_curriculum)
        )
      )
  ),
  catalog as (
    select count(*)::integer as total_questions
    from scoped_catalog
  ),
  user_state as materialized (
    select
      qs.question_id,
      qs.attempts,
      qs.correct_attempts,
      qs.next_review_at,
      qs.mastery_level,
      qs.p_correct_estimated,
      qs.stability_score
    from app.user_question_state qs
    where qs.user_id = v_user_id
      and qs.curriculum = v_curriculum
  ),
  observed_event_rows as (
    select distinct on (coalesce(e.session_id::text, e.id::text), e.question_id)
      e.question_id,
      e.is_correct
    from app.question_attempt_events e
    join scoped_catalog sc on sc.question_id = e.question_id
    where v_curriculum = 'gv_adm_c1_2026'
      and e.user_id = v_user_id
      and e.curriculum = v_curriculum
      and nullif(btrim(e.selected_option), '') is not null
      and e.is_correct is not null
    order by coalesce(e.session_id::text, e.id::text), e.question_id,
      e.answered_at desc nulls last, e.created_at desc nulls last, e.id desc
  ),
  observed_events as materialized (
    select
      question_id,
      count(*)::integer as n,
      count(*) filter (where is_correct)::integer as successes
    from observed_event_rows
    group by question_id
  ),
  event_metrics as (
    select
      count(*)::integer as seen_questions,
      coalesce(sum(n), 0)::integer as n,
      coalesce(sum(successes), 0)::integer as successes
    from observed_events
  ),
  state_metrics as (
    select
      count(*)::integer as seen_questions,
      coalesce(sum(qs.attempts), 0)::integer as observed_accuracy_n,
      coalesce(sum(qs.correct_attempts), 0)::integer as observed_accuracy_successes,
      count(*) filter (
        where qs.next_review_at is not null
          and qs.next_review_at <= timezone('utc', now())
      )::integer as overdue_count,
      count(*) filter (where qs.mastery_level <= 1)::integer as fragile_count,
      count(*) filter (where qs.mastery_level = 2)::integer as consolidating_count,
      count(*) filter (where qs.mastery_level = 3)::integer as solid_count,
      count(*) filter (where qs.mastery_level >= 4)::integer as mastered_count,
      coalesce(
        sum(
          app.project_exam_retention_probability(
            qs.p_correct_estimated,
            qs.stability_score,
            coalesce((select t.days_to_exam from target t limit 1), 0)
          )
        ),
        0::numeric
      ) as retention_sum
    from user_state qs
    where v_curriculum <> 'gv_adm_c1_2026'
      or exists (
        select 1 from scoped_catalog sc where sc.question_id = qs.question_id
      )
  ),
  law_breakdown_data as (
    select
      sc.ley_referencia,
      min(sc.raw_scope) as raw_scope,
      count(distinct sc.question_id)::integer as question_count,
      count(
        distinct case
          when qs.mastery_level >= 3 then sc.question_id
          else null
        end
      )::integer as consolidated_count,
      coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 0)::integer as attempts,
      coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.successes else qs.correct_attempts end), 0)::integer as correct_attempts,
      case
        when coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 0) = 0 then 0::numeric
        else round(
          coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.successes else qs.correct_attempts end), 0)::numeric /
          coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 1)::numeric,
          4
        )
      end as accuracy_rate
    from scoped_catalog sc
    left join user_state qs on qs.question_id = sc.question_id
    left join observed_events oe on oe.question_id = sc.question_id
    where sc.ley_referencia is not null
    group by 1
  ),
  topic_breakdown_data as (
    select
      sc.topic_label,
      sc.raw_scope,
      count(distinct sc.question_id)::integer as question_count,
      count(
        distinct case
          when qs.mastery_level >= 3 then sc.question_id
          else null
        end
      )::integer as consolidated_count,
      count(
        distinct case
          when ((v_curriculum = 'gv_adm_c1_2026') and oe.question_id is null)
            or ((v_curriculum <> 'gv_adm_c1_2026') and qs.question_id is null)
          then sc.question_id
          else null
        end
      )::integer as unseen_count,
      count(
        distinct case
          when qs.question_id is not null and coalesce(qs.mastery_level, 0) <= 1
            then sc.question_id
          else null
        end
      )::integer as fragile_count,
      count(
        distinct case
          when qs.mastery_level = 2 then sc.question_id
          else null
        end
      )::integer as consolidating_count,
      count(
        distinct case
          when qs.mastery_level = 3 then sc.question_id
          else null
        end
      )::integer as solid_count,
      count(
        distinct case
          when qs.mastery_level >= 4 then sc.question_id
          else null
        end
      )::integer as mastered_count,
      coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 0)::integer as attempts,
      coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.successes else qs.correct_attempts end), 0)::integer as correct_attempts,
      case
        when coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 0) = 0 then 0::numeric
        else round(
          coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.successes else qs.correct_attempts end), 0)::numeric /
          coalesce(sum(case when v_curriculum = 'gv_adm_c1_2026' then oe.n else qs.attempts end), 1)::numeric,
          4
        )
      end as accuracy_rate
    from scoped_catalog sc
    left join user_state qs on qs.question_id = sc.question_id
    left join observed_events oe on oe.question_id = sc.question_id
    where sc.topic_label is not null
    group by 1, 2
  ),
  composed as (
    select
      catalog.total_questions,
      case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.seen_questions else state_metrics.seen_questions end as seen_questions,
      state_metrics.seen_questions as model_seen_questions,
      case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.n else state_metrics.observed_accuracy_n end as observed_accuracy_n,
      case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.successes else state_metrics.observed_accuracy_successes end as observed_accuracy_successes,
      state_metrics.overdue_count,
      state_metrics.fragile_count,
      state_metrics.consolidating_count,
      state_metrics.solid_count,
      state_metrics.mastered_count,
      coalesce((select t.daily_review_capacity from target t limit 1), 35)::integer as daily_review_capacity,
      coalesce((select t.daily_new_capacity from target t limit 1), 10)::integer as daily_new_capacity,
      greatest(catalog.total_questions - state_metrics.seen_questions, 0) as unseen_questions,
      case
        when catalog.total_questions <= 0 then 0::numeric
        else round(
          (case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.seen_questions else state_metrics.seen_questions end)::numeric / catalog.total_questions::numeric,
          4
        )
      end as coverage_rate_value,
      case
        when (case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.n else state_metrics.observed_accuracy_n end) <= 0 then 0::numeric
        else round(
          (case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.successes else state_metrics.observed_accuracy_successes end)::numeric /
          (case when v_curriculum = 'gv_adm_c1_2026' then event_metrics.n else state_metrics.observed_accuracy_n end)::numeric,
          4
        )
      end as observed_accuracy_rate_value,
      case
        when state_metrics.seen_questions <= 0 then null::numeric
        else round(
          state_metrics.retention_sum / state_metrics.seen_questions::numeric,
          4
        )
      end as retention_seen_rate_value,
      case
        when catalog.total_questions <= 0 then v_unseen_prior
        else round(
          (
            state_metrics.retention_sum +
            (greatest(catalog.total_questions - state_metrics.seen_questions, 0)::numeric * v_unseen_prior)
          ) / catalog.total_questions::numeric,
          4
        )
      end as exam_readiness_rate_value
    from catalog
    cross join state_metrics
    cross join event_metrics
  )
  select
    composed.total_questions,
    composed.seen_questions,
    composed.coverage_rate_value,
    composed.observed_accuracy_rate_value,
    composed.observed_accuracy_n,
    round(app.wilson_interval_low(composed.observed_accuracy_successes, composed.observed_accuracy_n), 4) as observed_accuracy_ci_low,
    round(app.wilson_interval_high(composed.observed_accuracy_successes, composed.observed_accuracy_n), 4) as observed_accuracy_ci_high,
    composed.observed_accuracy_n >= 30 as observed_accuracy_sample_ok,
    composed.retention_seen_rate_value,
    composed.model_seen_questions as retention_seen_n,
    app.resolve_confidence_flag(composed.model_seen_questions, 20, 80) as retention_seen_confidence_flag,
    v_unseen_prior as unseen_prior_rate,
    composed.exam_readiness_rate_value,
    case
      when composed.model_seen_questions < 5 then null::numeric
      else round(
        greatest(
          0::numeric,
          composed.exam_readiness_rate_value -
          least(0.12::numeric, 0.35::numeric / sqrt(composed.model_seen_questions::numeric))
        ),
        4
      )
    end as exam_readiness_ci_low,
    case
      when composed.model_seen_questions < 5 then null::numeric
      else round(
        least(
          1::numeric,
          composed.exam_readiness_rate_value +
          least(0.12::numeric, 0.35::numeric / sqrt(composed.model_seen_questions::numeric))
        ),
        4
      )
    end as exam_readiness_ci_high,
    app.resolve_confidence_flag(composed.model_seen_questions, 20, 80) as exam_readiness_confidence_flag,
    composed.overdue_count as backlog_overdue_count,
    composed.fragile_count,
    composed.consolidating_count,
    composed.solid_count,
    composed.mastered_count,
    case
      when composed.overdue_count > 0 then least(composed.daily_review_capacity, composed.overdue_count)
      when composed.fragile_count > 0 then least(composed.daily_review_capacity, composed.fragile_count)
      else 0
    end as recommended_review_count,
    case
      when composed.overdue_count >= composed.daily_review_capacity then 0
      else least(composed.daily_new_capacity, composed.unseen_questions)
    end as recommended_new_count,
    (
      case
        when composed.overdue_count > 0 then least(composed.daily_review_capacity, composed.overdue_count)
        when composed.fragile_count > 0 then least(composed.daily_review_capacity, composed.fragile_count)
        else 0
      end
      +
      case
        when composed.overdue_count >= composed.daily_review_capacity then 0
        else least(composed.daily_new_capacity, composed.unseen_questions)
      end
    ) as recommended_today_count,
    case
      when composed.overdue_count > 0 then 'mixed'
      when composed.fragile_count >= greatest(4, composed.daily_review_capacity / 2) then 'mixed'
      when composed.unseen_questions > 0 then 'standard'
      else 'random'
    end as recommended_mode,
    case
      when composed.seen_questions < 20 then format(
        'La muestra aun es corta. Has visto %s preguntas y conviene seguir consolidando antes de leer demasiado la prediccion.',
        composed.seen_questions
      )
      when composed.overdue_count > 0 then format(
        'Tienes %s preguntas vencidas. Hoy conviene priorizar %s y dejar que la prediccion respire sobre una base mas limpia.',
        composed.overdue_count,
        least(composed.daily_review_capacity, composed.overdue_count)
      )
      when composed.fragile_count > 0 then format(
        'La preparacion compuesta mejora si consolidas %s fragiles y abres %s nuevas con control.',
        least(composed.daily_review_capacity, composed.fragile_count),
        least(composed.daily_new_capacity, composed.unseen_questions)
      )
      when composed.unseen_questions > 0 then format(
        'La cobertura ya permite avanzar con %s nuevas sin distorsionar demasiado la lectura global.',
        least(composed.daily_new_capacity, composed.unseen_questions)
      )
      else 'La cobertura esta practicamente cerrada. La lectura de preparacion depende sobre todo de mantenimiento y transferencia.'
    end as focus_message,
    (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'ley_referencia', lbd.ley_referencia,
            'raw_scope', lbd.raw_scope,
            'question_count', lbd.question_count,
            'consolidated_count', lbd.consolidated_count,
            'attempts', lbd.attempts,
            'correct_attempts', lbd.correct_attempts,
            'accuracy_rate', lbd.accuracy_rate
          )
          order by lbd.attempts desc, lbd.ley_referencia
        ),
        '[]'::jsonb
      )
      from law_breakdown_data lbd
    ) as law_breakdown,
    (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'topic_label', tbd.topic_label,
            'raw_scope', tbd.raw_scope,
            'question_count', tbd.question_count,
            'consolidated_count', tbd.consolidated_count,
            'unseen_count', tbd.unseen_count,
            'fragile_count', tbd.fragile_count,
            'consolidating_count', tbd.consolidating_count,
            'solid_count', tbd.solid_count,
            'mastered_count', tbd.mastered_count,
            'attempts', tbd.attempts,
            'correct_attempts', tbd.correct_attempts,
            'accuracy_rate', tbd.accuracy_rate
          )
          order by tbd.topic_label
        ),
        '[]'::jsonb
      )
      from topic_breakdown_data tbd
    ) as topic_breakdown
  from composed;
end;
$function$;

REVOKE ALL ON FUNCTION app.get_readiness_dashboard_v2(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.get_readiness_dashboard_v2(text, uuid) TO authenticated;

-- 3. Fast, cast-safe app.get_c1_observed_practice_summary ---------------------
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
    SELECT DISTINCT timezone('Europe/Madrid', answered_at)::date AS day
    FROM event_rows
    WHERE answered_at IS NOT NULL
      AND timezone('Europe/Madrid', answered_at)::date <= timezone('Europe/Madrid', now())::date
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

-- 4. Runtime verification under authenticated role & 5s timeout ---------------
DO $verify$
DECLARE
  u uuid;
  d record;
  summary jsonb;
  tested integer := 0;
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

    SELECT total_questions, seen_questions, observed_accuracy_n, observed_accuracy_rate
      INTO d
      FROM app.get_readiness_dashboard_v2('gv_adm_c1_2026', NULL);

    SELECT app.get_c1_observed_practice_summary() INTO summary;

    EXECUTE 'RESET ROLE';

    IF d.total_questions IS NULL OR summary IS NULL THEN
      RAISE EXCEPTION 'C1 stats verification returned NULL for user %', u;
    END IF;
    IF (summary ->> 'recovered')::bigint + (summary ->> 'recovering')::bigint
       + (summary ->> 'pending')::bigint + (summary ->> 'reincident')::bigint
       <> (summary ->> 'totalFailed')::bigint THEN
      RAISE EXCEPTION 'C1 recovery breakdown mismatch for user %', u;
    END IF;

    tested := tested + 1;
  END LOOP;
END
$verify$;

NOTIFY pgrst, 'reload schema';
