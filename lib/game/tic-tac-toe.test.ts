import {
  applyMove,
  createEmptyBoard,
  emptyIndices,
  getWinner,
  pickEasyAiMove,
  resultMessage,
  type Board,
} from '@/lib/game/tic-tac-toe';

describe('createEmptyBoard / emptyIndices', () => {
  it('starts empty', () => {
    const b = createEmptyBoard();
    expect(b).toHaveLength(9);
    expect(emptyIndices(b)).toHaveLength(9);
    expect(getWinner(b)).toBeNull();
  });
});

describe('applyMove / getWinner', () => {
  it('applies moves and detects row win', () => {
    let b = createEmptyBoard();
    b = applyMove(b, 0, 'X');
    b = applyMove(b, 3, 'O');
    b = applyMove(b, 1, 'X');
    b = applyMove(b, 4, 'O');
    b = applyMove(b, 2, 'X');
    expect(getWinner(b)).toBe('X');
  });

  it('detects draw', () => {
    const draw: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    expect(getWinner(draw)).toBe('draw');
    expect(emptyIndices(draw)).toHaveLength(0);
  });

  it('throws on invalid / occupied / finished', () => {
    const b = createEmptyBoard();
    expect(() => applyMove(b, -1, 'X')).toThrow(/Invalid/);
    const m = applyMove(b, 0, 'X');
    expect(() => applyMove(m, 0, 'O')).toThrow(/occupied/);
    let win = createEmptyBoard();
    win = applyMove(win, 0, 'X');
    win = applyMove(win, 3, 'O');
    win = applyMove(win, 1, 'X');
    win = applyMove(win, 4, 'O');
    win = applyMove(win, 2, 'X');
    expect(() => applyMove(win, 5, 'O')).toThrow(/finished/);
  });
});

describe('pickEasyAiMove', () => {
  it('takes winning move when available', () => {
    // O O _ on top row — O should take index 2
    const board: Board = ['O', 'O', null, 'X', 'X', null, null, null, null];
    expect(pickEasyAiMove(board, 'O', () => 0)).toBe(2);
  });

  it('returns null on full board', () => {
    const full: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    expect(pickEasyAiMove(full, 'O')).toBeNull();
  });

  it('blocks opponent sometimes', () => {
    // X X _ — O may block at 2 when random < 0.5
    const board: Board = ['X', 'X', null, null, 'O', null, null, null, null];
    expect(pickEasyAiMove(board, 'O', () => 0.1)).toBe(2);
  });

  it('picks random empty when no tactics', () => {
    const board: Board = [
      'X',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ];
    const move = pickEasyAiMove(board, 'O', () => 0.9);
    expect(move).not.toBeNull();
    expect(emptyIndices(board)).toContain(move!);
  });
});

describe('resultMessage', () => {
  it('covers outcomes', () => {
    expect(resultMessage('draw')).toMatch(/Draw/i);
    expect(resultMessage('X', 'X')).toMatch(/won/i);
    expect(resultMessage('O', 'X')).toMatch(/Game over/i);
    expect(resultMessage(null)).toMatch(/move/i);
  });
});
