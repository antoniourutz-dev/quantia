import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, corsPreflightResponse } from './cors.ts';
import { fromQuestionStateRow, toQuestionStateRow } from './learning-engine/questionStateRow.ts';
import { updateQuestionState } from './learning-engine/updateQuestionState.ts';
import { scoreRecentAttempt, computeLatencyFactor } from './learning-engine/probability.ts';
import type { UserQuestionState, RecentPerformanceScore } from './learning-engine/types.ts';
import { createSupabaseServiceClient, requireAuthenticatedUser } from './auth.ts';
import { parseSyncPracticeSessionPayload } from './syncPracticePayload.ts';
import {
  attemptDedupKey,
  dedupeAttemptsStable,
  partitionAttemptsByExistingKeys,
  isExactRecordedReplay,
} from './syncAttemptDeduplication.ts';
import { createEdgeLogger, safeUserId } from './observability.ts';

const MAX_SESSION_ATTEMPTS = 1_500;
const QUESTION_LOOKUP_BATCH_SIZE = 100;
const EXISTING_EVENTS_PAGE_SIZE = 500;

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

export const createPracticeSyncHandler = (pilotOnly = false) => async (req: Request) => {
  const log = createEdgeLogger('sync-practice-session', req);
  const requiredOrigins = pilotOnly ? ['https://kuantia.vercel.app'] : [];
  const preflight = corsPreflightResponse(req, requiredOrigins);
  if (preflight) return preflight;
  const corsHeaders = buildCorsHeaders(req, requiredOrigins);

  if (req.method !== 'POST') {
    log.warn('request.method_not_allowed', { method: req.method }, 'METHOD_NOT_ALLOWED', 405);
    return new Response(JSON.stringify({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  try {
    const adminClient = supabaseUrl && supabaseServiceKey
      ? createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } })
      : createSupabaseServiceClient();

    const { token, user } = await requireAuthenticatedUser(req);

    const parsed = parseSyncPracticeSessionPayload(await req.json(), { maxAttempts: MAX_SESSION_ATTEMPTS });
    if (!parsed.ok) {
      log.warn(
        'payload.invalid',
        { code: parsed.code, status: parsed.status },
        parsed.code,
        parsed.status,
      );
      return new Response(JSON.stringify({ code: parsed.code, message: parsed.message }), {
        status: parsed.status,
        headers: corsHeaders,
      });
    }

    const { session, attempts: rawAttempts, curriculum } = parsed.value;
    if (pilotOnly) {
      if (curriculum !== 'gv_adm_c1_2026') {
        return new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403, headers: corsHeaders });
      }
      const scoped = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') || '', {
        global: { headers: { Authorization: 'Bearer ' + token } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: enabled, error: gateError } = await scoped.rpc('qa_editorial_pilot_enabled');
      if (gateError) throw gateError;
      if (enabled !== true) {
        return new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403, headers: corsHeaders });
      }
    }

    const attempts = dedupeAttemptsStable(rawAttempts);
    const attemptsInPayload = attempts.length;

    log.info('sync.start', {
      userId: safeUserId(user.id),
      curriculum,
      attemptsRaw: rawAttempts.length,
      attemptsDeduped: attemptsInPayload,
      sessionId: session.id,
    });

    const sessionRow = {
      session_id: session.id,
      user_id: user.id,
      curriculum,
      mode: session.mode,
      title: session.title,
      started_at: session.startedAt,
      finished_at: new Date().toISOString(),
      score: attempts.filter((a) => a.is_correct).length,
      total: attempts.length,
      batch_number: session.batchNumber,
      batch_size: session.batchSize,
      batch_start_index: session.batchStartIndex,
      next_standard_batch_start_index: session.nextStandardBatchStartIndex,
    };

    // Existing sessions are immutable on retry. Never transfer ownership or
    // overwrite a recorded score using a replayed client payload.
    const { data: recordedSession, error: sessionLookupError } = await adminClient
      .schema('app').from('practice_sessions')
      .select('user_id,curriculum,score,total')
      .eq('session_id', session.id).maybeSingle();
    if (sessionLookupError) throw sessionLookupError;
    if (recordedSession && (recordedSession.user_id !== user.id ||
        recordedSession.curriculum !== curriculum)) {
      return new Response(JSON.stringify({ code: 'SESSION_CONFLICT' }), { status: 409, headers: corsHeaders });
    }

    const existingKeys = new Set<string>();
    const recordedAttempts: Parameters<typeof isExactRecordedReplay>[1][number][] = [];
    for (let offset = 0; ; offset += EXISTING_EVENTS_PAGE_SIZE) {
      const { data: existingEventRows, error } = await adminClient
        .schema('app')
        .from('question_attempt_events')
        .select('question_id, answered_at, selected_option, correct_option, is_correct, answer_presentation, changed_answer, changed_from_correct')
        .eq('session_id', session.id)
        .eq('user_id', user.id)
        .order('question_id')
        .order('answered_at')
        .range(offset, offset + EXISTING_EVENTS_PAGE_SIZE - 1);
      if (error) throw error;
      for (const row of existingEventRows ?? []) {
        recordedAttempts.push(row);
        existingKeys.add(attemptDedupKey(String(row.question_id), String(row.answered_at)));
      }
      if ((existingEventRows?.length ?? 0) < EXISTING_EVENTS_PAGE_SIZE) break;
    }

    const { pending, duplicateIgnored } = partitionAttemptsByExistingKeys(attempts, existingKeys);

    const attemptsProcessed = pending.length;
    const syncKind =
      attemptsProcessed === 0 && duplicateIgnored > 0
        ? 'duplicate_only'
        : duplicateIgnored > 0
          ? 'mixed'
          : 'full';

    if (pending.length === 0) {
      if (!recordedSession || !isExactRecordedReplay(rawAttempts, recordedAttempts, recordedSession)) {
        return new Response(JSON.stringify({ code: 'SESSION_RECONCILIATION_REQUIRED' }), { status: 409, headers: corsHeaders });
      }
      // Duplicate-only requests must not rewind the learning profile.
      const { data: newDashboard } = await adminClient
        .schema('app')
        .rpc('get_readiness_dashboard', {
          p_curriculum: curriculum,
          p_user_id: user.id,
        })
        .maybeSingle();

      log.info('sync.duplicate_ignored', {
        durationMs: log.durationMs(),
        userId: safeUserId(user.id),
        sessionId: session.id,
        attemptsInPayload,
        attemptsDuplicateIgnored: duplicateIgnored,
        syncKind,
      });

      return new Response(
        JSON.stringify({
          success: true,
          dashboard: newDashboard,
          sync: {
            attemptsProcessed: 0,
            attemptsDuplicateIgnored: duplicateIgnored,
            attemptsInPayload,
            syncKind,
          },
        }),
        { status: 200, headers: corsHeaders },
      );
    }

    // Mixed replays cannot safely update previously recorded history until the
    // transaction-based synchronizer is implemented. Fail closed.
    if (recordedSession) {
      return new Response(JSON.stringify({ code: 'SESSION_RECONCILIATION_REQUIRED' }), { status: 409, headers: corsHeaders });
    }
    const questionIds = [...new Set(pending.map((a) => a.question_id))];

    const expectedVersions: Record<string, string | null> = Object.fromEntries(questionIds.map(id => [id, null]));
    const statesMap = new Map<string, UserQuestionState | null>();
    const recentScoresMap = new Map<string, RecentPerformanceScore[]>();

    // PostgREST encodes .in() in the URL. Keep each lookup small while
    // retaining one session and one score for the full test.
    for (let offset = 0; offset < questionIds.length; offset += QUESTION_LOOKUP_BATCH_SIZE) {
      const batch = questionIds.slice(offset, offset + QUESTION_LOOKUP_BATCH_SIZE);
      const [states, events] = await Promise.all([
        adminClient.schema('app').from('user_question_state')
          .select('*')
          .eq('user_id', user.id)
          .eq('curriculum', curriculum)
          .in('question_id', batch),
        adminClient.schema('app').from('question_attempt_events')
          .select('question_id, is_correct, response_time_ms')
          .eq('user_id', user.id)
          .eq('curriculum', curriculum)
          .in('question_id', batch)
          .order('answered_at', { ascending: false }),
      ]);
      if (states.error) throw states.error;
      if (events.error) throw events.error;

      for (const state of states.data ?? []) {
        statesMap.set(state.question_id, fromQuestionStateRow(state));
        expectedVersions[state.question_id] = state.updated_at;
      }
      for (const event of events.data ?? []) {
        const list = recentScoresMap.get(event.question_id) ?? [];
        if (list.length < 5) {
          list.push(scoreRecentAttempt({
            isCorrect: event.is_correct,
            latencyFactor: computeLatencyFactor(event.response_time_ms),
          }));
          recentScoresMap.set(event.question_id, list);
        }
      }
    }

    const { data: examTarget } = await adminClient
      .schema('app')
      .from('exam_targets')
      .select('exam_date')
      .eq('user_id', user.id)
      .eq('curriculum', curriculum)
      .maybeSingle();

    type NextState = ReturnType<typeof updateQuestionState>['nextState'];
    const statesByQuestionId = new Map<string, NextState>();
    const attemptEvents: Record<string, unknown>[] = [];

    for (const rawAttempt of pending) {
      const prevState = (statesMap.get(rawAttempt.question_id) as UserQuestionState | null) ?? null;
      const recentScores = recentScoresMap.get(rawAttempt.question_id) || [];

      const transition = updateQuestionState({
        previousState: prevState,
        attempt: {
          userId: user.id,
          curriculum,
          questionId: rawAttempt.question_id,
          questionNumber: rawAttempt.question_number ?? null,
          statement: rawAttempt.statement || 'Pregunta',
          category: rawAttempt.category ?? null,
          explanation: rawAttempt.explanation ?? null,
          answeredAt: rawAttempt.answered_at,
          responseTimeMs: rawAttempt.response_time_ms ?? null,
          timeToFirstSelectionMs: rawAttempt.time_to_first_selection_ms ?? null,
          selectedOption: rawAttempt.selected_option ?? null,
          correctOption: rawAttempt.correct_option ?? 'a',
          isCorrect: rawAttempt.is_correct,
          errorTypeInferred: rawAttempt.error_type_inferred,
          changedAnswer: rawAttempt.changed_answer,
          globalDifficulty: 1,
        },
        recentScores,
        examDate: examTarget?.exam_date ? new Date(examTarget.exam_date) : null,
      });

      statesMap.set(rawAttempt.question_id, transition.nextState);
      statesByQuestionId.set(rawAttempt.question_id, transition.nextState);
      recentScoresMap.set(rawAttempt.question_id, [scoreRecentAttempt({
        isCorrect: rawAttempt.is_correct,
        latencyFactor: computeLatencyFactor(rawAttempt.response_time_ms),
      }), ...recentScores].slice(0, 5));

      attemptEvents.push({
        user_id: user.id,
        question_id: rawAttempt.question_id,
        session_id: session.id,
        curriculum,
        answered_at: rawAttempt.answered_at,
        answer_presentation: rawAttempt.answer_presentation,
        selected_option: rawAttempt.selected_option,
        correct_option: rawAttempt.correct_option,
        is_correct: rawAttempt.is_correct,
        response_time_ms: rawAttempt.response_time_ms,
        time_to_first_selection_ms: rawAttempt.time_to_first_selection_ms ?? null,
        changed_answer: rawAttempt.changed_answer,
        changed_from_correct: rawAttempt.changed_from_correct,
        error_type_inferred: rawAttempt.error_type_inferred,
        mastery_before: prevState?.masteryLevel ?? 0,
        mastery_after: transition.nextState.masteryLevel,
        p_correct_before: prevState?.pCorrectEstimated ?? 0,
        p_correct_after: transition.nextState.pCorrectEstimated,
        stability_before: prevState?.stabilityScore ?? 1,
        stability_after: transition.nextState.stabilityScore,
        next_review_before: prevState?.nextReviewAt ?? null,
        next_review_after: transition.nextState.nextReviewAt,
      });
    }

    const resultStates = [...statesByQuestionId.values()];

    const { error: commitError } = await adminClient.schema('app').rpc('qa_commit_practice_session', {
      p_session: sessionRow,
      p_states: resultStates.map(toQuestionStateRow),
      p_expected: expectedVersions,
      p_events: attemptEvents,
    });
    if (commitError) throw commitError;

    const { data: newDashboard, error: dashboardError } = await adminClient
      .schema('app')
      .rpc('get_readiness_dashboard', {
        p_curriculum: curriculum,
        p_user_id: user.id,
      })
      .maybeSingle();

    if (dashboardError) {
      log.warn('db.readiness_dashboard_failed', { status: 200 }, 'SYNC_FAILED', 200);
    }

    log.info('sync.success', {
      durationMs: log.durationMs(),
      userId: safeUserId(user.id),
      sessionId: session.id,
      attemptsInPayload,
      attemptsProcessed,
      attemptsDuplicateIgnored: duplicateIgnored,
      syncKind,
    });

    if (syncKind === 'mixed') {
      log.info('sync.partial', {
        attemptsProcessed,
        attemptsDuplicateIgnored: duplicateIgnored,
        sessionId: session.id,
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        dashboard: newDashboard,
        sync: {
          attemptsProcessed,
          attemptsDuplicateIgnored: duplicateIgnored,
          attemptsInPayload,
          syncKind,
        },
      }),
      { status: 200, headers: corsHeaders },
    );
  } catch (error: unknown) {
    log.error('sync.failed', error, { durationMs: log.durationMs() }, 'SYNC_FAILED');
    const msg = String((error as { message?: string })?.message || '');
    const isSyntaxError =
      error instanceof SyntaxError || (error instanceof Error && error.name === 'SyntaxError');
    const status =
      msg === 'missing_authorization' ? 401 : isSyntaxError ? 400 : 500;
    return new Response(
      JSON.stringify({
        error: 'SYNC_FAILED',
        message: 'No se ha podido sincronizar la sesion.',
      }),
      {
        status,
        headers: corsHeaders,
      },
    );
  }
};
