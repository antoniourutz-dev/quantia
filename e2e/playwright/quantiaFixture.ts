import { readFileSync } from 'node:fs';
import { type Page } from '@playwright/test';

const MOCK_SUPABASE_ORIGIN = 'https://playwright-mock.supabase.co';
export const USER_ID = 'pw-student-1';
const CURRICULUM = 'administrativo';

const NOW_ISO = new Date().toISOString();
const THREE_DAYS_AGO_ISO = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const FIVE_DAYS_AGO_ISO = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

export const MOCK_QUESTIONS = [
  {
    id: '101',
    numero: 1,
    curriculum: CURRICULUM,
    curriculum_key: CURRICULUM,
    grupo: 'comun',
    question_scope_key: 'common',
    ley_referencia: 'Tema 1 · Constitución Española',
    tema: 'Tema 1 · Constitución Española',
    temario_pregunta: 'Tema 1 · Constitución Española',
    pregunta: 'Según el artículo 1.1 de la Constitución Española, España se constituye en un Estado social y democrático de Derecho que propugna como valores superiores:',
    opcion_a: 'La libertad, la justicia, la igualdad y el pluralismo político.',
    opcion_b: 'La solidaridad, la legalidad y la seguridad jurídica.',
    opcion_c: 'La igualdad, la autonomía y la descentralización.',
    opcion_d: 'La libertad, la eficiencia y la jerarquía normativa.',
    respuesta_correcta: 'A',
    explicacion: 'El artículo 1.1 CE enumera expresamente libertad, justicia, igualdad y pluralismo político.',
  },
  {
    id: '102',
    numero: 2,
    curriculum: CURRICULUM,
    curriculum_key: CURRICULUM,
    grupo: 'especifico',
    question_scope_key: 'specific',
    ley_referencia: 'Tema 2 · Procedimiento Administrativo',
    tema: 'Tema 2 · Procedimiento Administrativo',
    temario_pregunta: 'Tema 2 · Procedimiento Administrativo',
    pregunta: 'El plazo general de subsanación de solicitudes en la Ley 39/2015 del Procedimiento Administrativo Común es de:',
    opcion_a: 'Cinco días hábiles.',
    opcion_b: 'Diez días hábiles.',
    opcion_c: 'Quince días naturales.',
    opcion_d: 'Un mes.',
    respuesta_correcta: 'B',
    explicacion: 'El artículo 68.1 de la Ley 39/2015 fija un plazo de diez días para subsanar la falta.',
  },
  {
    id: '103',
    numero: 3,
    curriculum: CURRICULUM,
    curriculum_key: CURRICULUM,
    grupo: 'comun',
    question_scope_key: 'common',
    ley_referencia: 'Tema 1 · Constitución Española',
    tema: 'Tema 1 · Constitución Española',
    temario_pregunta: 'Tema 1 · Constitución Española',
    pregunta: 'La soberanía nacional reside en:',
    opcion_a: 'Las Cortes Generales.',
    opcion_b: 'El Gobierno de la Nación.',
    opcion_c: 'El pueblo español, del que emanan los poderes del Estado.',
    opcion_d: 'El Tribunal Constitucional.',
    respuesta_correcta: 'C',
    explicacion: 'Artículo 1.2 de la Constitución Española.',
  },
  {
    id: '104',
    numero: 4,
    curriculum: CURRICULUM,
    curriculum_key: CURRICULUM,
    grupo: 'especifico',
    question_scope_key: 'specific',
    ley_referencia: 'Tema 2 · Procedimiento Administrativo',
    tema: 'Tema 2 · Procedimiento Administrativo',
    temario_pregunta: 'Tema 2 · Procedimiento Administrativo',
    pregunta: 'Los plazos expresados en días en la Ley 39/2015 se entienden referidos a:',
    opcion_a: 'Días naturales en todo caso.',
    opcion_b: 'Días hábiles, excluyéndose sábados, domingos y festivos.',
    opcion_c: 'Días hábiles incluyendo sábados.',
    opcion_d: 'Días laborables de la comunidad autónoma únicamente.',
    respuesta_correcta: 'B',
    explicacion: 'Artículo 30.2 de la Ley 39/2015.',
  },
];

const MOCK_STUDY_TOPICS = [
  {
    id: 'st-1',
    code: 'tema-1',
    topic_number: 1,
    title: 'Constitución Española de 1978',
    status: 'published',
    sort_order: 1,
    curriculum_key: CURRICULUM,
    study_documents: [
      {
        id: 'sd-1',
        kind: 'manual',
        title: 'Manual del Tema 1',
        sort_order: 1,
        study_document_versions: [
          {
            id: 'sdv-1',
            version: '1.0',
            version_date: '2026-11-01',
            status: 'published',
            word_count: 340,
            normative_note: 'CE 1978 vigente',
            sources_note: 'BOE',
          },
        ],
      },
    ],
  },
  {
    id: 'st-2',
    code: 'tema-2',
    topic_number: 2,
    title: 'Procedimiento Administrativo Común',
    status: 'published',
    sort_order: 2,
    curriculum_key: CURRICULUM,
    study_documents: [
      {
        id: 'sd-2',
        kind: 'manual',
        title: 'Manual del Tema 2',
        sort_order: 1,
        study_document_versions: [
          {
            id: 'sdv-2',
            version: '1.0',
            version_date: '2026-11-01',
            status: 'published',
            word_count: 420,
            normative_note: 'Ley 39/2015',
            sources_note: 'BOE',
          },
        ],
      },
    ],
  },
];

const MOCK_SESSIONS = [
  {
    id: 'sess-pw-1',
    user_id: USER_ID,
    curriculum: CURRICULUM,
    mode: 'standard',
    title: 'Entrenamiento general',
    score: 8,
    total: 10,
    started_at: NOW_ISO,
    finished_at: NOW_ISO,
  },
  {
    id: 'sess-pw-2',
    user_id: USER_ID,
    curriculum: CURRICULUM,
    mode: 'review',
    title: 'Repaso de fallos',
    score: 7,
    total: 10,
    started_at: THREE_DAYS_AGO_ISO,
    finished_at: THREE_DAYS_AGO_ISO,
  },
];

const MOCK_ACTIVITY_ROWS = [
  {
    event_id: 'ev-1',
    user_id: USER_ID,
    session_id: 'sess-pw-2',
    surface: 'test',
    mode: 'standard',
    question_id: '101',
    question_number: 1,
    question_scope: 'common',
    curriculum: CURRICULUM,
    viewed_at: FIVE_DAYS_AGO_ISO,
    answered_at: FIVE_DAYS_AGO_ISO,
    is_correct: false,
  },
  {
    event_id: 'ev-2',
    user_id: USER_ID,
    session_id: 'sess-pw-2',
    surface: 'test',
    mode: 'standard',
    question_id: '101',
    question_number: 1,
    question_scope: 'common',
    curriculum: CURRICULUM,
    viewed_at: THREE_DAYS_AGO_ISO,
    answered_at: THREE_DAYS_AGO_ISO,
    is_correct: false,
  },
  {
    event_id: 'ev-3',
    user_id: USER_ID,
    session_id: 'sess-pw-2',
    surface: 'test',
    mode: 'standard',
    question_id: '102',
    question_number: 2,
    question_scope: 'specific',
    curriculum: CURRICULUM,
    viewed_at: THREE_DAYS_AGO_ISO,
    answered_at: THREE_DAYS_AGO_ISO,
    is_correct: true,
  },
];

const gold = JSON.parse(readFileSync(new URL('../../src/features/studyTopics/fixtures/T01_ESKEMA_v0.6.json', import.meta.url), 'utf8'));
export const setupMockQuantia = async (page: Page, atlasMode = false, curriculumKey = CURRICULUM, userId = USER_ID) => {
  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const fakeHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const fakePayload = Buffer.from(
    JSON.stringify({ sub: userId, email: 'opositor@quantia.test', exp: futureExp, role: 'authenticated' }),
  ).toString('base64url');
  const fakeJwt = `${fakeHeader}.${fakePayload}.pw-sig`;

  await page.addInitScript(
    ({ token, exp, userId, curriculum }) => {
      window.localStorage.setItem(
        'sb-playwright-mock-auth-token',
        JSON.stringify({
          access_token: token,
          refresh_token: 'pw-refresh-token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: exp,
          user: {
            id: userId,
            aud: 'authenticated',
            role: 'authenticated',
            email: 'opositor@quantia.test',
            app_metadata: {},
            user_metadata: { current_username: 'opositor_pw' },
          },
        }),
      );
      window.localStorage.setItem('quantia_curriculum', curriculum);
      window.localStorage.setItem(`quantia.penalty-rule.v1:${userId}`, 'quarter');
    },
    { token: fakeJwt, exp: futureExp, userId: userId, curriculum: curriculumKey },
  );

  await page.route(`${MOCK_SUPABASE_ORIGIN}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS',
          'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? 'authorization, apikey, content-type, x-client-info',
        },
        body: '',
      });
    }

    const json = (body: unknown, status = 200, extraHeaders?: Record<string, string>) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'content-range',
          ...extraHeaders,
        },
        body: JSON.stringify(body),
      });

    if (pathname.startsWith('/auth/v1/user')) {
      return json({
        id: userId,
        aud: 'authenticated',
        role: 'authenticated',
        email: 'opositor@quantia.test',
        app_metadata: {},
        user_metadata: { current_username: 'opositor_pw' },
      });
    }

    if (pathname.startsWith('/functions/v1/sync-practice-session')) {
      return json({ success: true, sync: { attemptsProcessed: 2 } });
    }

    if (pathname.includes('/rpc/qa_editorial_pilot_enabled')) {
      return json(false);
    }

    if (pathname.includes('/rpc/student_access_scope')) {
      return json({ manager: false, keys: [curriculumKey] });
    }

    if (pathname.includes('/rpc/get_quantia_management_permissions')) {
      return json({ permissions: {}, is_owner: false });
    }

    if (pathname.includes('/rpc/get_my_account_identity')) {
      return json({
        user_id: userId,
        current_username: 'opositor_pw',
        is_admin: false,
        player_mode: 'advanced',
        previous_usernames: [],
      });
    }

    if (pathname.includes('/rpc/get_readiness_dashboard_v2')) {
      return json({
        total_questions: 4,
        seen_questions: 2,
        coverage_rate: 0.5,
        observed_accuracy_rate: 0.72,
        observed_accuracy_n: 20,
        observed_accuracy_sample_ok: true,
        exam_readiness_rate: 0.68,
        exam_readiness_confidence_flag: 'medium',
        backlog_overdue_count: 2,
        topic_breakdown: [
          {
            topic_label: 'Tema 1 · Constitución Española',
            scope: 'common',
            attempts: 12,
            question_count: 2,
            unseen_count: 1,
            correct_attempts: 6,
            accuracy_rate: 0.5,
          },
          {
            topic_label: 'Tema 2 · Procedimiento Administrativo',
            scope: 'specific',
            attempts: 8,
            question_count: 2,
            unseen_count: 1,
            correct_attempts: 7,
            accuracy_rate: 0.875,
          },
        ],
        law_breakdown: [],
      });
    }

    if (pathname.includes('/rpc/get_readiness_dashboard')) {
      return json({
        total_questions: 4,
        seen_questions: 2,
        mastered_questions: 1,
        accuracy_rate: 0.72,
      });
    }

    if (pathname.includes('/rpc/get_pressure_dashboard')) {
      return json({
        sample_ok: true,
        learning_question_n: 20,
        learning_accuracy: 0.72,
        pressure_gap_raw: -0.04,
        confidence_flag: 'medium',
      });
    }

    if (pathname.includes('/rpc/get_my_exam_target')) {
      return json({
        user_id: userId,
        curriculum: curriculumKey,
        exam_date: '2027-03-15',
        daily_review_capacity: 20,
        daily_new_capacity: 10,
        updated_at: NOW_ISO,
      });
    }

    if (pathname.includes('/rpc/get_practice_catalog_summary')) {
      return json({ total_questions: MOCK_QUESTIONS.length });
    }

    if (pathname.includes('/rpc/get_category_risk_dashboard')) {
      return json([
        {
          category: 'Tema 1 · Constitución Española',
          attempts: 12,
          correct: 6,
          accuracy_rate: 0.5,
          risk_score: 0.82,
        },
      ]);
    }

    if (pathname.includes('/rpc/get_my_seen_question_ids')) {
      return json([{ question_id: '101' }, { question_id: '102' }]);
    }

    if (pathname.includes('/rpc/get_random_practice_batch')) {
      return json(MOCK_QUESTIONS);
    }

    if (pathname.endsWith('/rest/v1/preguntas')) {
      if (method === 'HEAD') {
        return route.fulfill({
          status: 200,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'content-range',
            'content-range': `0-${MOCK_QUESTIONS.length - 1}/${MOCK_QUESTIONS.length}`,
          },
          body: '',
        });
      }
      return json(MOCK_QUESTIONS);
    }

    if (pathname.endsWith('/rest/v1/practice_sessions')) {
      return json(MOCK_SESSIONS);
    }

    if (pathname.endsWith('/rest/v1/user_question_activity')) {
      if (method === 'POST' || method === 'PATCH') return json([]);
      return json(MOCK_ACTIVITY_ROWS);
    }

    if (pathname.endsWith('/rest/v1/study_topics')) {
      if (method === 'HEAD') {
        return route.fulfill({
          status: 200,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'content-range',
            'content-range': '0-1/2',
          },
          body: '',
        });
      }
      return json(atlasMode ? [{...MOCK_STUDY_TOPICS[0],id:gold.topic_id,code:gold.topic_code,study_documents:[{id:gold.source.document_id,kind:'manual',title:'Manual',sort_order:1,study_document_versions:[{id:gold.source.version_id,version:gold.source.version,status:'published',word_count:340}]},{id:'atlas-pw-document',kind:'eskema',title:'Esquemas',sort_order:2,study_document_versions:[{id:'atlas-pw-version',version:gold.atlas_version,status:'published',word_count:600}]}]},MOCK_STUDY_TOPICS[1]] : MOCK_STUDY_TOPICS);
    }

    if (pathname.endsWith('/rest/v1/study_document_versions')) {
      if(atlasMode){if(url.searchParams.get('select')==='body_json')return json({body_json:gold});if(url.searchParams.get('id')==='eq.atlas-pw-version')return json({body_md:gold.sheets.map((s:{id:string;title:string;objective:string})=>`## <a id="${s.id}"></a>${s.title}\n\n${s.objective}`).join('\n\n')});return json({body_md:'## <a id="T01-E01-R010"></a>Garantía general del capítulo II\n\nArt. 53.1: garantía general.'});}
      return json({
        body_md: '# Tema 1 · Constitución Española\n\n## Valores superiores\n\nEl artículo 1.1 establece la libertad, la justicia, la igualdad y el pluralismo político.',
      });
    }

    if (pathname.endsWith('/rest/v1/user_preferences')) {
      if (method === 'POST' || method === 'PATCH') return json({});
      return json({
        user_id: userId,
        penalty_rule: 'quarter',
        visible_curriculum_ids: null,
        visible_practice_mode_ids: ['standard', 'review', 'simulacro', 'custom'],
        custom_support_mode: { showMarks: true, showNotes: true },
        updated_at: NOW_ISO,
      });
    }

    if (
      pathname.endsWith('/rest/v1/study_progress') ||
      pathname.endsWith('/rest/v1/study_annotations') ||
      pathname.endsWith('/rest/v1/question_notes') ||
      pathname.endsWith('/rest/v1/question_highlights') ||
      pathname.endsWith('/rest/v1/question_errata_reports') ||
      pathname.endsWith('/rest/v1/practice_profiles') ||
      pathname.endsWith('/rest/v1/opposition_configs') ||
      pathname.endsWith('/rest/v1/user_opposition_profiles') ||
      pathname.endsWith('/rest/v1/question_attempt_events') ||
      pathname.endsWith('/rest/v1/practice_attempts') ||
      pathname.endsWith('/rest/v1/user_question_state') ||
      pathname.endsWith('/rest/v1/practical_cases')
    ) {
      return json([]);
    }

    return json([]);
  });
};

