import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './clock';
import { chooseTheme, openData } from './helpers';

const LIGHT_BG = 'rgb(250, 250, 247)';
const DARK_BG = 'rgb(21, 21, 19)';

function background(page: Page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

test.describe('with the system in light mode', () => {
  test.use({ colorScheme: 'light' });

  test('AC-51.1 and AC-51.2 switching to dark sticks across a reload', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('/');
    expect(await background(page)).toBe(LIGHT_BG);

    await chooseTheme(page, 'Dark');
    await expect.poll(() => background(page)).toBe(DARK_BG);

    await page.reload();
    expect(await background(page)).toBe(DARK_BG);
    await openData(page);
    await expect(
      page.getByRole('button', { name: 'Dark', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    // theme.js ran under the Content-Security-Policy without a violation.
    expect(errors).toEqual([]);
  });

  test('AC-51.4 forced dark still meets WCAG 2.2 AA', async ({ page }) => {
    await page.goto('/');
    await chooseTheme(page, 'Dark');
    await expect.poll(() => background(page)).toBe(DARK_BG);
    // The controls fade to their new colours; measured on the way they fail.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter(
                (one) =>
                  one instanceof CSSTransition && one.playState === 'running',
              ).length,
        ),
      )
      .toBe(0);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe('with the system in dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('AC-51.3 with no choice made the page follows the system', async ({
    page,
  }) => {
    await page.goto('/');

    expect(await background(page)).toBe(DARK_BG);
    await openData(page);
    await expect(
      page.getByRole('button', { name: 'System', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('AC-51.2 a light choice wins over a dark system', async ({ page }) => {
    await page.goto('/');
    await chooseTheme(page, 'Light');
    await page.reload();

    expect(await background(page)).toBe(LIGHT_BG);
  });

  test('AC-116.3 and AC-116.4 System follows the device again, and still does after a reload', async ({
    page,
  }) => {
    await page.goto('/');
    await chooseTheme(page, 'Light');
    await expect.poll(() => background(page)).toBe(LIGHT_BG);

    await chooseTheme(page, 'System');
    await expect.poll(() => background(page)).toBe(DARK_BG);

    await page.reload();
    expect(await background(page)).toBe(DARK_BG);
    // The device changes its mind while the app is open.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => background(page)).toBe(LIGHT_BG);
  });
});
