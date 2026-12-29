import { find } from './find';
import type { Database, Item, Note } from './types';

const AT = '2026-09-10T12:00:00.000Z';

function item(id: string, title: string, day: number, extra = {}): Item {
  return {
    id,
    title,
    dueAt: new Date(2026, 8, day, 12).toISOString(),
    category: 'academic',
    priority: 'normal',
    status: 'open',
    note: '',
    createdAt: AT,
    changedAt: AT,
    completedAt: null,
    goalId: null,
    courseId: null,
    repeat: 'none',
    repeatDay: null,
    parentId: null,
    ...extra,
  };
}

function note(id: string, body: string, updatedAt = AT, extra = {}): Note {
  return {
    id,
    body,
    createdAt: AT,
    updatedAt,
    changedAt: AT,
    pinned: false,
    sealed: null,
    ...extra,
  };
}

function db(parts: Partial<Database>): Database {
  return {
    version: 11,
    items: [],
    goals: [],
    courses: [],
    reflections: [],
    notes: [],
    lastBackupAt: null,
    lock: null,
    tasks: [],
    deleted: [],
    ...parts,
  };
}

test('AC-115.2 deadlines come soonest first, then courses, goals, and notes by newest edit', () => {
  const found = find(
    db({
      items: [item('i2', 'Lab report 2', 20), item('i1', 'Lab report 1', 12)],
      courses: [
        {
          id: 'c',
          name: 'CHEM lab',
          meetingLocation: '',
          professorEmail: '',
          officeHours: '',
          createdAt: AT,
          changedAt: AT,
        },
      ],
      goals: [
        {
          id: 'g',
          name: 'Finish every lab',
          description: '',
          targetAt: AT,
          createdAt: AT,
          achievedAt: null,
          changedAt: AT,
        },
      ],
      notes: [
        note('old', 'Lab partners', '2026-09-01T12:00:00.000Z'),
        note('new', 'Shopping\nlab coat', '2026-09-09T12:00:00.000Z'),
      ],
    }),
    'lab',
  );

  expect(found.map((hit) => [hit.kind, hit.id, hit.title, hit.detail])).toEqual(
    [
      ['item', 'i1', 'Lab report 1', 'Due Sep 12'],
      ['item', 'i2', 'Lab report 2', 'Due Sep 20'],
      ['course', 'c', 'CHEM lab', 'Course'],
      ['goal', 'g', 'Finish every lab', 'Goal'],
      ['note', 'new', 'Shopping', 'Note'],
      ['note', 'old', 'Lab partners', 'Note'],
    ],
  );
});

test('AC-115.2 every word has to be there, in any order and any case', () => {
  const data = db({
    items: [item('a', 'Lab report', 12), item('b', 'Lab safety quiz', 13)],
  });

  expect(find(data, '  REPORT lab ').map((hit) => hit.id)).toEqual(['a']);
  expect(find(data, 'lab essay')).toEqual([]);
});

test('AC-115.2 finished deadlines are left out, and an empty box finds nothing', () => {
  const data = db({
    items: [item('a', 'Lab report', 12, { status: 'done', completedAt: AT })],
  });

  expect(find(data, 'lab')).toEqual([]);
  expect(find(data, '   ')).toEqual([]);
});

test('AC-115.5 a locked note is found by its title, and says it is locked', () => {
  // What storage holds for a locked note: its title, and the sealed text.
  const data = db({
    notes: [
      note('n', 'Bank details', AT, { sealed: { iv: 'aXY=', data: 'cGlu' } }),
    ],
  });

  expect(find(data, 'bank')).toEqual([
    { kind: 'note', id: 'n', title: 'Bank details', detail: 'Locked note' },
  ]);
  expect(find(data, 'cGlu')).toEqual([]);
});
