/**
 * Pure tic-tac-toe engine — easy AI opponent for urge-distraction.
 * Fully offline; no network. Easy mode: win if possible, else random.
 */

export type Cell = 'X' | 'O' | null;
export type Board = [Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell];
export type Player = 'X' | 'O';
export type GameResult = 'X' | 'O' | 'draw' | null;

export const EMPTY_BOARD: Board = [
  null,
  null,
  null,
  null,
  null,
  null,
  null,
  null,
  null,
];

const WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return [...EMPTY_BOARD] as Board;
}

export function getWinner(board: Board): GameResult {
  for (const [a, b, c] of WIN_LINES) {
    const v = board[a];
    if (v && v === board[b] && v === board[c]) {
      return v;
    }
  }
  if (board.every((cell) => cell !== null)) {
    return 'draw';
  }
  return null;
}

export function emptyIndices(board: Board): number[] {
  const out: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) out.push(i);
  }
  return out;
}

export function applyMove(board: Board, index: number, player: Player): Board {
  if (index < 0 || index > 8) {
    throw new Error('Invalid cell index');
  }
  if (board[index] !== null) {
    throw new Error('Cell already occupied');
  }
  if (getWinner(board)) {
    throw new Error('Game already finished');
  }
  const next = [...board] as Board;
  next[index] = player;
  return next;
}

/**
 * Easy AI: take a winning move if available, else random empty cell.
 * Intentionally not optimal — user should often win while distracted.
 */
export function pickEasyAiMove(
  board: Board,
  ai: Player = 'O',
  random: () => number = Math.random
): number | null {
  const empties = emptyIndices(board);
  if (empties.length === 0) return null;

  // Prefer immediate win
  for (const i of empties) {
    const trial = applyMove(board, i, ai);
    if (getWinner(trial) === ai) return i;
  }

  // Block opponent win sometimes (50%) — keeps it easy but not mindless
  const human: Player = ai === 'O' ? 'X' : 'O';
  const blocks: number[] = [];
  for (const i of empties) {
    const trial = applyMove(board, i, human);
    if (getWinner(trial) === human) blocks.push(i);
  }
  if (blocks.length > 0 && random() < 0.5) {
    return blocks[Math.floor(random() * blocks.length)]!;
  }

  // Random open cell
  return empties[Math.floor(random() * empties.length)]!;
}

export function resultMessage(result: GameResult, human: Player = 'X'): string {
  if (result === 'draw') {
    return 'Draw — nice focus. Check in with the urge: is it quieter?';
  }
  if (result === human) {
    return 'You won — and you also waited out a wave. How’s the urge now?';
  }
  if (result === 'O' || result === 'X') {
    return 'Game over — the win didn’t matter. You used the time. Be kind to yourself.';
  }
  return 'Your move.';
}
