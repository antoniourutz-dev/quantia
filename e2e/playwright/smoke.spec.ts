import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';

const MOCK_SUPABASE_ORIGIN = 'https://playwright-mock.supabase.co';
const USER_ID = 'pw-student-1';
const CURRICULUM = 'administrativo';

const NOW_ISO = new Date().toISOString();
const THREE_DAYS_AGO_ISO = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const FIVE_DAYS_AGO_ISO = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

const MOCK_QUESTIONS = [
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
const setupMockQuantia = async (page: Page, atlasMode = false, curriculumKey = CURRICULUM, userId = USER_ID) => {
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
          'access-control-allow-headers': '*',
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

test.describe('Quantia Real-Browser Smoke E2E (P2)', () => {
  test('SRS + ROI TodayPlanStrip launches test in Analysis Mode -> PostTestStats Nota Neta -> jumps to Temario', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await setupMockQuantia(page);
    await page.goto('/');

    // 1. TodayPlanStrip renders hydrated with the learner-facing adaptive objectives
    const strip = page.getByTestId('today-plan-strip');
    await expect(strip).toBeVisible();
    await expect(strip).toHaveAttribute('data-hydrated', 'true');
    const goals = page.getByTestId('today-plan-goals');
    await expect(goals).toContainText(/repaso/i);
    const details = page.getByTestId('today-plan-details');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(details.getByText(/recuperar conocimientos/i)).toBeHidden();
    await details.locator('summary').click();
    await expect(details.getByText(/recuperar conocimientos/i)).toBeVisible();
    await details.locator('summary').click();
    const tenMinutes = strip.getByRole('button', { name: '10 min', exact: true });
    await tenMinutes.click();
    await expect(tenMinutes).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('today-plan-session-meta')).toContainText(/~10 min/);
    await strip.getByRole('button', { name: 'Automático', exact: true }).click();
    await expect(tenMinutes).toHaveAttribute('aria-pressed', 'false');

    // 2. Launch the original automatic SRS + ROI hybrid session
    await strip.getByTestId('today-plan-start').click();
    await expect(page.getByText(/artículo 1\.1|Ley 39\/2015/i).first()).toBeVisible();

    // 3. Toggle Modo Análisis and answer via letter-only button A
    const analysisToggle = page.getByRole('button', { name: /^Análisis$/i });
    await expect(analysisToggle).toBeVisible();
    await analysisToggle.click();
    await expect(analysisToggle).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: /Responder opción A/i }).click();

    // 4. Advance to the end of the 4-question session and finish test
    await page.getByRole('button', { name: /Siguiente/i }).click();
    await page.getByRole('button', { name: /Dejar en blanco/i }).click();
    await page.getByRole('button', { name: /Dejar en blanco/i }).click();
    await page.getByRole('button', { name: /Finalizar/i }).first().click();

    // 5. PostTestStats shows Nota Neta /10 & Por tema / ley -> Ver en temario
    await expect(page.getByText(/Nota neta/i).first()).toBeVisible();
    const dailySummary = page.getByTestId('daily-practice-summary');
    await expect(dailySummary).toBeVisible();
    await expect(dailySummary.getByText('Repaso', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Ver desglose/i }).click();
    const openTopicBtn = page.getByTestId('post-test-open-topic-1');
    await expect(openTopicBtn).toBeVisible();
    await openTopicBtn.click();

    // 6. Temario reader opens directly to Tema 1 with "Test" bridge button
    await expect(page.getByTestId('study-reader-practice-topic')).toBeVisible();
    await page.getByTestId('study-reader-practice-topic').click();

    // 7. Clicking "Test" inside Temario reader launches a topic test
    await expect(page.getByRole('button', { name: /^Análisis$/i })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('StatsDashboard 3 tabs stay non-sticky on scroll with zero horizontal overflow', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupMockQuantia(page);
    await page.goto('/');

    await expect(page.getByTestId('today-plan-strip')).toBeVisible();

    // Navigate to Estadísticas via visible mobile bottom tab bar or desktop sidebar
    const navLandmark = page.getByRole('navigation', {
      name: isMobile ? /Navegación inferior/i : /Navegación principal/i,
    });
    await navLandmark.getByRole('button', { name: /^Estadísticas$/i }).click();

    const tabsNav = page.getByRole('navigation', { name: /Secciones de estadísticas/i });
    await expect(tabsNav).toBeVisible();

    // Verify tabs are NOT position: sticky (guards against the scroll overlay regression)
    const navPosition = await tabsNav.evaluate((el) => window.getComputedStyle(el).position);
    expect(navPosition).not.toBe('sticky');
    expect(navPosition).not.toBe('fixed');

    // Switch through all 3 lightweight tabs cleanly (matches both desktop full and mobile short labels)
    const syllabusTab = tabsNav.getByRole('tab', { name: /Temario/i });
    await syllabusTab.click();
    await expect(syllabusTab).toHaveAttribute('aria-selected', 'true');

    const evolutionTab = tabsNav.getByRole('tab', { name: /Evolución/i });
    await evolutionTab.click();
    await expect(evolutionTab).toHaveAttribute('aria-selected', 'true');

    // Verify no horizontal overflow on desktop or mobile (390x844)
    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowPx).toBeLessThanOrEqual(2);
    expect(pageErrors).toEqual([]);
  });
});

// Production-shaped UI, real GOLD fixture, simulated data transport; no writes to Supabase.
async function expectNoHorizontalOverflow(loc: Locator) {
  await expect(loc).toBeVisible();
  await expect.poll(() => loc.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}

test('Temario abre Esquemas solo cuando hay material publicado', async ({page},testInfo)=>{
  await setupMockQuantia(page,true);
  await page.goto('/#temario/1/manual');
  await expect(page.getByRole('button',{name:'Volver al temario'})).toBeVisible();
  await page.getByRole('button',{name:'Volver al temario'}).click();
  await page.getByRole('button',{name:'Más materiales del Tema 2',exact:true}).click();
  await expect(page.getByTestId('study-topic-material-2-eskema')).toHaveCount(0);
  await page.getByRole('button',{name:'Más materiales del Tema 1',exact:true}).click();
  const entry=page.getByTestId('study-topic-material-1-eskema');
  await expect(entry).toHaveText('Esquemas');
  await page.screenshot({path:testInfo.outputPath('eskema-temario.png')});
  await entry.click();
  const atlas = page.locator('.eskema-atlas');
  await expectNoHorizontalOverflow(atlas);
  await expectNoHorizontalOverflow(page.locator('[data-study-reader-scroll]'));
  await expect(page.getByRole('heading',{name:'Constitución · estructura del Tema 01'})).toBeVisible();
  const sheet=page.locator('.esk-sheet').filter({has:page.locator('#T01-ESK-001')});
  await expect(sheet.getByRole('heading',{name:/Garantías constitucionales/})).toBeVisible();
  await sheet.getByRole('button',{name:'Practicar de memoria'}).click();
  const response = sheet.getByRole('textbox').first();
  if ((page.viewportSize()?.width ?? 0) <= 760) {
    await expect(response).toHaveCSS('font-size', '16px');
  }
  await response.fill('Respuesta de prueba');
  await sheet.getByRole('button',{name:'Comprobar respuesta',exact:true}).click();
  await expect(sheet.getByText('Respuesta de referencia')).toBeVisible();
  await expectNoHorizontalOverflow(atlas);
  await sheet.getByRole('button',{name:'Estudiar',exact:true}).click();
  await sheet.getByRole('button',{name:'Art. 53.1 · Manual',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Garantía general del capítulo II'})).toBeVisible();
});

const examCurriculum = 'gv_adm_c1_2026';
const examDraftKey = 'kuantia.simulacro.v2:' + USER_ID + ':' + examCurriculum;
async function openTestSelection(page: Page) {
  const nav = page.getByRole('navigation', { name: /Navegación (inferior|principal)/ });
  await nav.getByRole('button', { name: /^(Test|Realizar test)$/ }).click();
  await expect(page.getByRole('button', { name: 'Simulacro', exact: true })).toBeVisible();
}
async function examFixture(page: Page, size: number, user = USER_ID) {
  await page.context().route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await setupMockQuantia(page, false, examCurriculum, user);
  const rows = Array.from({length: size}, (_, i) => ({
    ...MOCK_QUESTIONS[0], id: String(1001+i), numero: i+1, pregunta: 'Pregunta ficticia ' + (i+1),
    curriculum: examCurriculum, curriculum_key: examCurriculum, question_origin: 'own', audit_status: 'approved',
    opcion_a: 'Opción correcta', opcion_b: 'Distractor', respuesta_correcta: 'A',
  }));
  await page.route('**/rest/v1/preguntas?**', r => {
    const method = r.request().method();
    if (method === 'OPTIONS') return r.fallback();
    const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
    if (method === 'HEAD') return r.fulfill({
      status: 200, headers: { ...headers, 'content-range': `0-${rows.length - 1}/${rows.length}` }, body: '',
    });
    return r.fulfill({ json: rows, headers });
  });
  await page.goto('/');
  await openTestSelection(page);
}
async function prepareExam(page: Page) {
  await page.getByRole('button',{name:'Simulacro',exact:true}).click();
  await page.getByRole('button',{name:'Iniciar simulacro'}).click();
}
const draftOf = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), examDraftKey);

test('Simulacro C1 conserva el formato, el intento y el plazo al reabrir',async({page,context})=>{
  await examFixture(page,4);
  await prepareExam(page);
  await expect(page.getByText('4 / 50 preguntas solicitadas · 6 min.')).toBeVisible();
  expect(await draftOf(page)).toBeNull();
  await page.getByRole('button',{name:'Volver',exact:true}).click();
  expect(await draftOf(page)).toBeNull();
  await page.getByRole('button',{name:'Iniciar simulacro'}).click();
  await page.getByRole('button',{name:'Aceptar e iniciar'}).click();
  const firstAnswer = page.getByRole('button',{name:/Opción correcta/});
  await expect(firstAnswer).toBeEnabled();
  const originalAnswerLabel = await firstAnswer.getAttribute('aria-label');
  await firstAnswer.click();
  await page.getByRole('button',{name:'Duda',exact:true}).click();
  await page.getByRole('button',{name:'Siguiente',exact:true}).first().click();
  await page.getByRole('button',{name:'Dejar en blanco'}).first().click();
  const saved=await draftOf(page);
  expect(saved.index).toBe(2);
  expect(saved.flags).toEqual([saved.ids[0]]);
  expect(JSON.stringify(saved)).not.toMatch(/correctOption|correctAnswer|isCorrect|Pregunta ficticia/);
  await page.close();
  const reopened=await context.newPage();
  await examFixture(reopened,4);
  await reopened.getByRole('button',{name:'Continuar simulacro'}).click();
  const map = reopened.getByRole('button',{name:/Mapa de preguntas/});
  await expect(map).toHaveAccessibleName(/Mapa de preguntas.*3 \/ 4/);
  expect(await draftOf(reopened)).toEqual(saved);
  await expectNoHorizontalOverflow(reopened.locator('#main-content'));
  await map.click();
  await expect(reopened.getByText('Con duda: 1',{exact:true})).toBeVisible();
  await reopened.getByRole('button',{name:'Pregunta 1',exact:true}).click();
  await expect(reopened.getByRole('button',{name:'En duda',exact:true})).toHaveAttribute('aria-pressed','true');
  const restoredAnswer = reopened.getByRole('button',{name:/Opción correcta/});
  await expect(restoredAnswer).toHaveAttribute('aria-pressed','true');
  expect(await restoredAnswer.getAttribute('aria-label')).toBe(originalAnswerLabel);
  await map.click();
  await reopened.getByRole('button',{name:'Pregunta 3',exact:true}).click();
  await reopened.getByRole('button').filter({hasText:'Distractor'}).first().click();
  await reopened.getByRole('button',{name:'Siguiente',exact:true}).first().click();
  await reopened.getByRole('button',{name:/Finalizar/}).first().click();
  await expect(reopened.getByText('1,88/10',{exact:true})).toBeVisible();
  await expect(reopened.getByText(/2 en blanco sin penalización/)).toBeVisible();
  await reopened.getByRole('button',{name:'Revisar errores'}).click();
  await expect(reopened.getByText('Tu respuesta',{exact:true})).toBeVisible();
  expect(await draftOf(reopened)).toBeNull();
});

test('Simulacro C1 con banco suficiente, nuevo intento y vencimiento',async({page})=>{
  await examFixture(page,55);await prepareExam(page);
  await expect(page.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
  const saved=await draftOf(page);expect(saved.ids).toHaveLength(50);
  await page.reload();
  await openTestSelection(page);
  await page.getByRole('button',{name:'Nuevo simulacro'}).click();await prepareExam(page);
  await expect(page.getByText(/se sustituirá tu intento/)).toBeVisible();
  await page.getByRole('button',{name:'Volver',exact:true}).click();
  expect((await draftOf(page)).id).toBe(saved.id);
  await page.getByRole('button',{name:'Nuevo simulacro'}).click();
  await page.getByRole('button',{name:'Iniciar simulacro'}).click();
  await page.getByRole('button',{name:'Aceptar e iniciar'}).click();
  await expect(page.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
  const replacement=await draftOf(page);expect(replacement.id).not.toBe(saved.id);
  await page.reload();
  await page.evaluate(key=>{const a=JSON.parse(localStorage.getItem(key)!);a.deadline=Date.now()-1000;
    a.startedAt=a.deadline-a.ids.length*90000;localStorage.setItem(key,JSON.stringify(a));},examDraftKey);
  await page.reload();
  await openTestSelection(page);
  await page.getByRole('button',{name:'Finalizar simulacro vencido'}).click();
  await expect(page.getByText(/50 en blanco sin penalización/)).toBeVisible();
  expect(await draftOf(page)).toBeNull();
});

test('Simulacro C1 reintenta una carga bloqueada sin iniciar dos exámenes',async({page})=>{
  test.setTimeout(65000);
  await examFixture(page,55);
  let unblock!:()=>void;
  const held=new Promise<void>(resolve=>{unblock=resolve;});
  let requests=0;
  await page.route('**/rest/v1/preguntas?**',async r=>{
    if (++requests===1) await held;
    return r.fallback();
  });
  await page.clock.install();
  await prepareExam(page);
  await expect(page.getByText(/Cargando preguntas del simulacro/)).toBeVisible();
  expect(await draftOf(page)).toBeNull();
  const retry=page.getByRole('button',{name:'Reintentar',exact:true});
  await page.clock.fastForward(21_000);
  await expect(retry).not.toBeVisible();
  await page.clock.fastForward(20_000);
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
  const accepted=await draftOf(page);unblock();
  await expect.poll(()=>requests).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(350);
  expect((await draftOf(page)).id).toBe(accepted.id);
});

test('Simulacro C1 acota los intentos por alumno en el mismo navegador',async({page,context})=>{
  await examFixture(page,55);await prepareExam(page);
  await expect(page.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
  const saved=await draftOf(page);await page.close();
  const other=await context.newPage();await examFixture(other,55,'pw-student-2');
  await expect(other.getByRole('button',{name:'Continuar simulacro'})).toHaveCount(0);
  await prepareExam(other);await expect(other.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
  expect((await draftOf(other)).id).toBe(saved.id);
});

test('Simulacro C1 recupera un error de catálogo con reintento',async({page})=>{
  await examFixture(page,55);
  const catalog='**/rpc/c1_practical_question_ids';
  await page.route(catalog,r=>r.fulfill({status:400,json:{message:'Error simulado'}}));
  await prepareExam(page);
  await expect(page.getByText(/No se han podido cargar las preguntas del simulacro/)).toBeVisible();
  expect(await draftOf(page)).toBeNull();
  await page.unroute(catalog);
  await page.getByRole('button',{name:'Reintentar',exact:true}).click();
  await expect(page.getByRole('button',{name:'Salir',exact:true})).toBeVisible();
});

test('Temario Administrativo C1: 34 títulos claros, búsqueda oficial y práctica vinculada', async ({page,isMobile}) => {
  const c1 = 'gv_adm_c1_2026';
  await setupMockQuantia(page, false, c1);
  const official7 = 'Administración electrónica. Sede y portal: sistemas de identificación y firma electrónica. El archivo y el expediente administrativo.';
  const official30 = 'El acto administrativo: concepto, forma, silencio administrativo, nulidad y anulabilidad';
  const docs = ['manual', 'eskema', 'repaso', 'cuaderno', 'soluciones', 'errores'];
  const catalog = Array.from({length:34}, (_, i) => {
    const n=i+1;
    return {
      id:`c1-topic-${n}`, code:`tema-${n}`, topic_number:n, sort_order:n, status:'published',
      title:n===7?official7:n===30?official30:`Enunciado oficial completo para el tema ${n}`, curriculum_key:c1,
      study_documents:docs.map((kind, sort_order)=>({id:`c1-d-${n}-${kind}`,kind,title:kind,sort_order,
        study_document_versions:[{id:`c1-v-${n}-${kind}`,version:n===7?'1.5':'1.4',status:'published',word_count:500}]})),
    };
  });
  const reply=(value:unknown)=>({json:value,headers:{'access-control-allow-origin':'*'}});
  await page.route('**/rest/v1/study_topics?**', r => r.request().method()==='HEAD'
    ? r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-expose-headers':'content-range','content-range':'0-33/34'}})
    : r.fulfill(reply(catalog)));
  const body=[
    '## <a id="T07-E04-R017"></a>4. Identificación y firma electrónica',
    '', 'Texto independiente para estudiar la firma.',
    '', '## <a id="T07-E05-R023"></a>5. Archivo electrónico',
    '', 'Texto del apartado sin preguntas asociadas.',
  ].join('\n');
  await page.route('**/rest/v1/study_document_versions?**', r=>r.fulfill(reply({body_md:body})));
  await page.route('**/rpc/c1_practical_question_ids',r=>r.fulfill(reply([])));
  await page.route('**/rest/v1/preguntas?**', r=>{
    if(r.request().method()==='HEAD')return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-expose-headers':'content-range','content-range':'0-0/1'}});
    return r.fulfill(reply([{...MOCK_QUESTIONS[0],id:'70701',pregunta:'¿Qué permite la firma electrónica?',study_topic_id:'c1-topic-7',
      study_section_key:'T07-E04-R017',curriculum:c1,curriculum_key:c1,audit_status:'approved',question_origin:'own'}]));
  });
  await page.goto('/#temario/7/manual');
  const reader=page.getByRole(isMobile?'dialog':'region',{name:'Tema 7 · Administración electrónica'});
  await expect(reader.getByRole('heading',{name:'Tema 7 · Administración electrónica',level:1})).toBeVisible();
  await expect(reader.getByText(official7,{exact:true})).toBeHidden();
  const officialTitle = reader.locator('summary').filter({ hasText: 'Enunciado oficial completo' });
  if (isMobile) await officialTitle.tap();
  else await officialTitle.click();
  await expect(reader.getByText(official7,{exact:true})).toBeVisible();
  await officialTitle.click();
  await reader.getByRole('navigation',{name:'Apartados principales'}).getByRole('link',{name:/Identificación y firma/}).click();
  const inline=reader.getByRole('button',{name:'Practicar este apartado: Sistemas de identificación y firma electrónica'});
  await inline.scrollIntoViewIfNeeded();
  await expect(inline).toBeVisible();
  await expect(reader.locator('article').getByRole('button',{name:/Practicar este apartado/})).toHaveCount(1);
  expect(await inline.evaluate(el=>Boolean((el.closest('article')?.querySelector('#T07-E05-R023')?.compareDocumentPosition(el) ?? 0) & Node.DOCUMENT_POSITION_PRECEDING))).toBe(true);
  await reader.getByRole('button',{name:'Volver al temario',exact:true}).click();
  const list = page.getByRole('list', { name: 'Temas y recursos' });
  await expect(page.getByText('34 / 34 temas', { exact: true })).toBeVisible();
  await expect(page.getByRole('button',{name:'Continuar estudiando · Tema 7',exact:true})).toBeVisible();
  await expect(list.getByTestId(/study-topic-card-\d+$/)).toHaveCount(34);
  await expectNoHorizontalOverflow(page.locator('#main-content'));
  await expect(page.getByTestId('study-topic-card-34').getByRole('heading',{name:'Responsabilidad administrativa'})).toBeVisible();
  const search=page.getByRole('searchbox',{name:'Buscar tema'});
  await search.fill('silencio administrativo');
  await expect(page.getByTestId(/study-topic-card-\d+$/)).toHaveCount(1);
  const t30=page.getByTestId('study-topic-card-30');
  await expect(t30.getByRole('heading',{name:'Acto administrativo'})).toBeVisible();
  await expect(t30.getByRole('button',{name:/Estudiar Tema 30/})).toBeVisible();
  await expect(t30.getByTestId('study-topic-material-30-cuaderno')).toBeHidden();
  await t30.getByRole('button',{name:'Más materiales del Tema 30',exact:true}).click();
  await expect(t30.getByRole('button',{name:/Repasar Tema 30/})).toBeVisible();
  await expect(t30.getByRole('button',{name:/Practicar Tema 30/})).toBeVisible();
  await expect(t30.getByTestId('study-topic-material-30-cuaderno')).toBeVisible();
  await expect(t30.getByTestId('study-topic-material-30-soluciones')).toBeVisible();
  await expect(t30.getByText(official30,{exact:false})).toBeVisible();
  await expectNoHorizontalOverflow(t30);
  await page.getByRole('button',{name:'Vista de tarjetas',exact:true}).click();
  await expect(list).toHaveAttribute('data-layout','grid');
  await expectNoHorizontalOverflow(t30);
  await expectNoHorizontalOverflow(page.locator('#main-content'));
  await t30.getByRole('button',{name:/Repasar Tema 30/}).click();
  await expect(page).toHaveURL(/#temario\/30\/repaso$/);
  await page.goto('/#temario/7/manual');
  await reader.getByRole('navigation',{name:'Apartados principales'}).getByRole('link',{name:/Identificación y firma/}).click();
  await inline.click();
  await expect(page.getByText('¿Qué permite la firma electrónica?',{exact:true})).toBeVisible();
});
