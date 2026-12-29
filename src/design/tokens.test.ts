import css from '../styles/base.css?raw';
import self from './tokens.test.ts?raw';

/**
 * AC-69.3. The spacing scale is set in rem, so gaps grow with the text size
 * chosen in Windows or the browser instead of staying fixed while type grows.
 */
test('AC-69.3 every spacing token is in rem', () => {
  const spaces = [...css.matchAll(/--space-\d+:\s*([^;]+);/g)].map(
    ([, value]) => value!.trim(),
  );

  expect(spaces.length).toBeGreaterThanOrEqual(5);
  for (const value of spaces) expect(value).toMatch(/^[\d.]+rem$/);
});

test('AC-108.7 two corners, no pills, and a hairline where you are', () => {
  expect(css).toMatch(/--radius:\s*8px;/);
  expect(css).toMatch(/--radius-card:\s*12px;/);

  const filter = Object.entries(sheets).find(([f]) =>
    f.endsWith('CategoryFilter.css'),
  )![1];
  expect(filter).not.toMatch(/border-radius:\s*999px/);

  const shell = Object.entries(sheets).find(([f]) =>
    f.endsWith('Shell.css'),
  )![1];
  const rule = shell.match(/\.sidebar__item--current\s*\{[^}]*\}/)![0];
  expect(rule).toContain('box-shadow: inset 0 0 0 1px');
});

/** AC-107.1. The neutrals are grey; colour is left to the accent, courses and danger. */
const NEUTRALS = [
  'bg',
  'surface',
  'text',
  'text-muted',
  'border',
  'on-accent',
  'sidebar-bg',
  'sidebar-text',
  'sidebar-current-bg',
];

test('AC-107.1 every surface, border and text colour is a grey', () => {
  for (const name of NEUTRALS) {
    const declarations = [
      ...css.matchAll(new RegExp(String.raw`--${name}:\s*([^;]+);`, 'g')),
    ];
    expect(declarations.length, `--${name} is declared`).toBeGreaterThan(0);
    for (const [, value] of declarations) {
      for (const [hex] of value!.matchAll(/#[0-9a-f]{6}/gi)) {
        const [r, g, b] = [1, 3, 5].map((i) =>
          parseInt(hex.slice(i, i + 2), 16),
        );
        expect(
          Math.max(r!, g!, b!) - Math.min(r!, g!, b!),
          `--${name} ${hex}`,
        ).toBeLessThanOrEqual(6);
      }
    }
  }
});

/** AC-107.2. Every style sheet, read as text. */
const sheets = import.meta.glob('../**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** AC-107.2. The type scale, in px at the default 16px root. */
const SCALE = [11, 12, 13, 15, 16, 22, 26];

test('AC-107.2 one type scale; no capitalised, tightened small or heavy text', () => {
  for (const [file, text] of Object.entries(sheets)) {
    for (const [, rem] of text.matchAll(/font-size:\s*([0-9.]+)rem/g)) {
      expect(SCALE, `${file} font-size ${rem}rem`).toContain(Number(rem) * 16);
    }
    expect(text, `${file} text-transform`).not.toMatch(
      /text-transform:\s*uppercase/,
    );
    for (const [, weight] of text.matchAll(/font-weight:\s*(\d+)/g)) {
      expect(Number(weight), `${file} font-weight`).toBeLessThanOrEqual(600);
    }
    for (const block of text.split('}')) {
      const size = /font-size:\s*([0-9.]+)rem/.exec(block)?.[1];
      if (/letter-spacing:\s*-/.test(block) && size) {
        expect(
          Number(size),
          `${file} tightened at ${size}rem`,
        ).toBeGreaterThanOrEqual(1.5);
      }
    }
  }
});

/** AC-108.1. Spacing properties, and what a length in them may be. */
const SPACING =
  /(?:^|[\s;{])(margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-[a-z-]+)?:\s*([^;{}]+);/g;

test('AC-108.1 every margin, padding, gap and offset is on a 4px grid', () => {
  for (const [file, text] of Object.entries(sheets)) {
    for (const [, prop, value] of text.matchAll(SPACING)) {
      for (const [length, n, unit] of value!.matchAll(
        /(-?[0-9.]+)(px|rem)\b/g,
      )) {
        const px = Math.abs(Number(n)) * (unit === 'rem' ? 16 : 1);
        expect(
          px % 4 === 0 || px === 1 || px === 2,
          `${file} ${prop}: ${length}`,
        ).toBe(true);
      }
    }
  }
});

test('AC-108.2 neutrals lean toward paper, and where you are is ink', () => {
  for (const name of NEUTRALS) {
    for (const [, value] of css.matchAll(
      new RegExp(String.raw`--${name}:\s*([^;]+);`, 'g'),
    )) {
      for (const [hex] of value!.matchAll(/#[0-9a-f]{6}/gi)) {
        if (/^#(?:f{6}|0{6})$/i.test(hex)) continue;
        const [r, g, b] = [1, 3, 5].map((i) =>
          parseInt(hex.slice(i, i + 2), 16),
        ) as [number, number, number];
        expect(r >= g && g >= b, `--${name} ${hex} r>=g>=b`).toBe(true);
        expect(r - b, `--${name} ${hex} warmth`).toBeGreaterThanOrEqual(2);
        expect(r - b, `--${name} ${hex} warmth`).toBeLessThanOrEqual(6);
      }
    }
  }

  // Literal hex, so contrast.test.ts still checks the pair.
  const value = (name: string) =>
    new RegExp(String.raw`--${name}:\s*([^;]+);`).exec(css)![1];
  expect(value('sidebar-current')).toBe(value('text'));

  const block = (file: string, selector: string) => {
    const text = Object.entries(sheets).find(([f]) => f.endsWith(file))![1];
    return text.split(selector + ' {')[1]?.split('}')[0] ?? '';
  };
  for (const [file, selector] of [
    ['narrow.css', '.sidebar__item--current'],
    ['Shell.css', ".sheet__link[aria-current='page']"],
  ]) {
    const rule = block(file!, selector!);
    expect(rule, `${file} ${selector}`).toMatch(/color:\s*var\(--text\)/);
    expect(rule, `${file} ${selector}`).not.toMatch(/var\(--accent\)/);
  }
});

/** AC-108.5. Selectors that hold figures read against each other. */
const FIGURES: [string, string][] = [
  ['Dashboard.css', '.day__number'],
  ['ItemRow.css', '.item__due'],
  ['CalendarView.css', '.calendar__date'],
  ['CalendarView.css', '.calendar__load'],
  ['TrendsView.css', '.chart__scale'],
  ['TrendsView.css', '.chart__dates'],
  ['GoalList.css', '.goal__count'],
];

test('AC-108.5 two weights, and tabular figures', () => {
  for (const [file, text] of Object.entries(sheets)) {
    for (const [, weight] of text.matchAll(/font-weight:\s*(\d+)/g)) {
      expect(['400', '500'], `${file} font-weight ${weight}`).toContain(weight);
    }
  }
  for (const [name, selector] of FIGURES) {
    const text = Object.entries(sheets).find(([f]) => f.endsWith(name))![1];
    const block = text.split(selector + ' {')[1]?.split('}')[0] ?? '';
    expect(block, `${name} ${selector}`).toMatch(
      /font-variant-numeric:\s*tabular-nums/,
    );
  }
});

const scripts = import.meta.glob(
  ['../**/*.ts', '../**/*.tsx', '!../**/*.test.*'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

test('AC-108.9 one curve and three durations, and what enters takes 300ms', () => {
  for (const [file, text] of Object.entries(sheets)) {
    for (const [, value] of text.matchAll(
      /(?:transition|animation)(?:-duration|-timing-function)?:\s*([^;]+);/g,
    )) {
      for (const [ms] of value!.matchAll(/\b\d+m?s\b/g)) {
        // The toast's 6s wait is a delay, not a movement.
        if (ms === '6s') continue;
        expect(['150ms', '200ms', '300ms'], `${file} ${ms}`).toContain(ms);
      }
      // Tokens are fine; only literal curves are not.
      const literal = value!.replace(/var\([^)]*\)/g, '');
      expect(literal, `${file} curve`).not.toMatch(
        /\bease(?:-in|-out|-in-out)?\b|cubic-bezier/,
      );
      expect(value, `${file} curve`).not.toMatch(/var\(--drawer\)/);
    }
  }

  for (const [file, text] of Object.entries(scripts)) {
    for (const [options] of text.matchAll(/\{[^{}]*\beasing:[^{}]*\}/g)) {
      const easing = /\beasing:\s*'([^']*)'/.exec(options)?.[1];
      expect(
        ['cubic-bezier(0.22, 1, 0.36, 1)', 'linear'],
        `${file} easing`,
      ).toContain(easing);
      const ms = /\bduration:\s*(\d+)/.exec(options)?.[1];
      if (ms) expect(['150', '200', '300'], `${file} duration`).toContain(ms);
    }
  }

  const text = (file: string) =>
    Object.entries(sheets).find(([f]) => f.endsWith(file))![1];
  const day = /\.calendar__day \{[^}]*transition[^}]*\}/.exec(
    text('CalendarView.css'),
  )![0];
  expect(day).toMatch(/--speed-enter/);
  expect(day).not.toMatch(/--speed-leave/);
  const reduced = text('Shell.css').split('prefers-reduced-motion: reduce')[1]!;
  expect(reduced.split('}')[0]).toMatch(/opacity var\(--speed-enter\)/);
});

test('AC-112.4 the motion tokens hold the three durations and the curve', () => {
  for (const [name, value] of [
    ['speed', '150ms'],
    ['speed-leave', '200ms'],
    ['speed-enter', '300ms'],
    ['ease-out', 'cubic-bezier(0.22, 1, 0.36, 1)'],
  ]) {
    const declared = [
      ...css.matchAll(new RegExp(String.raw`--${name}:\s*([^;]+);`, 'g')),
    ].map((match) => match[1]);
    expect(declared, `--${name}`).toEqual([value]);
  }
});

/** AC-112.3. Every unit test file, read as text. */
const tests = import.meta.glob('../**/*.test.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('AC-112.3 no two unit tests share a US-108 criterion', () => {
  const found = new Map<string, string[]>();
  // A glob leaves out the file that calls it, so this one is added by hand.
  const all = { ...tests, './tokens.test.ts': self };
  for (const [file, text] of Object.entries(all)) {
    for (const [, , title] of text.matchAll(
      /\b(?:test|it)(?:\.\w+)*\(\s*(['"`])(.*?)\1/g,
    )) {
      for (const [id] of title!.matchAll(/AC-108\.\d+/g)) {
        found.set(id, [...(found.get(id) ?? []), file]);
      }
    }
  }
  const repeated = [...found]
    .filter(([, files]) => files.length > 1)
    .map(([id, files]) => `${id}: ${files.join(', ')}`);

  expect(Object.keys(tests), 'other test files').not.toEqual([]);
  expect(found.size, 'titles were read').toBeGreaterThan(0);
  expect(repeated).toEqual([]);
});

/** AC-112.5. What floats over the page, and how each is set apart in dark. */
const FLOATING: [string, string, string][] = [
  ['CalendarView.css', '.calendar__day', 'border: 1px solid var(--border);'],
  [
    'AddItemForm.css',
    '.form--quick .form__more',
    'border: 1px solid var(--accent);',
  ],
  ['TrendsView.css', '.chart__readout', 'border: 1px solid var(--border);'],
  ['narrow.css', '.sidebar__nav', 'border: 1px solid var(--border);'],
  ['narrow.css', '.sidebar__add', 'background: var(--primary);'],
  ['status.css', '.toast', 'background: var(--text);'],
  ['Shell.css', '.sheet', 'border: 1px solid var(--border);'],
  ['Shell.css', '.skip', 'background: var(--accent);'],
];

test('AC-112.5 every floating thing has a hairline or a filled colour', () => {
  const gaps = FLOATING.flatMap(([file, selector, wanted]) => {
    // Without its comments, so a rule that is commented out does not count.
    const text = Object.entries(sheets)
      .find(([f]) => f.endsWith(file))![1]
      .replace(/\/\*[\s\S]*?\*\//g, '');
    // The first rule of that name: the base one, before any state or media.
    const rule = text.split(selector + ' {')[1]?.split('}')[0];
    if (rule === undefined) return [`${file} ${selector}: rule not found`];
    return rule.includes(wanted) ? [] : [`${file} ${selector}: no ${wanted}`];
  });

  expect(gaps).toEqual([]);
});
