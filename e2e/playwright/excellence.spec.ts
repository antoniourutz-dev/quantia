import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const MOCK_SUPABASE_ORIGIN = 'https://playwright-mock.supabase.co';
const USER_ID = 'pw-student-a11y';
const CURRICULUM = 'administrativo';
const NOW_ISO = new Date().toISOString();

const MOCK_QUESTIONS = [
  {
    id: '201',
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
    id: '202',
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
];

const MOCK_STUDY_TOPICS = [
  {
    id: 'st-a11y-1',
    code: 'tema-1',
    topic_number: 1,
    title: 'Constitución Española de 1978',
    status: 'published',
    sort_order: 1,
    curriculum_key: CURRICULUM,
    study_documents: [
      {
        id: 'sd-a11y-1',
        kind: 'manual',
        title: 'Manual del Tema 1',
        sort_order: 1,
        study_document_versions: [
          {
            id: 'sdv-a11y-1',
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
];

const assertNoHorizontalOverflow = async (page: Page, contextLabel: string) => {
  const overflowPx = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflowPx, `Horizontal overflow on ${contextLabel}`).toBeLessThanOrEqual(2);
};

const assertWcagAA = async (page: Page, contextLabel: string) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.recharts-wrapper')
    .analyze();

  const blocking = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(
    blocking.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
    })),
    `WCAG AA critical/serious violations on ${contextLabel}`,
  ).toEqual([]);
};

const setupMockSession = async (page: Page, authenticated: boolean, curriculum = CURRICULUM) => {
  const futureExp = Math.floor(Date.now() / 1000) + 60 * 60;
  const fakeJwt = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${Buffer.from(
    JSON.stringify({ sub: USER_ID, role: 'authenticated', exp: futureExp }),
  ).toString('base64url')}.signature`;

  if (authenticated) {
    await page.addInitScript(
      ({ token, exp, userId, curriculum }) => {
        window.localStorage.setItem(
          'sb-playwright-mock-auth-token',
          JSON.stringify({
            access_token: token,
            refresh_token: 'pw-refresh-token',
            expires_in: 3600,
            expires_at: exp,
            token_type: 'bearer',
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
      },
      { token: fakeJwt, exp: futureExp, userId: USER_ID, curriculum },
    );
  }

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

    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'content-range',
        },
        body: JSON.stringify(body),
      });

    if (pathname.startsWith('/auth/v1/user')) {
      if (!authenticated) return json({ message: 'Unauthorized' }, 401);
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
      return json({ manager: false, keys: [curriculum] });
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
        total_questions: 2,
        seen_questions: 1,
        coverage_rate: 0.5,
        observed_accuracy_rate: 0.75,
        observed_accuracy_n: 12,
        observed_accuracy_sample_ok: true,
        exam_readiness_rate: 0.7,
        exam_readiness_confidence_flag: 'medium',
        backlog_overdue_count: 1,
        topic_breakdown: [],
        law_breakdown: [],
      });
    }
    if (pathname.includes('/rpc/get_readiness_dashboard')) {
      return json({ total_questions: 2, seen_questions: 1, mastered_questions: 1, accuracy_rate: 0.75 });
    }
    if (pathname.includes('/rpc/get_pressure_dashboard')) {
      return json({ sample_ok: true, learning_question_n: 12, learning_accuracy: 0.75, pressure_gap_raw: -0.02, confidence_flag: 'medium' });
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
    if (pathname.endsWith('/rest/v1/study_topics')) {
      if (method === 'HEAD') {
        return route.fulfill({
          status: 200,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'content-range',
            'content-range': '0-0/1',
          },
          body: '',
        });
      }
      return json(MOCK_STUDY_TOPICS);
    }
    if (pathname.endsWith('/rest/v1/user_preferences')) {
      if (method === 'POST' || method === 'PATCH') return json({});
      return json({
        user_id: USER_ID,
        penalty_rule: 'quarter',
        visible_curriculum_ids: null,
        visible_practice_mode_ids: ['standard', 'errors', 'topics', 'simulacro', 'challenge', 'custom'],
        custom_support_mode: { showMarks: true, showNotes: true },
        updated_at: NOW_ISO,
      });
    }
    return json([]);
  });
};

test.describe('Kuantia Excellence QA — WCAG 2.1 AA, Responsive & Simulacro', () => {
  test('AuthScreen passes WCAG 2.1 AA, supports ES/EU switch, and has zero overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupMockSession(page, false);
    await page.goto('/');

    await expect(page.getByLabel(/Usuario o correo electrónico/i)).toBeVisible();
    if ((page.viewportSize()?.width ?? 0) < 768) {
      await expect(page.getByLabel(/Usuario o correo electrónico/i)).toHaveCSS('font-size', '16px');
      await expect(page.locator('#auth-password')).toHaveCSS('font-size', '16px');
    }
    await assertNoHorizontalOverflow(page, 'AuthScreen (ES)');
    await assertWcagAA(page, 'AuthScreen (ES)');

    // Switch locale to Basque and verify accessible labels update
    await page.getByRole('button', { name: 'EU', exact: true }).click();
    await expect(page.getByLabel(/Erabiltzailea edo helbide elektronikoa/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, 'AuthScreen (EU)');
    expect(pageErrors).toEqual([]);
  });

  test('Core authenticated views pass WCAG 2.1 AA and have zero horizontal overflow', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupMockSession(page, true);
    await page.route('**/rest/v1/rpc/kuantia_feature_enabled', route => {
      if (route.request().method() === 'OPTIONS') return route.fallback();
      return route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: route.request().postDataJSON().p_feature_key === 'memory_learning',
      });
    });
    await page.goto('/');

    // 1. TestSelection landing
    await expect(page.getByTestId('today-plan-strip')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'TestSelection');
    await assertWcagAA(page, 'TestSelection');

    const navLandmark = page.getByRole('navigation', {
      name: isMobile ? /Navegación inferior/i : /Navegación principal/i,
    });
    if (isMobile) {
      await expect(page.getByRole('complementary', { name: 'Navegación principal' })).toHaveCount(0);
    }

    // 2. StatsDashboard
    await navLandmark.getByRole('button', { name: /^Estadísticas$/i }).click();
    await expect(page.getByRole('navigation', { name: /Secciones de estadísticas/i })).toBeVisible();
    await assertNoHorizontalOverflow(page, 'StatsDashboard');
    await assertWcagAA(page, 'StatsDashboard');

    // 3. Estudio / Temario (StudyTopicsLibrary)
    await navLandmark.getByRole('button', { name: /^Estudio$/i }).click();
    await expect(page.getByText('Constitución Española de 1978')).toBeVisible();
    if (isMobile) {
      const resources = page.getByRole('navigation', { name: 'Secciones de estudio' });
      const bar = page.getByTestId('shared-study-navigation');
      await expect(bar).toHaveCSS('position', 'static');
      await expect(resources.getByRole('button')).toHaveCount(4);
      const header = (await page.locator('.q-mobile-header').boundingBox())!;
      const tabs = (await resources.boundingBox())!;
      const filters = (await page.getByRole('group', { name: 'Filtrar temas' }).boundingBox())!;
      expect(tabs.y - (header.y + header.height)).toBeGreaterThanOrEqual(0);
      expect(tabs.y - (header.y + header.height)).toBeLessThan(24);
      expect(tabs.y + tabs.height).toBeLessThanOrEqual(filters.y);
      expect(await resources.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    }
    await assertNoHorizontalOverflow(page, 'StudyTopicsLibrary');
    await assertWcagAA(page, 'StudyTopicsLibrary');

    // 4. SettingsPanel (in sidebar footer on desktop, bottom nav on mobile)
    await (isMobile
      ? navLandmark.getByRole('button', { name: /^Ajustes$/i })
      : page.getByRole('complementary', { name: /Navegación principal/i }).getByRole('button', { name: /^Ajustes$/i })
    ).click();
    await expect(page.getByLabel(/Fecha de examen/i)).toBeVisible();
    await expect(page.getByLabel(/Repaso \(preguntas\/día\)/i)).toBeVisible();
    await expect(page.getByLabel(/Nuevas \(preguntas\/día\)/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, 'SettingsPanel');
    await assertWcagAA(page, 'SettingsPanel');
    expect(pageErrors).toEqual([]);
  });

  async function openGoldReader(page: Page) {
    await setupMockSession(page, true, 'gv_adm_c1_2026');
    const body = [
      '## Apartado de destino <a id="T01-E01-R001"></a>',
      '| Art. | Materia | Aspectos que debes recordar |\n| --- | --- | --- |\n| 39 | Familia | Protección social, económica y jurídica. |',
      ...Array.from({ length: 16 }, (_, index) =>
        `Párrafo ${index + 1}. ` + 'Texto del apartado para leer antes de la comprobación. '.repeat(5)),
    ].join('\n\n');
    const version = 'gold-mobile-version';
    const anchor = 'T01-E01-R001';
    const family = 'GF-T01-TEST';
    const headers = { 'access-control-allow-origin': '*' };
    const launchedAt = new Date().toISOString();
    let phase: 'reading' | 'ready' | 'practicing' = 'reading';
    await page.route('**/rest/v1/gold_pilot_access_v1?**', r => r.fulfill({ json: { enabled: true }, headers }));
    await page.route('**/rest/v1/study_document_versions?**', r => r.fulfill({ json: { body_md: body }, headers }));
    await page.route('**/rest/v1/gold_training_questions_v1?**', r => r.fulfill({
      headers,
      json: MOCK_QUESTIONS.map(q => ({
        ...q,
        audit_metadata: { gold_families_v1: { canonical_family_key: family, source_version_id: version, rule_id: anchor } },
      })),
    }));
    await page.route('**/rest/v1/rpc/gold_journey_v1', r => {
      if (r.request().method() === 'OPTIONS') return r.fallback();
      const { p_action } = r.request().postDataJSON();
      if (p_action === 'review') phase = 'ready';
      if (p_action === 'launch_section') phase = 'practicing';
      return r.fulfill({
        headers,
        json: { journey: {
          id: 'gold-mobile-journey', kind: 'focus', phase, focus_question_id: Number(MOCK_QUESTIONS[0].id),
          family, topic_number: 1, manual_version_id: version, manual_anchor: anchor,
          question_ids: MOCK_QUESTIONS.map(q => Number(q.id)), round: 1,
          reviewed_at: phase === 'reading' ? null : launchedAt, deferred_at: null,
          session_id: phase === 'practicing' ? 'gold-mobile-session' : null,
          launched_at: phase === 'practicing' ? launchedAt : null,
          answered_count: null, correct_count: null, revisit_after: null,
        }, deferred_focus_ids: [] },
      });
    });

    await page.goto('/#gold-learning');
    await page.getByRole('button', { name: 'Retomar lectura' }).click();
  }

  test('GOLD desktop gives tables more room while keeping the paragraphs readable', async ({ page, isMobile }) => {
    test.skip(isMobile, 'This test checks large desktop widths.');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openGoldReader(page);
    const article = page.getByTestId('gold-focused-article');
    const table = article.getByRole('table');
    const paragraph = article.getByText(/^Párrafo 1\./);
    await expect(table).toBeVisible();
    for (const width of [1920, 2560]) {
      await page.setViewportSize({ width, height: 1080 });
      const { width: panelWidth } = (await page.getByTestId('gold-focused-reader').boundingBox())!;
      const { width: tableWidth, x: tableLeft } = (await table.boundingBox())!;
      const { width: paragraphWidth, x: paragraphLeft } = (await paragraph.boundingBox())!;
      expect(tableWidth).toBeGreaterThan(panelWidth * 0.73);
      expect(tableWidth).toBeGreaterThan(paragraphWidth * 1.2);
      expect(Math.abs(tableLeft - paragraphLeft)).toBeLessThan(2);
      expect(await article.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    }
  });

  test('GOLD mobile reading stays unobstructed and the test keeps a single toolbar', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The mobile workspace has its own layout.');
    await openGoldReader(page);
    const article = page.getByTestId('gold-focused-article');
    const check = page.getByRole('button', { name: /Comprobar aprendizaje/ });
    await expect(article.getByRole('heading', { name: 'Apartado de destino' })).toBeVisible();
    await expect(check).toBeEnabled();
    await expect(check).not.toBeInViewport();
    const lastParagraph = article.getByText(/^Párrafo 16\./);
    await lastParagraph.scrollIntoViewIfNeeded();
    await expect(lastParagraph).toBeInViewport();
    const action = (await check.boundingBox())!;
    const reading = (await article.boundingBox())!;
    expect(action.y).toBeGreaterThanOrEqual(reading.y + reading.height);
    await check.click();

    const practice = page.locator('[data-compact-gold-practice]');
    const question = practice.getByRole('heading', { level: 2 }).first();
    await expect(question).toHaveText(MOCK_QUESTIONS[0].pregunta);
    await expect(page.getByTestId('gold-workspace-header')).toBeHidden();
    await expect(practice.getByTestId('practice-session-title')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Cambiar oposición' })).toHaveCount(0);
    expect((await question.boundingBox())!.y).toBeLessThan(166);
    await assertNoHorizontalOverflow(page, 'Práctica GOLD');
    const map = practice.getByRole('button', { name: /Mapa de preguntas/ });
    await map.click();
    await expect(practice.getByRole('button', { name: 'Pregunta 2', exact: true })).toBeVisible();
    await map.click();
    await expect(practice.getByRole('button', { name: 'Análisis' })).toBeVisible();
    await expect(practice.getByRole('button', { name: 'Duda' })).toBeVisible();
    await practice.getByRole('button', { name: 'Pausar sesión' }).click();
    const exit = page.getByRole('dialog', { name: '¿Quieres salir del test?' });
    await exit.getByRole('button', { name: 'Seguir en el test' }).click();
    await expect(exit).toBeHidden();
    await expect(question).toBeVisible();
    await practice.getByRole('button', { name: /La libertad, la justicia/ }).click();
    await practice.getByRole('button', { name: 'Pausar sesión' }).click();
    await exit.getByRole('button', { name: 'Pausar y salir' }).click();
    await expect(practice).toBeHidden();
    await page.getByRole('navigation', { name: 'Navegación inferior' })
      .getByRole('button', { name: 'GOLD-LEARNING' }).click();
    await page.getByRole('button', { name: 'Continuar práctica' }).click();
    await expect(practice.getByRole('group', { name: /La libertad, la justicia.*Respuesta correcta/ })).toBeVisible();
  });

  test('Mobile curriculum sheet stays reachable in a short viewport', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The mobile top bar only appears on small viewports.');
    await page.setViewportSize({ width: 568, height: 240 });
    await setupMockSession(page, true);
    await page.goto('/');

    const trigger = page.getByRole('button', { name: 'Cambiar oposición', exact: true });
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: 'Mis oposiciones' });
    await expect(sheet).toBeVisible();
    expect((await sheet.boundingBox())?.y).toBeGreaterThanOrEqual(0);

    const search = sheet.getByRole('searchbox', { name: 'Buscar oposición' });
    await expect(search).toHaveCSS('font-size', '16px');
    await search.fill('sin coincidencias');
    await expect(sheet.getByText('No hay oposiciones que coincidan.')).toBeVisible();
    await sheet.getByRole('button', { name: 'Gestionar oposiciones visibles' }).scrollIntoViewIfNeeded();
    await expect(sheet.getByRole('button', { name: 'Gestionar oposiciones visibles' })).toBeInViewport();

    await sheet.getByRole('button', { name: 'Cerrar selector de oposición' }).click();
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(search).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    const account = page.getByRole('button', { name: 'Abrir cuenta' });
    await account.click();
    const accountSheet = page.getByRole('dialog', { name: 'Cuenta' });
    await expect(accountSheet.getByRole('button', { name: 'Cerrar sesión' })).toBeInViewport();
    await accountSheet.getByRole('button', { name: 'Cerrar panel de cuenta' }).click();
    await expect(accountSheet).toBeHidden();
    await expect(account).toBeFocused();
  });

  test('Simulacro shows timer, protects exit with Escape-closable dialog, and passes WCAG AA', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupMockSession(page, true);
    await page.goto('/');

    await expect(page.getByTestId('today-plan-strip')).toBeVisible();
    await page.getByRole('navigation', { name: isMobile ? 'Navegación inferior' : 'Navegación principal' })
      .getByRole('button', { name: isMobile ? 'Test' : 'Realizar test', exact: true }).click();
    await page.getByRole('button', { name: /Simulacro/i }).first().click();

    // Start simulacro if mode selector requires clicking the start CTA
    const startBtn = page.getByRole('button', { name: /Empezar simulacro|Iniciar simulacro|Comenzar/i }).first();
    if (await startBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await startBtn.click();
    }

    // The fixture has two eligible questions for the requested fifty.
    await page.getByRole('button', { name: 'Aceptar e iniciar' }).click();

    const answered = page.getByRole('status', { name: 'Preguntas respondidas' });
    await expect(answered).toHaveText('0 de 2 respondidas');
    await expect(page.getByRole('button', { name: /^Análisis$/i })).toBeVisible();
    await assertNoHorizontalOverflow(page, 'TestInterface (Simulacro)');
    await assertWcagAA(page, 'TestInterface (Simulacro)');

    // Answer whichever mock question is shuffled first and flag it
    await page.getByRole('button', { name: /La libertad, la justicia|Diez días hábiles/i }).first().click();
    await expect(answered).toHaveText('1 de 2 respondidas');
    await page.getByRole('button', { name: /^Duda$/i }).click();

    // Clicking Salir opens accessible exit-confirmation modal; Escape closes it
    await page.getByRole('button', { name: /^Salir$/i }).click();
    const exitDialog = page.getByRole('dialog');
    await expect(exitDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(exitDialog).toBeHidden();

    // Finish cleanly and land on PostTestStats
    await page.getByRole('button', { name: /^Siguiente$/i }).first().click();
    await expect(answered).toHaveText('1 de 2 respondidas');
    await page.getByRole('button', { name: /^Finalizar(\s+test)?$/i }).first().click();
    await expect(page.getByRole('button', { name: /Ver desglose|Ver mis estadísticas/i }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'PostTestStats');
    expect(pageErrors).toEqual([]);
  });
});
