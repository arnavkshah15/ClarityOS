/**
 * Infer / validate habit category from free-text habit name.
 * Stops nonsense combos like "alcohol" + "Screens & digital".
 */

import type { HabitCategory } from '@/types/habit';

/** Keyword signals → category (order: more specific first). */
const CATEGORY_KEYWORDS: {
  category: HabitCategory;
  keywords: string[];
}[] = [
  {
    category: 'substance',
    keywords: [
      'alcohol',
      'drinking',
      'drunk',
      'beer',
      'wine',
      'whiskey',
      'whisky',
      'vodka',
      'liquor',
      'booze',
      'hangover',
      'cigarette',
      'cigarettes',
      'smoking',
      'smoke',
      'vape',
      'vaping',
      'nicotine',
      'tobacco',
      'weed',
      'cannabis',
      'marijuana',
      'thc',
      'coke',
      'cocaine',
      'heroin',
      'opioid',
      'opioids',
      'meth',
      'drug',
      'drugs',
      'substance',
      'caffeine',
      'coffee addiction',
    ],
  },
  {
    category: 'digital',
    keywords: [
      'doomscroll',
      'doomscrolling',
      'scrolling',
      'social media',
      'instagram',
      'tiktok',
      'twitter',
      'x.com',
      'facebook',
      'youtube',
      'reddit',
      'phone',
      'screen',
      'screens',
      'digital',
      'gaming',
      'video game',
      'video games',
      'videogame',
      'porn',
      'pornography',
      'netflix binge',
      'streaming binge',
      'smartphone',
    ],
  },
  {
    category: 'food',
    keywords: [
      'binge eating',
      'overeating',
      'snacking',
      'snack',
      'sugar',
      'junk food',
      'fast food',
      'emotional eating',
      'night eating',
      'late-night eating',
      'food',
      'eating',
      'calories',
      'diet',
    ],
  },
  {
    category: 'behavioral',
    keywords: [
      'gambling',
      'betting',
      'casino',
      'shopping',
      'retail therapy',
      'nail biting',
      'nail-biting',
      'skin picking',
      'hair pulling',
      'trichotillomania',
      'procrastination',
      'compulsive',
    ],
  },
];

const CATEGORY_LABELS: Record<HabitCategory, string> = {
  substance: 'Substance',
  digital: 'Screens & digital',
  behavioral: 'Behavioral',
  food: 'Food-related',
  other: 'Something else',
};

export function categoryLabel(category: HabitCategory): string {
  return CATEGORY_LABELS[category];
}

function normalize(text: string): string {
  return text.toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Score each non-other category by keyword hits in the habit text.
 * Longer keyword matches weigh more so "video game" beats loose "game".
 */
export function scoreHabitCategories(
  habitText: string
): Partial<Record<HabitCategory, number>> {
  const text = normalize(habitText);
  if (!text) return {};

  const scores: Partial<Record<HabitCategory, number>> = {};

  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    let score = 0;
    for (const kw of keywords) {
      if (text.includes(kw)) {
        // Word-ish boundary: prefer real keyword hits
        score += Math.max(2, kw.length);
      }
    }
    if (score > 0) scores[category] = score;
  }

  return scores;
}

/**
 * Best-guess category from habit text, or null if unclear.
 */
export function suggestCategoryFromHabit(
  habitText: string
): HabitCategory | null {
  const scores = scoreHabitCategories(habitText);
  const entries = Object.entries(scores) as [HabitCategory, number][];
  if (entries.length === 0) return null;

  entries.sort((a, b) => b[1] - a[1]);
  const [topCat, topScore] = entries[0]!;
  const second = entries[1]?.[1] ?? 0;

  // Require a clear winner so ambiguous text stays free choice
  if (topScore < 4) return null;
  if (second > 0 && topScore < second * 1.4) return null;

  return topCat;
}

export type CategoryMismatch = {
  suggested: HabitCategory;
  selected: HabitCategory;
  message: string;
};

/**
 * True mismatch when habit text strongly implies category A
 * but the user picked a different concrete category (not "other").
 * "other" is always allowed as an escape hatch.
 */
export function getCategoryMismatch(
  habitText: string,
  selected: HabitCategory | null | undefined
): CategoryMismatch | null {
  if (!selected || selected === 'other') return null;

  const suggested = suggestCategoryFromHabit(habitText);
  if (!suggested || suggested === selected) return null;

  // Only block when inference is strong for a different bucket
  const scores = scoreHabitCategories(habitText);
  const strength = scores[suggested] ?? 0;
  if (strength < 6) return null;

  return {
    suggested,
    selected,
    message: `"${habitText.trim()}" looks like a ${categoryLabel(suggested).toLowerCase()} habit, not ${categoryLabel(selected)}. Switch category or pick “Something else”.`,
  };
}

/** Whether habit + category are allowed to proceed. */
export function isHabitCategoryCompatible(
  habitText: string,
  selected: HabitCategory | null | undefined
): boolean {
  return getCategoryMismatch(habitText, selected) === null;
}
