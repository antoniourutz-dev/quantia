import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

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
const motorGold = JSON.parse(readFileSync(new URL('../../src/features/studyTopics/fixtures/T09_ESKEMA_MOTOR_v0.2.json', import.meta.url), 'utf8'));
const PILOT_VERSION_ID = 'fde2b5fd-18ac-4cdf-b2fc-3cdbdf18cf56';
const setupMockQuantia = async (page: Page, atlasMode = false, motorMode = false, canReview = true) => {
  const fixture = motorMode ? motorGold : gold;
  const oldFixture = motorMode ? {...motorGold,atlas_version:'0.1',sheets:motorGold.sheets.map((s:Record<string,unknown>)=>{const copy={...s};delete copy.motor;return copy;})} : gold;
  const atlasVersions = motorMode ? [{id:'atlas-pw-version',version:'0.1',status:'published',word_count:600},...(canReview?[{id:PILOT_VERSION_ID,version:'0.2',status:'draft',word_count:600}]:[])] : [{id:'atlas-pw-version',version:gold.atlas_version,status:'published',word_count:600}];
  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const fakeHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const fakePayload = Buffer.from(
    JSON.stringify({ sub: USER_ID, email: 'opositor@quantia.test', exp: futureExp, role: 'authenticated' }),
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
    { token: fakeJwt, exp: futureExp, userId: USER_ID, curriculum: CURRICULUM },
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
        id: USER_ID,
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
      return json({ manager: false, keys: [CURRICULUM] });
    }

    if (pathname.includes('/rpc/get_quantia_management_permissions')) {
      return json({ permissions: {}, is_owner: false });
    }

    if (pathname.includes('/rpc/get_my_account_identity')) {
      return json({
        user_id: USER_ID,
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
        user_id: USER_ID,
        curriculum: CURRICULUM,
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
      return json(atlasMode ? [{...MOCK_STUDY_TOPICS[0],id:fixture.topic_id,code:fixture.topic_code,topic_number:motorMode?9:1,title:motorMode?'Empleo público vasco':MOCK_STUDY_TOPICS[0].title,study_documents:[{id:fixture.source.document_id,kind:'manual',title:'Manual',sort_order:1,study_document_versions:[{id:fixture.source.version_id,version:fixture.source.version,status:'published',word_count:340}]},{id:'atlas-pw-document',kind:'eskema',title:'Esquemas',sort_order:2,study_document_versions:atlasVersions}]},MOCK_STUDY_TOPICS[1]] : MOCK_STUDY_TOPICS);
    }

    if (pathname.endsWith('/rest/v1/study_document_versions')) {
      if(atlasMode){const review=url.searchParams.get('id')==='eq.'+PILOT_VERSION_ID;if(review&&!canReview)return json(null,406);const selected=review?fixture:oldFixture;if(url.searchParams.get('select')==='body_json')return json({body_json:selected});if(url.searchParams.get('id')==='eq.atlas-pw-version'||review)return json({body_md:selected.sheets.map((s:{id:string;title:string;objective:string})=>`## <a id="${s.id}"></a>${s.title}\n\n${s.objective}`).join('\n\n')});return json({body_md:'## <a id="T01-E01-R010"></a>Garantía general del capítulo II\n\nArt. 53.1: garantía general.'});}
      return json({
        body_md: '# Tema 1 · Constitución Española\n\n## Valores superiores\n\nEl artículo 1.1 establece la libertad, la justicia, la igualdad y el pluralismo político.',
      });
    }

    if (pathname.endsWith('/rest/v1/user_preferences')) {
      if (method === 'POST' || method === 'PATCH') return json({});
      return json({
        user_id: USER_ID,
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
test('Temario displays Esquemas only for available material and opens GOLD', async ({page},testInfo)=>{
  await setupMockQuantia(page,true);
  await page.goto('/#temario/1/manual');
  await expect(page.getByRole('button',{name:'Volver al temario'})).toBeVisible();
  await page.getByRole('button',{name:'Volver al temario'}).click();
  const entry=page.getByTestId('study-topic-material-1-eskema');
  await expect(entry).toHaveText('Esquemas');
  await expect(page.getByTestId('study-topic-material-2-eskema')).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('eskema-temario.png')});
  await entry.click();
  await expect(page.locator('.eskema-atlas')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Constitución · estructura del Tema 01'})).toBeVisible();
  const sheet=page.locator('.esk-sheet').filter({has:page.locator('#T01-ESK-001')});
  await expect(sheet.getByRole('heading',{name:/Garantías constitucionales/})).toBeVisible();
  await sheet.getByRole('button',{name:'Practicar de memoria'}).click();
  await sheet.getByRole('button',{name:'He respondido mentalmente'}).click();
  await expect(sheet.getByText('Respuesta de referencia')).toBeVisible();
  await sheet.getByRole('button',{name:'Estudiar',exact:true}).click();
  await sheet.getByRole('button',{name:'Art. 53.1 · Manual',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Garantía general del capítulo II'})).toBeVisible();
});

test('Motor 2 real T09 fixture opens inside Temario reader, checks modes and clocks', async ({page},testInfo)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await setupMockQuantia(page,true,true);
 await page.goto('/?eskemaReview='+PILOT_VERSION_ID+'#temario/9/eskema');
 await expect(page.getByText('Revisión explícita · atlas 0.2 · borrador. El progreso de lectura no se guarda.')).toBeVisible();
 await expect(page.locator('.eskema-atlas')).toBeVisible();
 const sheet=page.locator('.esk-sheet').filter({has:page.locator('#T09-ESK-009')});
 const chart=sheet.getByRole('region',{name:'Semanas de nacimiento y adopción · comparación por redacción'});
 await chart.scrollIntoViewIfNeeded();
 await expect(chart).toBeVisible();
 for(const n of [19,20,32,34])await expect(chart.getByText(n+' semanas',{exact:true})).toBeVisible();
 await expect(sheet.getByLabel('Contexto normativo')).toContainText('NV09-01');
 await page.screenshot({path:testInfo.outputPath('motor2-comparison.png')});
 await sheet.getByRole('button',{name:'Practicar de memoria'}).click();
 await expect(chart).toHaveCount(0);
 await expect(sheet.getByLabel('Contexto normativo')).not.toContainText('20/34 semanas');
 await expect(sheet.getByText('Respuesta de referencia')).toHaveCount(0);
 await sheet.getByRole('button',{name:'He respondido mentalmente'}).click();
 await expect(sheet.getByText('Respuesta de referencia')).toBeVisible();
 await sheet.getByRole('button',{name:'Estudiar',exact:true}).click();
 const clocks=page.getByRole('region',{name:'Tres relojes jurídicos independientes'});
 await clocks.scrollIntoViewIfNeeded();
 await expect(clocks).toBeVisible();
 await expect(clocks.getByText(/Comisión o cese si continuada/)).toBeVisible();
 await expect(clocks.getByText(/Cumplimiento de la sanción/)).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('motor2-clocks.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2);
 expect(errors).toEqual([]);
});

test('Motor review link does not select hidden draft or change default published version',async ({page})=>{
 await setupMockQuantia(page,true,true,false);
 await page.goto('/?eskemaReview='+PILOT_VERSION_ID+'#temario/9/eskema');
 await expect(page.getByText(/La versión de revisión solicitada no está disponible/)).toBeVisible();
 await expect(page.locator('.eskema-atlas')).toBeVisible();
 await expect(page.getByRole('region',{name:'Tres relojes jurídicos independientes'})).toHaveCount(0);
 await expect(page.getByText(/Atlas 0.1 ·/)).toBeVisible();
});
