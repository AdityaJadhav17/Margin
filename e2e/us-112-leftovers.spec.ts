import type { Page } from '@playwright/test';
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

async function openCalendar(page: Page, items: ReturnType<typeof row>[]) {
  await page.goto('/');
  await page.evaluate((items) => {
    localStorage.setItem(
      'personal-tracker/v1',
      JSON.stringify({
        version: 11,
        items,
        goals: [],
        courses: [],
        reflections: [],
        notes: [],
        lastBackupAt: null,
        lock: null,
        tasks: [],
        deleted: [],
      }),
    );
  }, items);
  await page.reload();
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
}

test("AC-112.6 the open day's date has a hairline beside it, light and dark", async ({
  page,
}) => {
  await openCalendar(page, [row('a', 'Pay rent', at(0, 17, 0), null)]);
  await page.locator('.calendar__cell--today').click();
  const day = page.getByRole('dialog');
  await expect(day).toBeVisible();

  const colours: string[] = [];
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const found = await day.evaluate((root) => {
      const words = root.querySelector('.calendar__day-words')!;
      const number = root.querySelector('.calendar__day-number')!;
      const style = getComputedStyle(words);
      return {
        width: style.borderLeftWidth,
        line: style.borderLeftColor,
        // The popover's own edge is drawn in --border.
        border: getComputedStyle(root).borderTopColor,
        gap:
          words.getBoundingClientRect().left -
          number.getBoundingClientRect().right,
      };
    });
    expect(found.width, colorScheme).toBe('1px');
    expect(found.line, colorScheme).toBe(found.border);
    expect(found.gap, colorScheme).toBeGreaterThan(0);
    colours.push(found.line);
  }
  expect(colours[0]).not.toBe(colours[1]);
});

test('AC-112.7 on a phone the Week column is narrow and still says how many are due, heavy weeks marked', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  // 7 due in the week of 13 September, 12 in the week of 20 September.
  await openCalendar(
    page,
    [...Array(19).keys()].map((n) =>
      row(`i${n}`, `Task ${n}`, at(n < 7 ? 0 : 7, 12, n), null),
    ),
  );
  const heading = page.getByRole('columnheader', {
    name: 'Deadlines that week',
    exact: true,
  });
  const width = async (name: string) =>
    (await page.getByRole('columnheader', { name, exact: true }).boundingBox())!
      .width;
  const week = (await heading.boundingBox())!.width;
  expect(week, 'Week column').toBeLessThanOrEqual(40);

  // With a 56px Week column each day had a seventh of what was left.
  const grid = (await page.locator('.calendar__grid').boundingBox())!.width;
  for (const name of [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]) {
    expect(await width(name), name).toBeGreaterThan((grid - 56) / 7 + 1);
  }

  /** The drawn text stays inside its cell; scrollWidth alone misses padding. */
  const spill = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const cell = el.closest('th, td')!.getBoundingClientRect();
    return Math.max(cell.left - text.left, text.right - cell.right);
  };
  for (const count of ['7 due, heavy', '12 due, heavy']) {
    const load = page.getByRole('cell', { name: count, exact: true });
    await expect(load).toBeVisible();
    expect(
      await load.evaluate((el) => el.scrollWidth - el.clientWidth),
      count,
    ).toBeLessThanOrEqual(0);
    expect(await load.evaluate(spill), count).toBeLessThanOrEqual(0);
  }
  expect(
    await heading.getByText('Week', { exact: true }).evaluate(spill),
    'Week heading',
  ).toBeLessThanOrEqual(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    'page width',
  ).toBeLessThanOrEqual(375);

  // The column grows with a larger text size, so the words still fit it.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '24px';
  });
  const heavy = page.getByRole('cell', { name: '12 due, heavy', exact: true });
  expect(await heavy.evaluate(spill), 'at 150% text').toBeLessThanOrEqual(0);
});

test('AC-112.8 each Trends scale lines up with its gridlines, from one height', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(
    ([items, reflections]) => {
      localStorage.setItem(
        'personal-tracker/v1',
        JSON.stringify({
          version: 11,
          items,
          goals: [],
          courses: [],
          reflections,
          notes: [],
          lastBackupAt: null,
          lock: null,
          tasks: [],
          deleted: [],
        }),
      );
    },
    [
      [-3, -2].map((day) => ({
        ...row(`done${day}`, `Done ${day}`, at(day, 12, 0), null),
        status: 'done',
        completedAt: at(day, 12, 0),
      })),
      [-3, -2, -1].map((day) => {
        const id = at(day, 12, 0).slice(0, 10);
        const stamp = at(day, 12, 0);
        return {
          id,
          day: id,
          score: day + 6,
          note: '',
          createdAt: stamp,
          changedAt: stamp,
        };
      }),
    ] as const,
  );
  await page.reload();
  await page.getByRole('button', { name: 'Trends', exact: true }).click();
  const charts = page.locator('.chart');
  await expect(charts).toHaveCount(2);

  /** The chart's height, and each label's middle less its gridline's. */
  const measure = (chart: Element) => {
    const mids = (selector: string) =>
      [...chart.querySelectorAll(selector)].map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
    const lines = mids('.chart__axis');
    return {
      height: chart.querySelector('.chart__svg')!.getBoundingClientRect()
        .height,
      off: mids('.chart__scale span').map((mid, i) => mid - lines[i]!),
    };
  };
  const level = async (index: number, height: number) => {
    const found = await charts.nth(index).evaluate(measure);
    expect(found.height, `chart ${index} height`).toBe(height);
    expect(found.off, `chart ${index} labels`).toHaveLength(2);
    for (const off of found.off) {
      expect(Math.abs(off), `chart ${index} off by ${off}`).toBeLessThanOrEqual(
        2,
      );
    }
  };
  await level(0, 240);
  await level(1, 96);

  // Larger text makes the labels taller, not lower.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '24px';
  });
  await level(0, 240);
  await level(1, 96);

  // One value moves the plot and its scale together.
  await charts
    .first()
    .evaluate((el: HTMLElement) =>
      el.style.setProperty('--chart-height', '160px'),
    );
  await level(0, 160);
});
