import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicTacToe } from '@/components/tic-tac-toe';

describe('TicTacToe', () => {
  it('renders board and recovery framing', () => {
    render(<TicTacToe />);
    expect(
      screen.getByRole('heading', { name: /tic-tac-toe/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('grid', { name: /tic-tac-toe board/i })).toBeInTheDocument();
    expect(screen.getByText(/giving the urge a minute/i)).toBeInTheDocument();
  });

  it('allows human move and AI responds', async () => {
    const user = userEvent.setup();
    const onRoundComplete = jest.fn();
    render(<TicTacToe onRoundComplete={onRoundComplete} />);

    await user.click(screen.getByRole('gridcell', { name: /cell 1, empty/i }));
    expect(screen.getByRole('gridcell', { name: /cell 1, you/i })).toBeInTheDocument();

    await waitFor(
      () => {
        const cells = screen.getAllByRole('gridcell');
        const oCount = cells.filter((c) => c.textContent === 'O').length;
        expect(oCount).toBeGreaterThanOrEqual(1);
      },
      { timeout: 2000 }
    );
  });

  it('supports compact mode and reset', async () => {
    const user = userEvent.setup();
    render(<TicTacToe compact />);
    await user.click(screen.getByRole('gridcell', { name: /cell 5, empty/i }));
    await user.click(screen.getByRole('button', { name: /reset board/i }));
    expect(screen.getByRole('gridcell', { name: /cell 5, empty/i })).toBeInTheDocument();
  });
});
