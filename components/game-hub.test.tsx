import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameHub } from '@/components/game-hub';

describe('GameHub', () => {
  it('lists three games and opens one', async () => {
    const user = userEvent.setup();
    render(<GameHub />);
    expect(screen.getByRole('heading', { name: /pick a short game/i })).toBeInTheDocument();
    expect(screen.getByText(/tic-tac-toe/i)).toBeInTheDocument();
    expect(screen.getByText(/memory match/i)).toBeInTheDocument();
    expect(screen.getByText(/sequence memory/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /memory match/i }));
    expect(screen.getByRole('heading', { name: /^memory match$/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /all games/i }));
    expect(screen.getByRole('heading', { name: /pick a short game/i })).toBeInTheDocument();
  });

  it('compact mode shows switcher when a game is selected', async () => {
    const user = userEvent.setup();
    render(<GameHub compact initialGame="ttt" />);
    expect(screen.getByRole('heading', { name: /tic-tac-toe/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^sequence memory$/i }));
    expect(screen.getByRole('heading', { name: /sequence memory/i })).toBeInTheDocument();
  });
});
