import type { Page } from '@playwright/test';
import { test, expect } from './clock';

test.use({ colorScheme: 'light' });

const nav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Views' })
    .getByRole('button', { name, exact: true });

/** The empty space between the foot of one button and the top of the next. */
async function gap(page: Page, above: string, below: string) {
  const a = (await nav(page, above).boundingBox())!;
  const b = (await nav(page, below).boundingBox())!;
  return b.y - (a.y + a.height);
}

test('AC-114.1 and AC-114.2 gaps set the groups apart, and Data sits at the foot', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  for (const [above, below] of [
    ['Home', 'Calendar'],
    ['Calendar', 'Routine'],
    ['Courses', 'Goals'],
    ['Notes', 'Reflections'],
    ['Reflections', 'Trends'],
  ] as const) {
    expect(await gap(page, above, below), `${above}, ${below}`).toBe(2);
  }
  expect(await gap(page, 'Routine', 'Courses')).toBeGreaterThanOrEqual(16);
  expect(await gap(page, 'Goals', 'Notes')).toBeGreaterThanOrEqual(16);

  const data = (await nav(page, 'Data').boundingBox())!;
  const theme = (await page
    .getByRole('button', { name: 'Switch to dark mode', exact: true })
    .boundingBox())!;
  expect(theme.y - (data.y + data.height)).toBeCloseTo(2, 0);
  expect(800 - (theme.y + theme.height)).toBeCloseTo(24, 0);
});

test('AC-114.2 in a short window Data still stands apart from the groups', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 440 });
  await page.goto('/');

  expect(await gap(page, 'Trends', 'Data')).toBeGreaterThanOrEqual(16);
});

for (const width of [1280, 375]) {
  test(`AC-114.4 at ${width}px Home counts the routine left, opens it, and drops it once done`, async ({
    page,
  }) => {
    await page.goto('/');
    await nav(page, 'Routine').click();
    await page.getByRole('button', { name: 'New task', exact: true }).click();
    await page.keyboard.type('Vitamins');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Gym');
    await page.reload();
    await page.setViewportSize({ width, height: 800 });

    const left = page.getByRole('button', {
      name: '2 routine tasks left',
      exact: true,
    });
    await expect(left).toBeVisible();
    // Room for a finger, without the line growing around it.
    expect((await left.boundingBox())!.height).toBeGreaterThanOrEqual(32);
    await left.click();

    await page.getByRole('checkbox', { name: 'Vitamins', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Gym', exact: true }).check();
    await nav(page, 'Home').click();
    await expect(page.getByText('Nothing due today').first()).toBeVisible();
    await expect(page.getByText(/routine task/)).toHaveCount(0);
  });
}
