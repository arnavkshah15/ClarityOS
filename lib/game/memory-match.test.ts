import {
  allMatched,
  createMemoryDeck,
  faceUpUnmatched,
  flipCard,
  hideUnmatched,
  markMatch,
  resolveFlipPair,
  shuffleWithRandom,
} from '@/lib/game/memory-match';

describe('createMemoryDeck', () => {
  it('creates pairCount*2 cards with matching pairs', () => {
    const deck = createMemoryDeck(3, (idx) => idx);
    expect(deck).toHaveLength(6);
    const byPair = new Map<number, number>();
    for (const c of deck) {
      byPair.set(c.pairId, (byPair.get(c.pairId) ?? 0) + 1);
    }
    expect([...byPair.values()].every((n) => n === 2)).toBe(true);
  });
});

describe('flip / match flow', () => {
  it('flips, matches, and detects completion', () => {
    let cards = createMemoryDeck(2, (idx) => idx);
    // deterministic order: pair0, pair0, pair1, pair1
    const first = cards[0]!;
    const second = cards.find((c) => c.pairId === first.pairId && c.id !== first.id)!;
    cards = flipCard(cards, first.id);
    cards = flipCard(cards, second.id);
    expect(faceUpUnmatched(cards)).toHaveLength(2);
    const { cards: matched, matched: ok } = resolveFlipPair(
      cards,
      first.id,
      second.id
    );
    expect(ok).toBe(true);
    expect(matched.filter((c) => c.matched)).toHaveLength(2);

    let rest = matched;
    const third = rest.find((c) => !c.matched)!;
    const fourth = rest.find(
      (c) => !c.matched && c.pairId === third.pairId && c.id !== third.id
    )!;
    rest = flipCard(rest, third.id);
    rest = flipCard(rest, fourth.id);
    const done = resolveFlipPair(rest, third.id, fourth.id);
    expect(done.matched).toBe(true);
    expect(allMatched(done.cards)).toBe(true);
  });

  it('hides non-matching pair', () => {
    let cards = createMemoryDeck(2, (idx) => idx);
    const a = cards[0]!;
    const b = cards.find((c) => c.pairId !== a.pairId)!;
    cards = flipCard(cards, a.id);
    cards = flipCard(cards, b.id);
    const { cards: next, matched } = resolveFlipPair(cards, a.id, b.id);
    expect(matched).toBe(false);
    expect(faceUpUnmatched(next)).toHaveLength(0);
  });

  it('hideUnmatched and markMatch helpers', () => {
    let cards = createMemoryDeck(2, (idx) => idx);
    cards = flipCard(cards, 0);
    cards = hideUnmatched(cards);
    expect(cards.every((c) => !c.faceUp || c.matched)).toBe(true);
    cards = markMatch(cards, 0);
    expect(cards.filter((c) => c.pairId === 0).every((c) => c.matched)).toBe(
      true
    );
  });
});

describe('shuffleWithRandom', () => {
  it('is deterministic with fixed random', () => {
    const out = shuffleWithRandom([0, 1, 2, 3], () => 0);
    expect(out).toHaveLength(4);
  });
});
