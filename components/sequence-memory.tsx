'use client';

/**
 * Sequence memory (Simon-style) distraction game.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SEQUENCE_COLORS,
  appendRandomStep,
  checkPlayerInput,
  createEmptySequence,
  sequenceRoundMessage,
  type SequenceColorId,
} from '@/lib/game/sequence-memory';
import { GameUrgeFooter } from '@/components/game-urge-footer';

export interface SequenceMemoryProps {
  compact?: boolean;
  /** Win when sequence reaches this length (default 5 — short round). */
  winLength?: number;
  onRoundComplete?: (won: boolean) => void;
}

type Phase = 'idle' | 'watch' | 'repeat' | 'won' | 'fail';

export function SequenceMemory({
  compact = false,
  winLength = 5,
  onRoundComplete,
}: SequenceMemoryProps) {
  const [sequence, setSequence] = useState<SequenceColorId[]>(() =>
    createEmptySequence()
  );
  const [player, setPlayer] = useState<SequenceColorId[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [lit, setLit] = useState<number | null>(null);
  const [urgeAfter, setUrgeAfter] = useState<number | null>(null);
  const playGen = useRef(0);

  const reset = useCallback(() => {
    playGen.current += 1;
    setSequence(createEmptySequence());
    setPlayer([]);
    setPhase('idle');
    setLit(null);
    setUrgeAfter(null);
  }, []);

  const playSequence = useCallback(async (seq: SequenceColorId[], gen: number) => {
    setPhase('watch');
    setPlayer([]);
    for (let i = 0; i < seq.length; i++) {
      if (playGen.current !== gen) return;
      setLit(seq[i]!);
      await wait(420);
      if (playGen.current !== gen) return;
      setLit(null);
      await wait(180);
    }
    if (playGen.current !== gen) return;
    setPhase('repeat');
  }, []);

  const startRound = useCallback(() => {
    const gen = ++playGen.current;
    const next = appendRandomStep(createEmptySequence());
    setSequence(next);
    void playSequence(next, gen);
  }, [playSequence]);

  const advanceAfterSuccess = useCallback(
    (current: SequenceColorId[]) => {
      if (current.length >= winLength) {
        setPhase('won');
        onRoundComplete?.(true);
        return;
      }
      const gen = ++playGen.current;
      const next = appendRandomStep(current);
      setSequence(next);
      void playSequence(next, gen);
    },
    [onRoundComplete, playSequence, winLength]
  );

  const handlePad = (id: SequenceColorId) => {
    if (phase !== 'repeat') return;
    setLit(id);
    window.setTimeout(() => setLit(null), 160);

    const verdict = checkPlayerInput(sequence, player, id);
    if (verdict === 'fail') {
      setPhase('fail');
      onRoundComplete?.(false);
      return;
    }
    const nextPlayer = [...player, id];
    setPlayer(nextPlayer);
    if (verdict === 'complete') {
      window.setTimeout(() => advanceAfterSuccess(sequence), 350);
    }
  };

  useEffect(() => {
    return () => {
      playGen.current += 1;
    };
  }, []);

  return (
    <section
      className={compact ? 'space-y-4' : 'card space-y-5'}
      aria-labelledby="sequence-heading"
    >
      <div>
        <p className="section-kicker">Distract & wait</p>
        <h2
          id="sequence-heading"
          className={compact ? 'mt-1 text-lg font-semibold' : 'mt-2 text-xl font-bold'}
        >
          Sequence memory
        </h2>
        <p className="help-text">
          Watch the lights, then tap them back. Reach {winLength} steps to finish
          a short round — working memory crowds out craving thoughts.
        </p>
      </div>

      <div
        className="mx-auto grid w-full max-w-[260px] grid-cols-2 gap-3"
        role="group"
        aria-label="Sequence pads"
      >
        {SEQUENCE_COLORS.map((c) => {
          const active = lit === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={phase !== 'repeat'}
              onClick={() => handlePad(c.id as SequenceColorId)}
              aria-label={`${c.name} pad`}
              className={`aspect-square rounded-2xl border-2 transition focus:outline-none focus:ring-2 focus:ring-clarity-focus disabled:opacity-70 ${
                active
                  ? `${c.className} border-white scale-95 shadow-glow`
                  : 'border-clarity-border bg-clarity-elevated hover:border-clarity-primary/40'
              }`}
            />
          );
        })}
      </div>

      <p className="text-center text-sm text-clarity-muted" role="status" aria-live="polite">
        {sequenceRoundMessage(phase, sequence.length)}
      </p>

      {phase === 'idle' && (
        <button type="button" className="btn-primary w-full" onClick={startRound}>
          Start sequence
        </button>
      )}

      {(phase === 'won' || phase === 'fail') && (
        <GameUrgeFooter
          urgeAfter={urgeAfter}
          onUrgeChange={setUrgeAfter}
          onRematch={reset}
          rematchLabel="Try again"
        />
      )}

      {phase !== 'idle' && phase !== 'won' && phase !== 'fail' && (
        <button type="button" className="btn-ghost w-full text-xs" onClick={reset}>
          Cancel round
        </button>
      )}
    </section>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export default SequenceMemory;
