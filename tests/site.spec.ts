import { expect, type Page, test } from '@playwright/test';
import { commentsEnabled, GISCUS } from '../src/config';

/** Collects console errors, including CSP violations, and uncaught exceptions. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Keeps tests independent of giscus.app. */
async function stubGiscus(page: Page) {
  await page.route('https://giscus.app/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  );
}

test('every page in the sitemap loads cleanly and fits the screen', async ({ page, request }) => {
  await stubGiscus(page);
  const errors = collectErrors(page);
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
  expect(paths).toContain('/');

  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('h1'), path).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} scrolls sideways`).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('unknown URLs return the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
});

test('security headers are sent and inline scripts are blocked', async ({ page }) => {
  const headers = (await page.goto('/'))!.headers();
  expect(headers['content-security-policy']).toContain("default-src 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toContain('camera=()');

  const violation = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        document.addEventListener('securitypolicyviolation', (e) => resolve(e.effectiveDirective));
        const script = document.createElement('script');
        script.textContent = 'window.injected = true';
        document.body.append(script);
      }),
  );
  expect(violation).toBe('script-src-elem');
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
});

test('light/dark button overrides the system setting and can return to it', async ({
  page,
  colorScheme,
}) => {
  const errors = collectErrors(page);
  const other = colorScheme === 'dark' ? 'light' : 'dark';
  const colors = { light: 'rgb(255, 255, 255)', dark: 'rgb(20, 22, 26)' };
  const system = colorScheme === 'dark' ? 'dark' : 'light';
  const body = page.locator('body');

  await page.goto('/');
  await expect(body).toHaveCSS('background-color', colors[system]);

  await page.getByRole('button', { name: `Switch to ${other} mode` }).click();
  await expect(body).toHaveCSS('background-color', colors[other]);
  await page.goto('/about/');
  await expect(body).toHaveCSS('background-color', colors[other]);

  await page.getByRole('button', { name: `Switch to ${system} mode` }).click();
  await expect(body).toHaveCSS('background-color', colors[system]);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
  expect(errors).toEqual([]);
});

test('about page shows the cover and profile photos', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/about/');
  for (const photo of [page.locator('img.cover'), page.getByRole('img', { name: 'Tarun Singh' })]) {
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test('a post can name an image to show when it is shared', async ({ page, request }) => {
  await page.goto('/blog/claude-code-best-practices/');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(image).toMatch(/^https:\/\/ktarunsingh\.dev\/images\//);

  const response = await request.get(new URL(image!).pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/png');

  await page.goto('/about/');
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
});

test('search finds content and reports when there is none', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/search/');
  await page.getByRole('searchbox').fill('regex');
  await expect(page.locator('#search-results a').first()).toHaveAttribute(
    'href',
    '/demos/regex-tester/',
  );
  // Search falls back to shorter words, even single letters, so use an alphabet the posts don't.
  await page.getByRole('searchbox').fill('жжжжжжжж');
  await expect(page.getByRole('status')).toContainText('No results');
  expect(errors).toEqual([]);
});

test('regex demo highlights matches and recovers from bad patterns', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/demos/regex-tester/');
  const status = page.getByRole('status');
  await expect(status).toHaveText('2 matches');
  await expect(page.locator('regex-tester mark').first()).toHaveText('ada@example.com');

  await page.getByLabel('Pattern').fill('(');
  await expect(status).toContainText('Invalid regular expression');

  await page.getByLabel('Test text').fill(`${'a'.repeat(40)}!`);
  await page.getByLabel('Pattern').fill('^(a+)+$');
  await expect(status).toContainText('Stopped after one second');

  await page.getByLabel('Pattern').fill('!');
  await expect(status).toHaveText('1 match');
  expect(errors).toEqual([]);
});

test('comments load Giscus with a stable discussion name', async ({ page }) => {
  test.skip(!commentsEnabled, 'Giscus IDs are not set in src/config.ts');
  await stubGiscus(page);
  await page.goto('/blog/');
  const requested = page.waitForRequest('https://giscus.app/client.js');
  await page.locator('.entries a').first().click();
  await requested;
  const script = page.locator('script[src="https://giscus.app/client.js"]');
  await expect(script).toHaveAttribute('data-repo', GISCUS.repo);
  await expect(script).toHaveAttribute('data-mapping', 'specific');
  await expect(script).toHaveAttribute('data-term', /.+/);
});
