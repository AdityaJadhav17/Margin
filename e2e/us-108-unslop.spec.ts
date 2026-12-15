import type { Page } from '@playwright/test';
import { test, expect, TODAY } from './clock';
import { VIEWS } from '../src/components/Shell';

function iso(offset: number, hour = 12): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + offset);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function dayKey(offset: number): string {
  const d = new Date(iso(offset));
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** One database every US-108 check reads: a goal, a course, open and done items, reflections. */
async function seedUnslop(page: Page) {
  await page.goto('/');
  const open = (id: string, offset: number) => ({
    id,
    title: id,
    dueAt: iso(offset),
    category: 'academic',
    priority: 'normal',
    status: 'open',
    note: '',
    createdAt: iso(-5),
    completedAt: null,
    goalId: 'g1',
    courseId: 'c1',
  });
  const done = (id: string, offset: number) => ({
    ...open(id, offset),
    status: 'done',
    completedAt: iso(offset),
    goalId: null,
    courseId: null,
  });
  const data = {
    version: 2,
    goals: [
      {
        id: 'g1',
        title: 'Finish the semester with a B+ average and keep it',
        createdAt: iso(-10),
      },
    ],
    courses: [{ id: 'c1', name: 'MATH 221', createdAt: iso(-10) }],
    reflections: [-3, -2, -1].map((o, i) => ({
      id: dayKey(o),
      day: dayKey(o),
      score: i + 2,
      note: '',
      createdAt: iso(o),
    })),
    notes: [
      {
        id: 'n1',
        body: 'Office hours notes',
        createdAt: iso(-1),
        updatedAt: iso(-1),
      },
    ],
    items: [
      open('open-today', 0),
      open('open-later', 3),
      done('done-1', -3),
      done('done-2', -2),
      done('done-3', -1),
    ],
  };
  await page.evaluate(
    (db) => localStorage.setItem('personal-tracker/v1', JSON.stringify(db)),
    data,
  );
  await page.reload();
}

test('AC-108.5 nothing renders heavier than 500', async ({ page }) => {
  await seedUnslop(page);
  const nav = page.getByRole('navigation', { name: 'Views' });
  const heavy: string[] = [];
  for (const view of VIEWS) {
    const button = nav.getByRole('button', { name: view.label, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toBeVisible();
    heavy.push(
      ...(await page.evaluate(
        (label) =>
          [...document.querySelectorAll('body *')]
            .filter((el) => Number(getComputedStyle(el).fontWeight) > 500)
            .map(
              (el) =>
                `${label}: <${el.tagName.toLowerCase()} class="${el.className}"> ${(el.textContent ?? '').trim().slice(0, 20)}`,
            ),
        view.label,
      )),
    );
  }
  expect(heavy).toEqual([]);
});
