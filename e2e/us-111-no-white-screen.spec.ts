import type { Page } from '@playwright/test';
import { test, expect } from './clock';

/** US-111. The built app on the scratch port, as us-96 opens it. */
const APP = 'http://localhost:4190/';

const heading = (page: Page) =>
  page.getByRole('heading', { name: 'Margin', level: 1, exact: true });

const keptPage = (page: Page) =>
  page.evaluate(async () => (await caches.match('/')) !== undefined);

/** Opened once, then the kept page forgotten: a phone that never kept one. */
async function openedThenForgotten(page: Page) {
  await page.goto(APP);
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await caches.match('/')) !== undefined &&
          navigator.serviceWorker.controller !== null,
      ),
    )
    .toBe(true);
  await page.evaluate(async () => (await caches.open('margin')).delete('/'));
  expect(await keptPage(page)).toBe(false);
}

test.afterEach(({ context }) => context.setOffline(false));

test('AC-111.1 no laptop and no kept copy shows a message, not a white screen', async ({
  page,
  context,
}) => {
  await openedThenForgotten(page);
  await context.setOffline(true);
  const response = await page.reload();

  expect(response?.status()).toBe(503);
  expect(response?.fromServiceWorker()).toBe(true);
  expect(response?.headers()['content-type']).toContain('text/html');
  expect(response?.headers()['content-security-policy']).toContain(
    "default-src 'none'",
  );
  await expect(
    page.getByRole('heading', { name: "Margin can't reach the laptop" }),
  ).toBeVisible();
  await expect(page.getByText('no copy saved on this phone yet')).toBeVisible();
  expect(await page.evaluate(() => document.scripts.length)).toBe(0);

  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await background()).not.toBe(light);
});

test('AC-111.2 the message is never kept; the next open that reaches the laptop shows the app', async ({
  page,
  context,
}) => {
  await openedThenForgotten(page);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: "Margin can't reach the laptop" }),
  ).toBeVisible();
  expect(await keptPage(page)).toBe(false);

  await context.setOffline(false);
  await page.reload();
  await expect(heading(page)).toBeVisible();
  await expect.poll(() => keptPage(page)).toBe(true);
});
