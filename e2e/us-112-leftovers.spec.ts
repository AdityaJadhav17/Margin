import { test, expect, TODAY } from './clock';

test.use({ colorScheme: 'light', viewport: { width: 1280, height: 800 } });

/** A local calendar day relative to TODAY, at a given hour and minute. */
function at(days: number, hour: number, minute: number) {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function row(
  id: string,
  title: string,
  dueAt: string,
  courseId: string | null,
) {
  return {
    id,
    title,
    dueAt,
    category: 'academic',
    priority: 'normal',
    status: 'open',
    note: '',
    createdAt: dueAt,
    changedAt: dueAt,
    completedAt: null,
    goalId: null,
    courseId,
    repeat: 'none',
    repeatDay: null,
    parentId: null,
  };
}

test('AC-112.1 on a phone the due line sits under the title, lined up with it', async ({
  page,
}) => {
  for (const width of [375, 600]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const stamp = at(-1, 9, 0);
    await page.evaluate(
      ([items, stamp]) => {
        localStorage.setItem(
          'personal-tracker/v1',
          JSON.stringify({
            version: 11,
            items,
            goals: [],
            courses: [
              {
                id: 'c1',
                name: 'MATH 221',
                meetingLocation: '',
                professorEmail: '',
                officeHours: '',
                createdAt: stamp,
                changedAt: stamp,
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
      },
      [
        [
          row('a', 'Lab report 2', at(-1, 14, 30), 'c1'),
          row('b', 'Read chapter 3', at(-1, 23, 59), null),
          row('c', 'Pay rent', at(0, 17, 0), null),
        ],
        stamp,
      ] as const,
    );
    await page.reload();

    for (const title of ['Lab report 2', 'Read chapter 3', 'Pay rent']) {
      const item = page.locator('.item').filter({ hasText: title });
      const name = await item.locator('.item__title').boundingBox();
      // The first thing in the due line, not the line's own padded box.
      const first = await item.locator('.item__due > *').first().boundingBox();
      if (!name || !first) throw new Error(`no boxes for ${title} at ${width}`);
      expect(
        Math.abs(first.x - name.x),
        `${title} at ${width}`,
      ).toBeLessThanOrEqual(1);
      expect(first.y, `${title} at ${width}`).toBeGreaterThanOrEqual(
        name.y + name.height - 1,
      );
    }

    // AC-110.3 still holds: the course line and Tomorrow come after the due line.
    const item = page.locator('.item').filter({ hasText: 'Lab report 2' });
    const due = await item.locator('.item__due').boundingBox();
    const meta = await item.locator('.item__meta').boundingBox();
    const tomorrow = await item
      .getByRole('button', { name: /^Move .* to tomorrow$/ })
      .boundingBox();
    if (!due || !meta || !tomorrow) throw new Error('no boxes');
    expect(due.y + due.height).toBeLessThanOrEqual(meta.y + 1);
    expect(meta.y + meta.height).toBeLessThanOrEqual(tomorrow.y);
  }
});

test("AC-112.2 a day's only title wraps to two lines, and a six-week month still fits the window", async ({
  page,
}) => {
  await page.goto('/');
  // The last row of August 2026, the month that needs six weeks: two titles
  // and one more on Sunday 30, one title under a goal on Monday 31. The week
  // before, one title under two goals on Wednesday 26.
  const busy = at(-16, 9, 0);
  const lone = at(-15, 9, 0);
  const crowded = at(-20, 9, 0);
  const goal = (id: string, name: string, targetAt: string) => ({
    id,
    name,
    description: '',
    targetAt,
    createdAt: busy,
    changedAt: busy,
    achievedAt: null,
  });
  await page.evaluate(
    ([items, goals]) => {
      localStorage.setItem(
        'personal-tracker/v1',
        JSON.stringify({
          version: 11,
          items,
          goals,
          courses: [],
          reflections: [],
          notes: [],
          lastBackupAt: null,
          lock: null,
          tasks: [],
          deleted: [],
        }),
      );
    },
    [
      [
        row('a', 'Midterm review sheet for chapters 4 to 7', busy, null),
        row('b', 'Lab report on the pendulum experiment', busy, null),
        row('c', 'Pay rent', busy, null),
        row('d', 'Final essay outline and annotated sources', lone, null),
        row('e', 'Scholarship application and both letters', crowded, null),
      ],
      [
        goal('g', 'Finish the portfolio', lone),
        goal('h', 'Apply for aid', crowded),
        goal('i', 'Read ten books', crowded),
      ],
    ] as const,
  );
  await page.reload();
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await page
    .getByRole('button', { name: 'Previous month', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: '1 more', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Goal: Finish the portfolio')).toBeVisible();

  const lines = (title: string) =>
    page
      .getByRole('button', { name: title, exact: true })
      .evaluate((el) =>
        Math.round(
          (el.getBoundingClientRect().height - 4) /
            parseFloat(getComputedStyle(el).lineHeight),
        ),
      );
  const loneTitle = 'Final essay outline and annotated sources';

  // Nothing scrolls, and the full week is no taller than the empty ones.
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
    'page height',
  ).toBeLessThanOrEqual(800);
  const weeks = await page
    .locator('.calendar__grid tbody tr')
    .evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
  expect(weeks).toHaveLength(6);
  expect(
    Math.max(...weeks) - Math.min(...weeks),
    'week heights',
  ).toBeLessThanOrEqual(1);

  expect(await lines(loneTitle)).toBe(2);
  expect(await lines('Scholarship application and both letters')).toBe(1);
  expect(await lines('Midterm review sheet for chapters 4 to 7')).toBe(1);
  expect(await lines('Lab report on the pendulum experiment')).toBe(1);

  // Narrower cells would split words, so there a title keeps one line.
  await page.setViewportSize({ width: 900, height: 800 });
  expect(await lines(loneTitle)).toBe(1);
  await page.setViewportSize({ width: 901, height: 800 });
  expect(await lines(loneTitle)).toBe(2);
});
