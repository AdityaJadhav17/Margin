import css from '../styles/base.css?raw';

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

test('AC-69.2 two corner sizes: one for controls, one for containers', () => {
  expect(css).toMatch(/--radius:\s*6px;/);
  expect(css).toMatch(/--radius-card:\s*10px;/);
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
