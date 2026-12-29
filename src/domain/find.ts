import { localDay, monthDay } from './dates';
import { titleOf } from './notes';
import type { Database } from './types';

/** US-115. One thing Find turned up, and what it is. */
export interface Hit {
  kind: 'item' | 'course' | 'goal' | 'note';
  id: string;
  title: string;
  detail: string;
}

/**
 * AC-115.2. Everything whose text has every word of the query: open deadlines
 * soonest first, courses, goals, then notes by newest edit. AC-115.5: a locked
 * note's body is only its title, so its text cannot match.
 */
export function find(db: Database, query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (text: string) =>
    words.every((word) => text.toLowerCase().includes(word));

  return [
    ...db.items
      .filter((item) => item.status === 'open' && has(item.title))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .map((item) => ({
        kind: 'item' as const,
        id: item.id,
        title: item.title,
        detail: `Due ${monthDay(localDay(item.dueAt))}`,
      })),
    ...db.courses
      .filter((course) => has(course.name))
      .map((course) => ({
        kind: 'course' as const,
        id: course.id,
        title: course.name,
        detail: 'Course',
      })),
    ...db.goals
      .filter((goal) => has(goal.name))
      .map((goal) => ({
        kind: 'goal' as const,
        id: goal.id,
        title: goal.name,
        detail: 'Goal',
      })),
    ...db.notes
      .filter((note) => has(note.body))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((note) => ({
        kind: 'note' as const,
        id: note.id,
        title: titleOf(note.body),
        detail: note.sealed ? 'Locked note' : 'Note',
      })),
  ];
}
