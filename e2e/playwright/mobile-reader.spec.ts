import { expect, test, type Page } from '@playwright/test';
import { setupMockQuantia, USER_ID } from './quantiaFixture';

const origin = 'https://playwright-mock.supabase.co';
const headers = { 'access-control-allow-origin': '*' };
const reader = (page: Page) => page.locator('.study-reader');
const catalog = (page: Page) => page.getByRole('list', { name: 'Temas y recursos' });
const close = (page: Page) => page.getByRole('button', { name: 'Volver al temario', exact: true });
const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
};

async function fixture(page: Page) {
  await setupMockQuantia(page);
  let saved: Record<string, unknown> | null = null;
  await page.route(`${origin}/rest/v1/study_document_versions*`, route => route.fulfill({ headers, json: {
    body_md: Array.from({ length: 60 }, (_, i) => `## Apartado ${i + 1}\n\n${'Texto de estudio para comprobar lectura y desplazamiento. '.repeat(15)}`).join('\n\n'),
  } }));
  await page.route(`${origin}/rest/v1/rpc/save_user_study_progress`, async route => {
    const body = route.request().postDataJSON();
    saved = { user_id: USER_ID, document_id: body.p_document_id, version_id: body.p_version_id,
      progress: body.p_progress, last_block: body.p_last_block, completed_at: null, updated_at: new Date().toISOString() };
    await route.fulfill({ headers, json: saved });
  });
  await page.route(`${origin}/rest/v1/user_study_progress*`, route => route.fulfill({ headers, json: saved ? [saved] : [] }));
  return () => saved;
}

test.describe('MOBILE-FIX-01', () => {
  test('repeated internal close works without history events; session, filter, focus and catalog scroll survive', async ({ page, isMobile }, info) => {
    const errors = collectErrors(page);
    const saved = await fixture(page);
    await page.goto('/#temario/1/manual');
    await expect(reader(page)).toBeVisible();
    await close(page).click();
    await expect(catalog(page)).toBeVisible();
    const token = await page.evaluate(() => localStorage.getItem('sb-playwright-mock-auth-token'));
    await page.getByRole('searchbox', { name: 'Buscar tema' }).fill('Constitución');
    // Enough catalogue height to exercise the real app's scroll container.
    await catalog(page).evaluate(el => { (el as HTMLElement).style.paddingTop = '700px'; (el as HTMLElement).style.paddingBottom = '1500px'; });
    const trigger = page.getByTestId('study-topic-material-1-manual');
    await trigger.scrollIntoViewIfNeeded();
    const scrollBefore = await page.locator('[data-app-scroll-container]').evaluate(el => el.scrollTop);
    const historyBefore = await page.evaluate(() => history.length);
    await page.evaluate(() => { history.back = () => {}; });
    for (let i = 0; i < 5; i++) {
      await trigger.click();
      await expect(reader(page)).toBeVisible();
      await expect(page.locator('[data-study-reader-scroll] h2').first()).toBeVisible();
      await page.locator('[data-study-reader-scroll]').evaluate(el => { el.scrollTop = 1800; el.dispatchEvent(new Event('scroll')); });
      await expect.poll(async () => Boolean(saved()?.progress) || await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('kuantia.study.pending:')))).toBeTruthy();
      await close(page).click();
      await expect(catalog(page)).toBeVisible();
      await expect(page.getByTestId('study-reader-host')).toBeHidden();
      expect(await page.evaluate(() => history.length)).toBe(historyBefore + 1);
      await expect(trigger).toBeFocused();
      await expect(page.getByRole('searchbox', { name: 'Buscar tema' })).toHaveValue('Constitución');
      await expect.poll(() => page.locator('[data-app-scroll-container]').evaluate(el => el.scrollTop)).toBeCloseTo(scrollBefore, 0);
    }
    // An orphaned portal node must never hide the menu again.
    await page.getByTestId('study-reader-host').evaluate(el => el.appendChild(document.createTextNode(' ')));
    await expect(catalog(page)).toBeVisible();
    await expect(page.getByRole('navigation', { name: isMobile ? 'Navegación inferior' : 'Navegación principal', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    expect(await page.evaluate(() => localStorage.getItem('sb-playwright-mock-auth-token'))).toBe(token);
    expect(saved()?.progress).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await catalog(page).evaluate(el => { (el as HTMLElement).style.paddingTop = ''; (el as HTMLElement).style.paddingBottom = ''; });
    await page.locator('[data-app-scroll-container]').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: info.outputPath('catalog-after-repeated-close.png') });
  });

  test('native Back and Forward reopen the reader, including a direct-link reload', async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await fixture(page);
    await page.goto('/#temario/1/manual');
    await expect(reader(page)).toBeVisible();
    await close(page).click();
    for (let i = 0; i < 3; i++) {
      await page.getByTestId('study-topic-material-2-manual').click();
      await expect(reader(page)).toBeVisible();
      await expect(page.getByTestId('study-progress-sync')).toContainText('Progreso al día');
      await page.goBack();
      await expect(catalog(page)).toBeVisible();
      if (i === 0) {
        await page.getByRole('navigation', { name: isMobile ? 'Navegación inferior' : 'Navegación principal', exact: true })
          .getByRole('button', { name: 'Estadísticas', exact: true }).click();
        await expect(catalog(page)).toHaveCount(0);
      }
      await page.goForward();
      await expect(reader(page)).toBeVisible();
      await expect(page).toHaveURL(/#temario\/2\/manual$/);
      await expect(page.getByTestId('study-progress-sync')).toContainText('Progreso al día');
      await close(page).click();
    }
    await page.goto('/#temario/1/manual?ancla=apartado-20');
    await expect(reader(page)).toBeVisible();
    await expect(page.getByTestId('study-progress-sync')).toContainText('Progreso al día');
    await page.reload();
    await expect(reader(page)).toBeVisible();
    await close(page).click();
    await expect(catalog(page)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a scroll and close in the same frame saves the final reading position', async ({ page }) => {
    const saved = await fixture(page);
    await page.goto('/#temario/1/manual');
    await expect(page.getByTestId('study-progress-sync')).toContainText('Progreso al día');
    await expect(page.locator('[data-study-reader-scroll] h2').first()).toBeVisible();
    const expected = await reader(page).evaluate(root => {
      const scroller = root.querySelector<HTMLElement>('[data-study-reader-scroll]')!;
      scroller.scrollTop = 5000;
      const ratio = scroller.scrollTop / (scroller.scrollHeight - scroller.clientHeight);
      scroller.dispatchEvent(new Event('scroll'));
      root.querySelector<HTMLButtonElement>('[aria-label="Volver al temario"]')!.click();
      return ratio;
    });
    expect(expected).toBeGreaterThan(0);
    await expect(catalog(page)).toBeVisible();
    await expect.poll(() => Number(saved()?.progress ?? -1)).toBeCloseTo(expected, 3);
    expect(saved()?.last_block).toBeTruthy();
  });

  test('invalid topic and unavailable document body retain a visible exit', async ({ page }) => {
    await fixture(page);
    await page.goto('/#temario/999/manual');
    await expect(catalog(page)).toBeVisible();
    await page.route(`${origin}/rest/v1/study_document_versions*`, route => route.fulfill({ headers, status: 503, json: { message: 'Unavailable' } }));
    await page.getByTestId('study-topic-material-1-manual').click();
    await expect(reader(page).getByText(/Unavailable|No se ha podido/i).first()).toBeVisible();
    await close(page).click();
    await expect(catalog(page)).toBeVisible();
  });

  test('a reader chunk failure shows recovery inside the host', async ({ page }) => {
    await fixture(page);
    await page.route('**/assets/StudyTopicReader-*.js', route => route.abort('failed'));
    await page.goto('/#temario/1/manual');
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Volver al inicio / Hasierara itzuli' }).click();
    await expect(catalog(page)).toBeVisible();
    await expect(page.getByTestId('study-reader-host')).toBeHidden();
  });

  test('results → theory → results retains the completed test', async ({ page }) => {
    const errors = collectErrors(page);
    await fixture(page);
    await page.goto('/');
    await page.getByTestId('today-plan-start').click();
    await page.getByRole('button', { name: /^Análisis$/i }).click();
    await page.getByRole('button', { name: /Responder opción A/i }).click();
    await page.getByRole('button', { name: /Siguiente/i }).click();
    await page.getByRole('button', { name: /Dejar en blanco/i }).click();
    await page.getByRole('button', { name: /Dejar en blanco/i }).click();
    await page.getByRole('button', { name: /Finalizar/i }).first().click();
    await expect(page.getByText(/Nota neta/i).first()).toBeVisible();
    const result = await page.getByTestId('daily-practice-summary').textContent();
    await page.getByRole('button', { name: /Ver desglose/i }).click();
    await page.getByTestId('post-test-open-topic-1').click();
    await expect(reader(page)).toBeVisible();
    await reader(page).getByRole('button', { name: 'Volver a resultados', exact: true }).click();
    await expect(page.getByTestId('daily-practice-summary')).toHaveText(result ?? '');
    await expect(page.getByTestId('study-reader-host')).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test.describe('MOBILE-FIX-01 PWA', () => {
  // Localhost itself intentionally unregisters workers in main.tsx. A localhost
  // subdomain is a secure loopback origin that exercises the production branch.
  test.use({ serviceWorkers: 'allow', baseURL: 'http://pwa.localhost:4173' });
  test('installed display mode with a real service worker recovers cached catalog offline', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Service worker installation is checked in Chromium; WebKit is covered above.');
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = query => query === '(display-mode: standalone)' ? Object.defineProperty(original(query), 'matches', { value: true }) : original(query);
      Object.defineProperty(navigator, 'standalone', { value: true });
    });
    await fixture(page);
    await page.goto('/#temario/1/manual');
    await expect(reader(page)).toBeVisible();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect(reader(page)).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    // Intercepted mock requests otherwise succeed even with setOffline(true).
    await page.route(`${origin}/**`, route => route.abort('internetdisconnected'));
    await context.setOffline(true);
    await close(page).click();
    await expect(catalog(page)).toBeVisible();
    await page.getByTestId('study-topic-material-1-manual').click();
    await expect(reader(page)).toBeVisible();
    await close(page).click();
    await expect(catalog(page)).toBeVisible();
    await context.setOffline(false);
  });
});
