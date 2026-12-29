import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path) => readFileSync(path, 'utf8');

/** A PNG's width and height, from its header. */
function sizeOf(path) {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

test('AC-96.2 the page and the installed app are called Margin', () => {
  const html = read('index.html');
  expect(html).toMatch(/<title>Margin<\/title>/);
  expect(html).toMatch(/name="apple-mobile-web-app-title"\s+content="Margin"/);
  expect(JSON.parse(read('public/manifest.webmanifest'))).toMatchObject({
    name: 'Margin',
    short_name: 'Margin',
    start_url: '/',
    display: 'standalone',
  });
});

test('AC-96.3 the manifest and the iPhone icon are linked, and every icon is the size it says', () => {
  const html = read('index.html');
  expect(html).toMatch(/<link rel="manifest" href="\/manifest.webmanifest"/);
  expect(html).toMatch(
    /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon.png"/,
  );
  expect(html).toMatch(/<link rel="icon" href="\/icon.svg"/);
  expect(sizeOf('public/icons/apple-touch-icon.png')).toBe('180x180');

  const { icons } = JSON.parse(read('public/manifest.webmanifest'));
  expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  for (const icon of icons) {
    expect(existsSync(`public${icon.src}`)).toBe(true);
    expect(sizeOf(`public${icon.src}`)).toBe(icon.sizes);
  }
});

test('AC-113.1 the logo is three holes and a rule, flat, in two colours', () => {
  const svg = read('public/icon.svg');
  expect(svg).not.toMatch(/gradient/i);
  expect(svg.match(/<circle/g)).toHaveLength(3);
  expect([...new Set(svg.match(/#[0-9a-f]{6}/g))].sort()).toEqual([
    '#0f766e',
    '#fafaf7',
  ]);
});

test('AC-113.2 the installed app gets its icons under new names', () => {
  const { icons } = JSON.parse(read('public/manifest.webmanifest'));
  expect(icons.map((icon) => icon.src)).toEqual([
    '/icons/sheet-192.png',
    '/icons/sheet-512.png',
    '/icons/sheet-maskable-512.png',
  ]);
  expect(read('public/sw.js')).toContain("'/icons/sheet-192.png'");
  expect(existsSync('public/icons/icon-192.png')).toBe(false);
});
