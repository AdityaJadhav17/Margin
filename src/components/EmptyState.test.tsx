import { render, screen } from '@testing-library/react';
import EmptyState from './EmptyState';

test('AC-107.3 a one-line state ends without a full stop', () => {
  render(<EmptyState onAddFirst={() => {}} />);

  expect(
    screen.getByText('Nothing due yet', { exact: true }),
  ).toBeInTheDocument();
});
