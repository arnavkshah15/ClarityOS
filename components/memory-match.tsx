'use client';

/**
 * Memory match distraction — find all pairs.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  allMatched,
  createMemoryDeck,
  faceUpUnmatched,
  flipCard,
  resolveFlipPair,
  type MemoryCard,
} from '@/lib/game/memory-match';
import { GameUrgeFooter } from '@/components/game-urge-footer';

export interface MemoryMatchProps {
  compact?: boolean;
  pairCount?: number;
  onRoundComplete?: () => void;
}

export function MemoryMatch({
  compact = false,
  pairCount = 4,
  onRoundComplete,
}: MemoryMatchProps) {
  const [cards, setCards] = useState<MemoryCard[]>(() =>
    createMemoryDeck(pairCount)
  );
  const [locked, setLocked] = useState(false);
  const [done, setDone] = useState(false);
  const [moves, setMoves] = useState(0);
  const [urgeAfter, setUrgeAfter] = useState<number | null>(null);
  const pendingRef = useRef<number | null>(null);

  const reset = useCallback(() => {
    setCards(createMemoryDeck(pairCount));
    setLocked(false);
    setDone(false);
    setMoves(0);
    setUrgeAfter(null);
    pendingRef.current = null;
  }, [pairCount]);

  useEffect(() => {
    if (done && allMatched(cards)) {
      onRoundComplete?.();
    }
  }, [done, cards, onRoundComplete]);

  const handleFlip = (id: number) => {
    if (locked || done) return;
    const card = cards.find((c) => c.id === id);
    if (!card || card.matched || card.faceUp) return;

    const faceUp = faceUpUnmatched(cards);
    if (faceUp.length >= 2) return;

    let next = flipCard(cards, id);
    setCards(next);

    const open = faceUpUnmatched(next);
    if (open.length < 2) {
      pendingRef.current = id;
      return;
    }

    setMoves((m) => m + 1);
    setLocked(true);
    const [a, b] = open;
    const willMatch = resolvedMatched(next, a!.id, b!.id);
    window.setTimeout(() => {
      const resolved = resolveFlipPair(next, a!.id, b!.id);
      setCards(resolved.cards);
      setLocked(false);
      pendingRef.current = null;
      if (allMatched(resolved.cards)) {
        setDone(true);
      }
    }, resolvedDelay(willMatch));
  };

  return (
    <section
      className={compact ? 'space-y-4' : 'card space-y-5'}
      aria-labelledby="memory-heading"
    >
      <div>
        <p className="section-kicker">Distract & wait</p>
        <h2
          id="memory-heading"
          className={compact ? 'mt-1 text-lg font-semibold' : 'mt-2 text-xl font-bold'}
        >
          Memory match
        </h2>
        <p className="help-text">
          Flip two cards at a time. Find all pairs — a short round to ride out the
          urge wave. Moves: {moves}
        </p>
      </div>

      <div
        className="mx-auto grid w-full max-w-[320px] grid-cols-4 gap-2"
        role="grid"
        aria-label="Memory match board"
      >
        {cards.map((c) => {
          const show = c.faceUp || c.matched;
          return (
            <button
              key={c.id}
              type="button"
              role="gridcell"
              disabled={locked || done || c.matched || c.faceUp}
              onClick={() => handleFlip(c.id)}
              aria-label={
                show
                  ? `Card ${c.id + 1}, ${c.emoji}${c.matched ? ', matched' : ''}`
                  : `Card ${c.id + 1}, face down`
              }
              className={`flex aspect-square items-center justify-center rounded-xl border text-2xl transition focus:outline-none focus:ring-2 focus:ring-clarity-focus disabled:cursor-default ${
                c.matched
                  ? 'border-clarity-success/40 bg-clarity-successSoft'
                  : show
                    ? 'border-clarity-primary bg-clarity-primarySoft'
                    : 'border-clarity-border bg-clarity-elevated hover:border-clarity-primary/50'
              }`}
            >
              {show ? c.emoji : '·'}
            </button>
          );
        })}
      </div>

      <p className="text-center text-sm text-clarity-muted" role="status" aria-live="polite">
        {done
          ? 'All pairs found — nice focus. How’s the urge now?'
          : locked
            ? '…'
            : 'Tap a face-down card.'}
      </p>

      {done ? (
        <GameUrgeFooter
          urgeAfter={urgeAfter}
          onUrgeChange={setUrgeAfter}
          onRematch={reset}
          rematchLabel="New board"
        />
      ) : (
        <button type="button" className="btn-ghost w-full text-xs" onClick={reset}>
          Reset board
        </button>
      )}
    </section>
  );
}

function resolvedMatched(
  cards: MemoryCard[],
  firstId: number,
  secondId: number
): boolean {
  const a = cards.find((c) => c.id === firstId);
  const b = cards.find((c) => c.id === secondId);
  return Boolean(a && b && a.pairId === b.pairId);
}

function resolvedDelay(matched: boolean): number {
  return matched ? 280 : 700;
}

export default MemoryMatch;
