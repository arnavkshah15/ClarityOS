/**
 * Memory match (pairs) — pure engine for urge-distraction.
 * Default: 8 cards = 4 pairs (short round).
 */

export type MemoryCard = {
  id: number;
  pairId: number;
  emoji: string;
  faceUp: boolean;
  matched: boolean;
};

/** Calm, non-triggering symbols */
export const PAIR_EMOJIS = ['🌿', '🌊', '🌙', '⭐', '🍃', '🌸', '🔆', '🕊️'] as const;

export function createMemoryDeck(
  pairCount = 4,
  shuffle: (arr: number[]) => number[] = defaultShuffle
): MemoryCard[] {
  const n = Math.min(Math.max(pairCount, 2), PAIR_EMOJIS.length);
  const pairIds: number[] = [];
  for (let i = 0; i < n; i++) {
    pairIds.push(i, i);
  }
  const order = shuffle(pairIds.map((_, i) => i));
  return order.map((idx, id) => {
    const pairId = pairIds[idx]!;
    return {
      id,
      pairId,
      emoji: PAIR_EMOJIS[pairId]!,
      faceUp: false,
      matched: false,
    };
  });
}

export function defaultShuffle(indices: number[]): number[] {
  const a = [...indices];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

/** Fisher-Yates with injectable random for tests */
export function shuffleWithRandom(
  indices: number[],
  random: () => number
): number[] {
  const a = [...indices];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export function allMatched(cards: MemoryCard[]): boolean {
  return cards.length > 0 && cards.every((c) => c.matched);
}

export function flipCard(cards: MemoryCard[], cardId: number): MemoryCard[] {
  return cards.map((c) =>
    c.id === cardId && !c.matched ? { ...c, faceUp: true } : c
  );
}

export function hideUnmatched(cards: MemoryCard[]): MemoryCard[] {
  return cards.map((c) =>
    c.matched ? c : { ...c, faceUp: false }
  );
}

export function markMatch(cards: MemoryCard[], pairId: number): MemoryCard[] {
  return cards.map((c) =>
    c.pairId === pairId ? { ...c, matched: true, faceUp: true } : c
  );
}

/**
 * Resolve two face-up unmatched cards.
 * Returns next deck + whether they matched.
 */
export function resolveFlipPair(
  cards: MemoryCard[],
  firstId: number,
  secondId: number
): { cards: MemoryCard[]; matched: boolean } {
  const a = cards.find((c) => c.id === firstId);
  const b = cards.find((c) => c.id === secondId);
  if (!a || !b) return { cards, matched: false };
  if (a.pairId === b.pairId) {
    return { cards: markMatch(cards, a.pairId), matched: true };
  }
  return { cards: hideUnmatched(cards), matched: false };
}

export function faceUpUnmatched(cards: MemoryCard[]): MemoryCard[] {
  return cards.filter((c) => c.faceUp && !c.matched);
}
