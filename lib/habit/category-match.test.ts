import {
  getCategoryMismatch,
  isHabitCategoryCompatible,
  suggestCategoryFromHabit,
  categoryLabel,
} from '@/lib/habit/category-match';

describe('suggestCategoryFromHabit', () => {
  it('detects substance habits', () => {
    expect(suggestCategoryFromHabit('alcohol')).toBe('substance');
    expect(suggestCategoryFromHabit('weekend drinking')).toBe('substance');
    expect(suggestCategoryFromHabit('evening vaping')).toBe('substance');
    expect(suggestCategoryFromHabit('cigarettes after dinner')).toBe(
      'substance'
    );
  });

  it('detects digital habits', () => {
    expect(suggestCategoryFromHabit('doomscrolling')).toBe('digital');
    expect(suggestCategoryFromHabit('late night phone scrolling')).toBe(
      'digital'
    );
    expect(suggestCategoryFromHabit('instagram addiction')).toBe('digital');
  });

  it('detects food and behavioral', () => {
    expect(suggestCategoryFromHabit('binge eating at night')).toBe('food');
    expect(suggestCategoryFromHabit('online gambling')).toBe('behavioral');
  });

  it('returns null when unclear', () => {
    expect(suggestCategoryFromHabit('')).toBeNull();
    expect(suggestCategoryFromHabit('xyz habit')).toBeNull();
    expect(suggestCategoryFromHabit('bad stuff')).toBeNull();
  });
});

describe('getCategoryMismatch', () => {
  it('flags alcohol + digital as mismatch', () => {
    const m = getCategoryMismatch('alcohol', 'digital');
    expect(m).not.toBeNull();
    expect(m?.suggested).toBe('substance');
    expect(m?.message).toMatch(/substance/i);
  });

  it('allows alcohol + substance', () => {
    expect(getCategoryMismatch('alcohol', 'substance')).toBeNull();
    expect(isHabitCategoryCompatible('alcohol', 'substance')).toBe(true);
  });

  it('allows alcohol + other as escape hatch', () => {
    expect(getCategoryMismatch('alcohol', 'other')).toBeNull();
  });

  it('allows free choice when habit is ambiguous', () => {
    expect(getCategoryMismatch('my habit', 'digital')).toBeNull();
  });

  it('flags doomscrolling + substance', () => {
    const m = getCategoryMismatch('doomscrolling', 'substance');
    expect(m?.suggested).toBe('digital');
  });

  it('categoryLabel returns human labels', () => {
    expect(categoryLabel('digital')).toMatch(/digital/i);
    expect(categoryLabel('substance')).toMatch(/substance/i);
  });
});
