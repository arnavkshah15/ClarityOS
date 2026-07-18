'use client';

/**
 * Distract hub — pick among 3 short urge-delay games.
 */

import { useState } from 'react';
import { TicTacToe } from '@/components/tic-tac-toe';
import { MemoryMatch } from '@/components/memory-match';
import { SequenceMemory } from '@/components/sequence-memory';

export type GameId = 'ttt' | 'memory' | 'sequence';

const GAMES: {
  id: GameId;
  title: string;
  blurb: string;
  time: string;
}[] = [
  {
    id: 'ttt',
    title: 'Tic-tac-toe',
    blurb: 'Easy vs computer. Plan one move at a time.',
    time: '~1 min',
  },
  {
    id: 'memory',
    title: 'Memory match',
    blurb: 'Find all pairs. Short board, clear finish.',
    time: '~1–2 min',
  },
  {
    id: 'sequence',
    title: 'Sequence memory',
    blurb: 'Watch the lights, tap them back. Grow to 5 steps.',
    time: '~1–2 min',
  },
];

export interface GameHubProps {
  /** Start on a specific game (embeds) */
  initialGame?: GameId | null;
  /** Hide hub chrome for compact embeds */
  compact?: boolean;
}

export function GameHub({ initialGame = null, compact = false }: GameHubProps) {
  const [selected, setSelected] = useState<GameId | null>(initialGame);

  if (selected) {
    return (
      <div className="space-y-4">
        {!compact && (
          <button
            type="button"
            className="btn-ghost !min-h-0 !px-0 !py-1 text-sm text-clarity-primary"
            onClick={() => setSelected(null)}
          >
            ← All games
          </button>
        )}
        {compact && (
          <div className="flex flex-wrap gap-2">
            {GAMES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelected(g.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selected === g.id
                    ? 'bg-clarity-primary text-clarity-bg'
                    : 'bg-clarity-elevated text-clarity-muted hover:text-clarity-text'
                }`}
              >
                {g.title}
              </button>
            ))}
          </div>
        )}
        {selected === 'ttt' && <TicTacToe compact={compact} />}
        {selected === 'memory' && <MemoryMatch compact={compact} />}
        {selected === 'sequence' && <SequenceMemory compact={compact} />}
      </div>
    );
  }

  return (
    <section className={compact ? 'space-y-4' : 'space-y-5'} aria-labelledby="game-hub-heading">
      <div className={compact ? undefined : 'card'}>
        <p className="section-kicker">Distract & wait</p>
        <h2
          id="game-hub-heading"
          className="mt-2 text-xl font-bold tracking-tight sm:text-2xl"
        >
          Pick a short game
        </h2>
        <p className="help-text">
          Three offline mini-games. Use one round to ride out a craving — not to
          chase a high score. You can re-check urge intensity when a round ends.
        </p>
      </div>

      <ul className="space-y-3">
        {GAMES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              onClick={() => setSelected(g.id)}
              className="card-quiet w-full border-l-4 border-l-clarity-primary text-left transition hover:border-clarity-primary/50 hover:bg-clarity-elevated focus:outline-none focus:ring-2 focus:ring-clarity-focus"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold text-clarity-text">{g.title}</span>
                <span className="text-xs text-clarity-faint">{g.time}</span>
              </span>
              <span className="mt-1 block text-sm text-clarity-muted">{g.blurb}</span>
              <span className="mt-2 block text-xs font-medium text-clarity-primary">
                Play →
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default GameHub;
