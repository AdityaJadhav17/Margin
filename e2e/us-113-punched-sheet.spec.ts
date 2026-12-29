import { test, expect } from './clock';

test('AC-113.3 the sidebar opens with Home, and the heading is for screen readers', async ({
  page,
}) => {
  await page.goto('/');
  const heading = page.getByRole('heading', { name: 'Margin', level: 1 });
  const box = (await heading.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(1);
  expect(box.height).toBeLessThanOrEqual(1);

  const home = page.getByRole('button', { name: 'Home', exact: true });
  expect((await home.boundingBox())!.y).toBeLessThanOrEqual(24);
});
