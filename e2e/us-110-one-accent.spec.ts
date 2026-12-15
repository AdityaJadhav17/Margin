import type { Page } from '@playwright/test';
import { test, expect, TODAY } from './clock';

test.use({ colorScheme: 'light', viewport: { width: 1280, height: 800 } });

async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`no box for ${selector}`);
  return found;
}

/** An open item due today at 8am, so a drag to tomorrow has something to move. */
async function seedHomework(page: Page, title = 'CSE 123 HW 1') {
  await page.evaluate((title) => {
    const due = new Date();
    due.setHours(8, 0, 0, 0);
    localStorage.setItem(
      'personal-tracker/v1',
      JSON.stringify({
        version: 3,
        goals: [],
        courses: [],
        reflections: [],
        items: [
          {
            id: 'hw',
            title,
            dueAt: due.toISOString(),
            category: 'academic',
            priority: 'normal',
            status: 'open',
            note: '',
            createdAt: due.toISOString(),
            completedAt: null,
            goalId: null,
            courseId: null,
            repeat: 'none',
          },
        ],
      }),
    );
  }, title);
  await page.reload();
}

function dayName(offset: number): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + offset);
  return d.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

async function openCalendar(page: Page) {
  await page
    .getByRole('button', { name: 'Calendar', exact: true })
    .first()
    .click();
}

test('AC-110.2 the weekday row keeps the page-title gap, Week stays in line, a move message moves nothing', async ({
  page,
}) => {
  await page.goto('/');
  await seedHomework(page);
  const views = page.getByRole('navigation', { name: 'Views' });

  // The yardstick: the gap Goals keeps from its title to what follows.
  await views.getByRole('button', { name: 'Goals', exact: true }).click();
  const goalsGap = await page.evaluate(() => {
    const h1 = document.querySelector('.page-head h1')!.getBoundingClientRect();
    const next = document.querySelector('.page-head')!.nextElementSibling!;
    return next.getBoundingClientRect().top - h1.bottom;
  });

  await views.getByRole('button', { name: 'Calendar', exact: true }).click();
  const title = await box(page, '.calendar h1');
  const sun = await page
    .getByRole('columnheader', { name: 'Sunday', exact: true })
    .boundingBox();
  const week = await page
    .getByRole('columnheader', { name: 'Deadlines that week', exact: true })
    .boundingBox();
  const load = await box(page, '.calendar__load');
  const table = await box(page, '.calendar__grid');
  if (!sun || !week) throw new Error('header boxes missing');

  expect(
    Math.abs(sun.y - (title.y + title.height) - goalsGap),
  ).toBeLessThanOrEqual(4);
  expect(Math.abs(week.y - sun.y)).toBeLessThanOrEqual(1);
  expect(
    Math.abs(week.x + week.width / 2 - (load.x + load.width / 2)),
  ).toBeLessThanOrEqual(2);
  expect(week.x + week.width).toBeLessThanOrEqual(table.x + table.width);

  // The status paragraph stays mounted; a message in it leaves the grid
  // where it was, on a desktop and on a phone.
  const status = page.locator('.calendar').getByRole('status');
  await expect(status).toHaveCount(1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await openCalendar(page);
  const before = (await box(page, '.calendar__grid')).y;
  await page
    .getByText('CSE 123 HW 1')
    .dragTo(page.getByRole('cell', { name: new RegExp(dayName(1)) }));
  await expect(status).toHaveText(`CSE 123 HW 1 moved to ${dayName(1)}`);
  expect((await box(page, '.calendar__grid')).y).toBe(before);
  // Readable: it sits above the weekday labels, not over them.
  const message = await box(page, '.calendar__moved');
  const labels = await box(page, '.calendar__weekday');
  expect(message.y + message.height).toBeLessThanOrEqual(labels.y + 1);

  // On a phone a message takes a row and wraps in full; empty, it moves nothing.
  const long = 'CSE 123 homework one with a title long enough to wrap';
  await page.evaluate(() => localStorage.clear());
  await seedHomework(page, long);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.reload();
  await openCalendar(page);
  const fresh = (await box(page, '.calendar__grid')).y;
  await page
    .getByText(long)
    .dragTo(page.getByRole('cell', { name: new RegExp(dayName(1)) }));
  await expect(status).toHaveText(`${long} moved to ${dayName(1)}`);
  const phone = page.locator('.calendar__moved');
  const fits = await phone.evaluate((p) => p.scrollWidth <= p.clientWidth);
  expect(fits).toBe(true);
  const text = await box(page, '.calendar__moved');
  const phoneLabels = await box(page, '.calendar__weekday');
  expect(text.y + text.height).toBeLessThanOrEqual(phoneLabels.y + 1);
  expect(text.height).toBeGreaterThan(16);
  await page.reload();
  await openCalendar(page);
  expect((await box(page, '.calendar__grid')).y).toBe(fresh);
});

test('AC-110.3 on a phone an overdue row reads title, course line, then Tomorrow and Drop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.evaluate(() => {
    const at = new Date();
    at.setDate(at.getDate() - 1);
    const iso = at.toISOString();
    localStorage.setItem(
      'personal-tracker/v1',
      JSON.stringify({
        version: 11,
        items: [
          {
            id: 'late',
            title: 'Lab report 2',
            dueAt: iso,
            category: 'academic',
            priority: 'normal',
            status: 'open',
            note: '',
            createdAt: iso,
            changedAt: iso,
            completedAt: null,
            goalId: null,
            courseId: 'c1',
            repeat: 'none',
            repeatDay: null,
            parentId: null,
          },
        ],
        goals: [],
        courses: [
          {
            id: 'c1',
            name: 'MATH 221',
            meetingLocation: '',
            professorEmail: '',
            officeHours: '',
            createdAt: iso,
            changedAt: iso,
          },
        ],
        reflections: [],
        notes: [],
        lastBackupAt: null,
        lock: null,
        tasks: [],
        deleted: [],
      }),
    );
  });
  await page.reload();
  const title = await box(page, '.item__title');
  const course = await box(page, '.item__meta');
  const tomorrow = await page
    .getByRole('button', { name: /^Move .* to tomorrow$/ })
    .boundingBox();
  if (!tomorrow) throw new Error('no Tomorrow button');
  expect(title.y + title.height).toBeLessThanOrEqual(course.y);
  expect(course.y + course.height).toBeLessThanOrEqual(tomorrow.y);
});
