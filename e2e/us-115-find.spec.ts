import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './clock';
import { add, isoDate } from './helpers';

test.use({ colorScheme: 'light' });

const nav = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true });
const box = (page: Page) =>
  page.getByRole('combobox', { name: 'Find', exact: true });
const hits = (page: Page) =>
  page.getByRole('listbox', { name: 'Found', exact: true }).getByRole('option');

async function note(page: Page, text: string) {
  await nav(page, 'Notes').click();
  await page.getByRole('button', { name: 'New note', exact: true }).click();
  await page.keyboard.type(text);
}

async function course(page: Page, name: string) {
  await nav(page, 'Courses').click();
  await page.getByLabel('Course name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Add course', exact: true }).click();
}

test('AC-115.1 Ctrl+K opens Find, even from a note, and Escape goes back to it', async ({
  page,
}) => {
  await page.goto('/');
  await note(page, 'Groceries');

  await page.keyboard.press('Control+k');
  await expect(box(page)).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect(
    page.getByRole('textbox', { name: 'Note', exact: true }),
  ).toBeFocused();
});

test('AC-115.3 and AC-115.4 a deadline in another month opens on its day', async ({
  page,
}) => {
  await page.goto('/');
  await add(page, 'Lab report 1', 1);
  await add(page, 'Lab report 2', 40);

  await page.keyboard.press('Control+k');
  await page.keyboard.type('lab');
  await expect(hits(page)).toHaveCount(2);
  await expect(hits(page).nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(hits(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(box(page)).toHaveAttribute(
    'aria-activedescendant',
    (await hits(page).nth(1).getAttribute('id'))!,
  );
  await page.keyboard.press('Enter');

  const [year, month, day] = isoDate(40).split('-').map(Number);
  const name = new Date(year!, month! - 1, day!).toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const panel = page.getByRole('dialog', { name });
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Lab report 2')).toBeVisible();

  // The calendar opens on this month again once you leave and come back.
  await page.keyboard.press('Escape');
  await nav(page, 'Home').click();
  await nav(page, 'Calendar').click();
  await expect(
    page.getByRole('main').getByRole('heading', { level: 1 }),
  ).toHaveText('September 2026');
});

test('AC-115.4 the same deadline can be found again from the calendar', async ({
  page,
}) => {
  await page.goto('/');
  await add(page, 'Rent', 3);
  for (let time = 0; time < 2; time += 1) {
    await page.keyboard.press('Control+k');
    await page.keyboard.type('rent');
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog', {
      name: 'September 18, 2026',
      includeHidden: true,
    });
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    // Gone, not only hidden: the browser reports the close a frame or two
    // later, and no one types a whole search in that time.
    await expect(panel).toHaveCount(0);
  }
});

test('AC-115.4 and AC-115.5 a locked note is found by title, and unlocked notes stay open', async ({
  page,
}) => {
  await page.goto('/');
  await note(page, 'Bank details\nthe number is 4417');
  await page.getByRole('button', { name: 'Lock note', exact: true }).click();
  await page.getByLabel('New passcode', { exact: true }).fill('correct horse');
  await page
    .getByLabel('Confirm passcode', { exact: true })
    .fill('correct horse');
  await page
    .getByRole('button', { name: 'Lock with this passcode', exact: true })
    .click();
  const editor = page.getByRole('textbox', { name: 'Note', exact: true });
  await expect(editor).toContainText('4417');
  await note(page, 'Groceries');

  await page.keyboard.press('Control+k');
  await page.keyboard.type('4417');
  await expect(page.getByText('Nothing found')).toBeVisible();
  await box(page).fill('bank');
  await page.keyboard.press('Enter');

  // Still unlocked: its text shows with no passcode asked for.
  await expect(editor).toContainText('4417');

  // After a reload it is locked, and Find still opens it at the passcode.
  await page.reload();
  await expect(nav(page, 'Home')).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('bank');
  await expect(hits(page).first()).toContainText('Locked note');
  await page.keyboard.press('Enter');
  await expect(page.getByText('This note is locked')).toBeVisible();
});

test('AC-115.4 a course far down the page is scrolled to and focused', async ({
  page,
}) => {
  await page.goto('/');
  await course(page, 'CSE 100');
  await page.evaluate(() => {
    const key = 'personal-tracker/v1';
    const db = JSON.parse(localStorage.getItem(key)!);
    const [first] = db.courses;
    db.courses = Array.from({ length: 30 }, (_, i) => ({
      ...first,
      id: `c${i}`,
      name: `CSE ${100 + i}`,
    }));
    localStorage.setItem(key, JSON.stringify(db));
  });
  await page.reload();
  await expect(nav(page, 'Home')).toBeVisible();

  await page.keyboard.press('Control+k');
  await page.keyboard.type('cse 129');
  await page.keyboard.press('Enter');

  const card = page.getByRole('listitem').filter({ hasText: 'CSE 129' });
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
});

test('AC-115.6 the row in the sidebar opens it, and a click opens a goal', async ({
  page,
}) => {
  await page.goto('/');
  await nav(page, 'Goals').click();
  await page.getByLabel('Goal name', { exact: true }).fill('AWS cert');
  await page.getByLabel('Target date', { exact: true }).fill(isoDate(30));
  await page.getByRole('button', { name: 'Add goal', exact: true }).click();
  await nav(page, 'Home').click();

  const row = (await nav(page, 'Find').boundingBox())!;
  const settings = (await nav(page, 'Settings').boundingBox())!;
  expect(settings.y - (row.y + row.height)).toBeCloseTo(2, 0);

  await nav(page, 'Find').click();
  await page.keyboard.type('aws');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await hits(page).first().click();

  await expect(
    page.getByRole('listitem').filter({ hasText: 'AWS cert' }),
  ).toBeFocused();
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('AC-115.6 More opens it, a tap opens a note, and nothing zooms or overflows', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await note(page, `Groceries ${'verylongword'.repeat(12)}`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();

    await nav(page, 'More').click();
    const sheet = page.getByRole('dialog', { name: 'More views' });
    await expect(sheet.getByRole('button').first()).toHaveText('Find');
    await sheet.getByRole('button', { name: 'Find', exact: true }).click();
    await expect(box(page)).toBeFocused();
    await expect(box(page)).toHaveCSS('font-size', '16px');

    await page.keyboard.type('groc');
    const hit = hits(page).first();
    const at = (await hit.boundingBox())!;
    expect(at.height).toBeGreaterThanOrEqual(44);
    expect(at.x + at.width).toBeLessThanOrEqual(375);
    await hit.click();

    await expect(
      page.getByRole('textbox', { name: 'Note', exact: true }),
    ).toBeVisible();
  });
});
