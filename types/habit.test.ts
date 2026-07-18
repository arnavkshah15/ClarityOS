import {
  computeMetrics,
  createDefaultMetrics,
  createEmptyProfile,
  type UrgeLog,
} from '@/types/habit';

describe('createDefaultMetrics', () => {
  it('returns zeroed metrics', () => {
    expect(createDefaultMetrics()).toEqual({
      totalLogs: 0,
      resistedCount: 0,
      relapseCount: 0,
      averageIntensity: 0,
      currentStreakDays: 0,
      longestStreakDays: 0,
      lastLogAt: null,
    });
  });
});

describe('createEmptyProfile', () => {
  it('uses defaults', () => {
    const p = createEmptyProfile();
    expect(p.id).toBe('user-local');
    expect(p.displayName).toBe('Friend');
    expect(p.category).toBe('other');
    expect(p.currentTier).toBe(1);
    expect(p.highRiskHours).toEqual([20, 21, 22]);
  });

  it('applies overrides', () => {
    const p = createEmptyProfile({
      displayName: 'Alex',
      primaryHabit: 'smoking',
      category: 'substance',
      currentTier: 3,
    });
    expect(p.displayName).toBe('Alex');
    expect(p.primaryHabit).toBe('smoking');
    expect(p.category).toBe('substance');
    expect(p.currentTier).toBe(3);
  });
});

function log(
  partial: Partial<UrgeLog> & { timestamp: string; resisted: boolean }
): UrgeLog {
  return {
    id: partial.id ?? 'l1',
    intensity: partial.intensity ?? 5,
    hasAudio: partial.hasAudio ?? false,
    ...partial,
  };
}

describe('computeMetrics', () => {
  it('returns defaults for empty logs', () => {
    expect(computeMetrics([])).toEqual(createDefaultMetrics());
  });

  it('counts resisted vs relapse and averages intensity', () => {
    const today = new Date().toISOString();
    const logs: UrgeLog[] = [
      log({ id: 'a', timestamp: today, resisted: true, intensity: 4 }),
      log({ id: 'b', timestamp: today, resisted: false, intensity: 8 }),
    ];
    const m = computeMetrics(logs);
    expect(m.totalLogs).toBe(2);
    expect(m.resistedCount).toBe(1);
    expect(m.relapseCount).toBe(1);
    expect(m.averageIntensity).toBe(6);
    expect(m.lastLogAt).toBeTruthy();
  });

  it('computes longest streak across consecutive good days', () => {
    const d0 = new Date();
    const day = (offset: number) => {
      const x = new Date(d0);
      x.setDate(x.getDate() - offset);
      return x.toISOString();
    };
    // three consecutive resisted days ending today
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: day(2), resisted: true, intensity: 3 }),
      log({ id: '2', timestamp: day(1), resisted: true, intensity: 3 }),
      log({ id: '3', timestamp: day(0), resisted: true, intensity: 3 }),
    ];
    const m = computeMetrics(logs);
    expect(m.longestStreakDays).toBe(3);
    expect(m.currentStreakDays).toBe(3);
  });

  it('resets current streak on relapse day', () => {
    const today = new Date().toISOString();
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: today, resisted: false, intensity: 9 }),
    ];
    const m = computeMetrics(logs);
    expect(m.currentStreakDays).toBe(0);
    expect(m.longestStreakDays).toBe(0);
  });

  it('zeros current streak when last good day is stale', () => {
    const old = new Date(Date.now() - 5 * 86400000).toISOString();
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: old, resisted: true, intensity: 2 }),
    ];
    const m = computeMetrics(logs);
    expect(m.longestStreakDays).toBe(1);
    expect(m.currentStreakDays).toBe(0);
  });

  it('breaks streak run when days are not consecutive', () => {
    const d0 = new Date();
    const iso = (offset: number) => {
      const x = new Date(d0);
      x.setDate(x.getDate() - offset);
      return x.toISOString();
    };
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: iso(5), resisted: true, intensity: 2 }),
      log({ id: '2', timestamp: iso(0), resisted: true, intensity: 2 }),
    ];
    const m = computeMetrics(logs);
    expect(m.longestStreakDays).toBe(1);
    expect(m.currentStreakDays).toBe(1);
  });

  it('treats mixed day (resist + relapse) as not a good streak day', () => {
    const today = new Date().toISOString();
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: today, resisted: true, intensity: 2 }),
      log({ id: '2', timestamp: today, resisted: false, intensity: 9 }),
    ];
    const m = computeMetrics(logs);
    expect(m.currentStreakDays).toBe(0);
  });

  it('counts current streak when last good day is yesterday', () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    const logs: UrgeLog[] = [
      log({ id: '1', timestamp: yesterday, resisted: true, intensity: 2 }),
    ];
    const m = computeMetrics(logs);
    expect(m.currentStreakDays).toBe(1);
    expect(m.longestStreakDays).toBe(1);
  });
});
