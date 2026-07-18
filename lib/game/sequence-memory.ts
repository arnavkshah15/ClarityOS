/**
 * Sequence memory (Simon-style) — pure engine.
 * Easy mode: grow sequence by 1 each success; max length configurable.
 */

export const SEQUENCE_COLORS = [
  { id: 0, name: 'teal', className: 'bg-clarity-primary' },
  { id: 1, name: 'violet', className: 'bg-clarity-accent' },
  { id: 2, name: 'amber', className: 'bg-clarity-warning' },
  { id: 3, name: 'rose', className: 'bg-clarity-danger' },
] as const;

export type SequenceColorId = 0 | 1 | 2 | 3;

export function createEmptySequence(): SequenceColorId[] {
  return [];
}

export function appendRandomStep(
  sequence: SequenceColorId[],
  random: () => number = Math.random
): SequenceColorId[] {
  const next = Math.floor(random() * 4) as SequenceColorId;
  return [...sequence, next];
}

export function checkPlayerInput(
  sequence: SequenceColorId[],
  playerSoFar: SequenceColorId[],
  input: SequenceColorId
): 'continue' | 'complete' | 'fail' {
  const idx = playerSoFar.length;
  if (sequence[idx] !== input) return 'fail';
  if (idx + 1 === sequence.length) return 'complete';
  return 'continue';
}

export function sequenceRoundMessage(
  status: 'idle' | 'watch' | 'repeat' | 'won' | 'fail',
  length: number
): string {
  switch (status) {
    case 'idle':
      return 'Watch the pattern, then tap it back. One more step each round.';
    case 'watch':
      return `Watch carefully… (${length} step${length === 1 ? '' : 's'})`;
    case 'repeat':
      return 'Your turn — repeat the sequence.';
    case 'won':
      return `Nice focus — you cleared ${length} steps. Is the urge quieter?`;
    case 'fail':
      return 'Sequence broke — that’s okay. You still used the time. Be kind to yourself.';
    default:
      return '';
  }
}
