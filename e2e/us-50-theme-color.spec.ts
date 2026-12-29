import type { Page } from '@playwright/test';
import { test, expect } from './clock';
import { chooseTheme } from './helpers';

/** What the title bar would be painted, for each system scheme. */
function themeColors(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('meta[name="theme-color"]')].map(
      (meta) => `${meta.getAttribute('media')} ${meta.getAttribute('content')}`,
    ),
  );
}

test.use({ colorScheme: 'light' });

test('AC-50.1 each system scheme has a title bar colour matching the page', async ({
  page,
}) => {
  await page.goto('/');

  expect(await themeColors(page)).toEqual([
    '(prefers-color-scheme: light) #fafaf7',
    '(prefers-color-scheme: dark) #151513',
  ]);
});

test('AC-50.2 a chosen theme repaints the title bar, and still does after a reload', async ({
  page,
}) => {
  await page.goto('/');
  await chooseTheme(page, 'Dark');

  const dark = 'rgb(21, 21, 19)';
  await expect
    .poll(() => themeColors(page))
    .toEqual([
      `(prefers-color-scheme: light) ${dark}`,
      `(prefers-color-scheme: dark) ${dark}`,
    ]);

  await page.reload();
  await expect
    .poll(() => themeColors(page))
    .toEqual([
      `(prefers-color-scheme: light) ${dark}`,
      `(prefers-color-scheme: dark) ${dark}`,
    ]);
});

test('AC-116.4 System gives the title bar back to the device', async ({
  page,
}) => {
  await page.goto('/');
  await chooseTheme(page, 'Dark');
  await page.reload();
  await chooseTheme(page, 'System');

  await expect
    .poll(() => themeColors(page))
    .toEqual([
      '(prefers-color-scheme: light) #fafaf7',
      '(prefers-color-scheme: dark) #151513',
    ]);
});
