import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ThemePicker from './ThemePicker';

const KEY = 'personal-tracker/theme';

const chosen = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent);

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

test('AC-116.3 and AC-116.4 System is chosen until you choose, and nothing is forced', () => {
  render(<ThemePicker />);

  expect(chosen()).toEqual(['System']);
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

test.each([
  ['Light', 'light'],
  ['Dark', 'dark'],
])('AC-116.3 %s switches the page and is remembered', async (name, value) => {
  const user = userEvent.setup();
  render(<ThemePicker />);

  await user.click(screen.getByRole('button', { name }));

  expect(document.documentElement.dataset.theme).toBe(value);
  expect(localStorage.getItem(KEY)).toBe(value);
  expect(chosen()).toEqual([name]);
});

test('AC-116.4 System lets go of the choice', async () => {
  const user = userEvent.setup();
  // What public/theme.js does before the page paints.
  localStorage.setItem(KEY, 'dark');
  document.documentElement.dataset.theme = 'dark';
  render(<ThemePicker />);
  expect(chosen()).toEqual(['Dark']);

  await user.click(screen.getByRole('button', { name: 'System' }));

  expect(document.documentElement.dataset.theme).toBeUndefined();
  expect(localStorage.getItem(KEY)).toBeNull();
  expect(chosen()).toEqual(['System']);
});
