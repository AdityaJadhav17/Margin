import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './clock';
import { add, isoDate, open } from './helpers';

const VIEWS = [
  'Home',
  'Calendar',
  'Routine',
  'Courses',
  'Goals',
  'Notes',
  'Reflections',
  'Trends',
  'Settings',
];

/** Any view, whichever bar holds it: a phone tucks some behind More. */
async function go(page: Page, name: string) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name, exact: true, includeHidden: true })
    .evaluate((el: HTMLElement) => el.click());
}

/** Something in every view, added wide, where every form is in reach. */
async function fill(page: Page) {
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await add(page, 'Project', 3);
  await add(page, 'Essay', 1);
  await go(page, 'Courses');
  await page.getByLabel('Course name', { exact: true }).fill('CSE 120');
  await page.getByRole('button', { name: 'Add course', exact: true }).click();
  await go(page, 'Goals');
  await page.getByLabel('Goal name', { exact: true }).fill('AWS cert');
  await page.getByLabel('Target date', { exact: true }).fill(isoDate(30));
  await page.getByRole('button', { name: 'Add goal', exact: true }).click();
  await go(page, 'Routine');
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.keyboard.type('Gym');
  await page.setViewportSize(size);
  await go(page, 'Home');
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  test('AC-117.1 a new step has room for its name, and is added', async ({
    page,
  }) => {
    await fill(page);
    await open(page, 'Project');
    const name = page.getByLabel('New step for Project');
    await name.fill('Design doc');
    const field = (await name.boundingBox())!;
    const date = (await page
      .getByLabel('Step date for Project')
      .boundingBox())!;
    expect(field.width).toBeGreaterThan(200);
    expect(date.y).toBeGreaterThanOrEqual(field.y + field.height);

    await page.getByLabel('Step date for Project').fill(isoDate(2));
    await page.getByRole('button', { name: 'Add step to Project' }).tap();
    await expect(
      page.getByRole('button', { name: 'Design doc', exact: true }),
    ).toBeVisible();
  });

  test('AC-117.3 a tap just outside the circle still finishes the item', async ({
    page,
  }) => {
    await fill(page);
    const circle = page.getByRole('button', { name: 'Mark Essay done' });
    const box = (await circle.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y - 10);

    await expect(circle).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Mark Project done' }),
    ).toBeVisible();
  });

  test('AC-117.3 titles, fields and buttons are a finger tall', async ({
    page,
  }) => {
    await fill(page);
    const height = async (name: string) =>
      (await page
        .getByRole('button', { name, exact: true })
        .first()
        .boundingBox())!.height;

    expect(await height('Essay')).toBeGreaterThanOrEqual(43);
    expect(await height('Academic')).toBeGreaterThanOrEqual(36);
    await go(page, 'Courses');
    expect(await height('More for CSE 120')).toBeGreaterThanOrEqual(36);
    await go(page, 'Settings');
    expect(await height('Export')).toBeGreaterThanOrEqual(44);
    await go(page, 'Routine');
    const tick = (await page
      .getByRole('checkbox', { name: 'Gym' })
      .boundingBox())!;
    expect(tick.height).toBeGreaterThanOrEqual(24);
  });

  test('AC-117.4 at twice the text size no view scrolls sideways', async ({
    page,
  }) => {
    await fill(page);
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    for (const view of VIEWS) {
      await go(page, view);
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(over, view).toBe(0);
    }
  });
});

test('AC-117.3 with a mouse the sizes stay as they were', async ({ page }) => {
  await fill(page);
  const chip = page.getByRole('button', { name: 'Academic', exact: true });
  expect((await chip.boundingBox())!.height).toBe(28);
  await go(page, 'Settings');
  const button = page.getByRole('button', { name: 'Export', exact: true });
  expect((await button.boundingBox())!.height).toBe(36);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test(`AC-117.2 placeholders read in ${colorScheme}`, async ({ page }) => {
      await page.goto('/');
      const field = page.getByLabel('Title', { exact: true });
      const [ink, muted] = await field.evaluate((el) => {
        const probe = document.body.appendChild(document.createElement('i'));
        probe.style.color = 'var(--text-muted)';
        return [
          getComputedStyle(el, '::placeholder').color,
          getComputedStyle(probe).color,
        ];
      });
      // --text-muted is held to 4.5:1 by the palette's own test.
      expect(ink).toBe(muted);
    });
  });
}

test('AC-117.5 headings step down one level at a time on every view', async ({
  page,
}) => {
  await fill(page);
  const check = async (name: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withRules(['heading-order'])
      .analyze();
    expect(violations, name).toEqual([]);
  };
  for (const view of VIEWS) {
    await go(page, view);
    await check(view);
  }
  await go(page, 'Calendar');
  await page
    .getByRole('button', { name: 'Open September 18, 2026', exact: true })
    .click();
  await check('an open day');
});

test('AC-117.6 the Find field shows its focus', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Home', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('combobox', { name: 'Find' })).toHaveCSS(
    'outline-style',
    'solid',
  );
});
