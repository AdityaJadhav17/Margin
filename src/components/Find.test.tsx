import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
});

async function addCourse(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Courses' }));
  const more = screen.queryByRole('button', { name: 'New course' });
  if (more) await user.click(more);
  await user.type(screen.getByLabelText('Course name'), name);
  await user.click(screen.getByRole('button', { name: 'Add course' }));
}

const chosen = () => screen.getByRole('option', { selected: true }).textContent;

test('AC-115.3 the arrows move the choice and wrap, and the field names it', async () => {
  const user = userEvent.setup();
  render(<App />);
  await addCourse('CSE 100');
  await addCourse('CSE 110');

  await user.keyboard('{Control>}k{/Control}');
  const box = screen.getByRole('combobox', { name: 'Find' });
  await user.type(box, 'cse');
  expect(chosen()).toBe('CSE 100Course');

  await user.keyboard('{ArrowDown}');
  expect(chosen()).toBe('CSE 110Course');
  expect(box).toHaveAttribute(
    'aria-activedescendant',
    screen.getByRole('option', { selected: true }).id,
  );
  await user.keyboard('{ArrowDown}');
  expect(chosen()).toBe('CSE 100Course');
  await user.keyboard('{ArrowUp}');
  expect(chosen()).toBe('CSE 110Course');

  // A new word starts from the top again.
  await user.type(box, ' 1');
  expect(chosen()).toBe('CSE 100Course');
});

test('AC-115.4 Enter goes there and closes Find', async () => {
  const user = userEvent.setup();
  render(<App />);
  await addCourse('CSE 100');
  await user.click(screen.getByRole('button', { name: 'Home' }));

  await user.keyboard('{Meta>}k{/Meta}');
  await user.type(screen.getByRole('combobox', { name: 'Find' }), '100{Enter}');

  expect(screen.queryByRole('combobox', { name: 'Find' })).toBeNull();
  expect(
    screen.getByRole('heading', { name: 'CSE 100' }).closest('li'),
  ).toHaveFocus();
});

test('AC-115.2 with no match it says so, and Enter does nothing', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.keyboard('{Control>}k{/Control}');
  await user.type(
    screen.getByRole('combobox', { name: 'Find' }),
    'zebra{Enter}',
  );

  expect(screen.getByText('Nothing found')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Find' })).toBeVisible();
});
