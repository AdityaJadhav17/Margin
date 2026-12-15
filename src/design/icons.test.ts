/** AC-108.3. Every component, read as text. */
const files = import.meta.glob('../components/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('AC-108.3 icons are one size and stroke', () => {
  const shell = files['../components/Shell.tsx']!;
  expect(shell).toMatch(/size = 18,/);
  expect(shell).toMatch(/weight = 1\.5,/);
  for (const [file, text] of Object.entries(files)) {
    if (file.endsWith('.test.tsx')) continue;
    for (const [, size] of text.matchAll(/<Icon[^>]*\bsize=\{(\d+)\}/g)) {
      expect([12, 22], `${file} Icon size ${size}`).toContain(Number(size));
    }
    // MORE's three dots are zero-length strokes, sized only by their width.
    for (const [tag] of text.matchAll(/<Icon[^>]*\bweight=[^>]*>/g)) {
      expect(tag, `${file} Icon weight`).toMatch(/path=\{MORE\}/);
    }
    for (const [, width] of text.matchAll(/strokeWidth="([0-9.]+)"/g)) {
      // The done check is drawn inside its circle, not an icon.
      if (text.includes('item__check') && width === '3.5') continue;
      expect(width, `${file} strokeWidth`).toBe('1.5');
    }
  }
});
