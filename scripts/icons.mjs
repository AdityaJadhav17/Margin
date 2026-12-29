/**
 * US-96. Draws Margin's icon and writes every size the app ships. Run by hand
 * after changing the drawing: `node scripts/icons.mjs`. Renders in
 * Playwright's Chromium, which is already a dev dependency.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/**
 * AC-113.1. A sheet of loose-leaf paper: three punched holes and the margin
 * rule. `corner` rounds the square; `scale` shrinks the drawing into the safe
 * zone a masked icon keeps, and the rule is long enough to still run off it.
 */
function drawing({ corner, scale = 1 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" rx="${corner}" fill="#0f766e"/>
  <g fill="#fafaf7" transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    <circle cx="240" cy="256" r="67"/>
    <circle cx="240" cy="512" r="67"/>
    <circle cx="240" cy="768" r="67"/>
    <path d="M416 -200h64v1424h-64z"/>
  </g>
</svg>
`;
}

// Rounded, for the tab and the installed app's own icon.
const rounded = drawing({ corner: 230 });
// Square: iOS rounds the home-screen icon itself, and a masked icon is cut to
// whatever shape the system likes, so neither may carry its own corners.
const square = drawing({ corner: 0 });
const masked = drawing({ corner: 0, scale: 0.8 });

writeFileSync('public/icon.svg', rounded);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, svg, size] of [
  ['public/icons/sheet-192.png', rounded, 192],
  ['public/icons/sheet-512.png', rounded, 512],
  ['public/icons/apple-touch-icon.png', square, 180],
  ['public/icons/sheet-maskable-512.png', masked, 512],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0"><img width="${size}" height="${size}" src="data:image/svg+xml,${encodeURIComponent(svg)}"></body>`,
  );
  await page.locator('img').screenshot({ path: file, omitBackground: true });
}
await browser.close();
console.log('Icons written.');
