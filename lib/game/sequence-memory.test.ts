import {
  appendRandomStep,
  checkPlayerInput,
  createEmptySequence,
  sequenceRoundMessage,
} from '@/lib/game/sequence-memory';

describe('sequence engine', () => {
  it('starts empty and appends steps', () => {
    expect(createEmptySequence()).toEqual([]);
    const s = appendRandomStep([], () => 0.1);
    expect(s).toHaveLength(1);
    expect(s[0]).toBe(0);
    const s2 = appendRandomStep(s, () => 0.9);
    expect(s2).toHaveLength(2);
    expect(s2[1]).toBe(3);
  });

  it('checkPlayerInput continue / complete / fail', () => {
    const seq = [0, 1, 2] as const;
    expect(checkPlayerInput([...seq], [], 0)).toBe('continue');
    expect(checkPlayerInput([...seq], [0], 1)).toBe('continue');
    expect(checkPlayerInput([...seq], [0, 1], 2)).toBe('complete');
    expect(checkPlayerInput([...seq], [0], 2)).toBe('fail');
  });

  it('sequenceRoundMessage covers phases', () => {
    expect(sequenceRoundMessage('idle', 0)).toMatch(/Watch/i);
    expect(sequenceRoundMessage('watch', 1)).toMatch(/1 step/);
    expect(sequenceRoundMessage('watch', 2)).toMatch(/2 steps/);
    expect(sequenceRoundMessage('repeat', 3)).toMatch(/Your turn/i);
    expect(sequenceRoundMessage('won', 5)).toMatch(/cleared 5/i);
    expect(sequenceRoundMessage('fail', 2)).toMatch(/broke/i);
  });
});
