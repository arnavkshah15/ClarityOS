'use client';

/**
 * Distraction mini-game: easy tic-tac-toe vs computer.
 * Framed as urge-waiting, not competition.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  applyMove,
  createEmptyBoard,
  getWinner,
  pickEasyAiMove,
  resultMessage,
  type Board,
  type GameResult,
  type Player,
} from '@/lib/game/tic-tac-toe';

export interface TicTacToeProps {
  /** Optional: ask urge intensity after a finished game */
  onRoundComplete?: (result: GameResult) => void;
  /** Compact embed (pause / check-in) vs full tool page */
  compact?: boolean;
}

const HUMAN: Player = 'X';
const AI: Player = 'O';

export function TicTacToe({ onRoundComplete, compact = false }: TicTacToeProps) {
  const [board, setBoard] = useState<Board>(() => createEmptyBoard());
  const [turn, setTurn] = useState<Player>(HUMAN);
  const [result, setResult] = useState<GameResult>(null);
  const [urgeAfter, setUrgeAfter] = useState<number | null>(null);
  const [aiThinking, setAiThinking] = useState(false);

  const reset = useCallback(() => {
    setBoard(createEmptyBoard());
    setTurn(HUMAN);
    setResult(null);
    setUrgeAfter(null);
    setAiThinking(false);
  }, []);

  // Easy AI move after human
  useEffect(() => {
    if (result || turn !== AI) return;

    setAiThinking(true);
    const timer = setTimeout(() => {
      setBoard((current) => {
        if (getWinner(current)) return current;
        const move = pickEasyAiMove(current, AI);
        if (move === null) return current;
        try {
          const next = applyMove(current, move, AI);
          const w = getWinner(next);
          if (w) {
            setResult(w);
            onRoundComplete?.(w);
            setTurn(HUMAN);
          } else {
            setTurn(HUMAN);
          }
          return next;
        } catch {
          setTurn(HUMAN);
          return current;
        }
      });
      setAiThinking(false);
    }, 420);

    return () => clearTimeout(timer);
  }, [turn, result, onRoundComplete]);

  const handleCell = (index: number) => {
    if (result || turn !== HUMAN || aiThinking) return;
    if (board[index] !== null) return;

    try {
      const next = applyMove(board, index, HUMAN);
      const w = getWinner(next);
      setBoard(next);
      if (w) {
        setResult(w);
        onRoundComplete?.(w);
      } else {
        setTurn(AI);
      }
    } catch {
      // ignore illegal
    }
  };

  const cellLabel = (index: number, value: Board[number]) => {
    if (value === 'X') return `Cell ${index + 1}, you`;
    if (value === 'O') return `Cell ${index + 1}, computer`;
    return `Cell ${index + 1}, empty`;
  };

  return (
    <section
      className={compact ? 'space-y-4' : 'card space-y-5'}
      aria-labelledby="ttt-heading"
    >
      <div>
        <p className="section-kicker">Distract & wait</p>
        <h2
          id="ttt-heading"
          className={compact ? 'mt-1 text-lg font-semibold' : 'mt-2 text-xl font-bold'}
        >
          Tic-tac-toe (easy)
        </h2>
        <p className="help-text">
          You&apos;re not escaping — you&apos;re giving the urge a minute to peak
          and fall. You are <strong className="text-clarity-text">X</strong>.
          Computer is O and plays gently.
        </p>
      </div>

      <div
        className="mx-auto grid w-full max-w-[280px] grid-cols-3 gap-2"
        role="grid"
        aria-label="Tic-tac-toe board"
      >
        {board.map((cell, i) => (
          <button
            key={i}
            type="button"
            role="gridcell"
            disabled={Boolean(result) || turn !== HUMAN || aiThinking || cell !== null}
            onClick={() => handleCell(i)}
            aria-label={cellLabel(i, cell)}
            className={`flex aspect-square items-center justify-center rounded-xl border text-3xl font-bold transition focus:outline-none focus:ring-2 focus:ring-clarity-focus disabled:cursor-default ${
              cell === 'X'
                ? 'border-clarity-primary bg-clarity-primarySoft text-clarity-primary'
                : cell === 'O'
                  ? 'border-clarity-accent/50 bg-clarity-elevated text-clarity-accent'
                  : 'border-clarity-border bg-clarity-card text-clarity-faint hover:border-clarity-primary/50 hover:bg-clarity-elevated'
            }`}
          >
            {cell ?? ''}
          </button>
        ))}
      </div>

      <p className="text-center text-sm text-clarity-muted" role="status" aria-live="polite">
        {result
          ? resultMessage(result, HUMAN)
          : aiThinking
            ? 'Computer is thinking…'
            : turn === HUMAN
              ? 'Your turn — tap a square.'
              : '…'}
      </p>

      {result && (
        <div className="space-y-3 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4">
          <label htmlFor="urge-after-game" className="label-text">
            How strong is the urge now?{' '}
            <span className="text-clarity-primary">
              {urgeAfter ?? '—'}/10
            </span>
          </label>
          <input
            id="urge-after-game"
            type="range"
            min={1}
            max={10}
            value={urgeAfter ?? 5}
            onChange={(e) => setUrgeAfter(Number(e.target.value))}
            className="w-full accent-clarity-primary"
            aria-label="Urge intensity after the game from 1 to 10"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary !py-2 text-sm" onClick={reset}>
              One more round
            </button>
          </div>
          <p className="text-xs text-clarity-faint">
            Optional rematch is fine — if you notice the game becoming the new
            habit, close it and return to Today.
          </p>
        </div>
      )}

      {!result && (
        <button type="button" className="btn-ghost w-full text-xs" onClick={reset}>
          Reset board
        </button>
      )}
    </section>
  );
}

export default TicTacToe;
