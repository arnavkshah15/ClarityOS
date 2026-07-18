import { buildDayBuckets, computeTrend } from './progress-chart';
import type { UrgeLog } from '@/types/habit';

const makeLog = (
  date: string,
  intensity: number,
  resisted: boolean
): UrgeLog => ({
  id: `log-${date}-${intensity}`,
  timestamp: `${date}T12:00:00.000Z`,
  intensity,
  hasAudio: false,
  resisted,
});

describe('buildDayBuckets', () => {
  it('returns 7 buckets', () => {
    const buckets = buildDayBuckets([], '2025-01-07');
    expect(buckets).toHaveLength(7);
  });

  it('last bucket is today', () => {
    const buckets = buildDayBuckets([], '2025-01-07');
    expect(buckets[6]!.date).toBe('2025-01-07');
  });

  it('first bucket is 6 days ago', () => {
    const buckets = buildDayBuckets([], '2025-01-07');
    expect(buckets[0]!.date).toBe('2025-01-01');
  });

  it('returns avgIntensity 0 and count 0 for empty day', () => {
    const buckets = buildDayBuckets([], '2025-01-07');
    buckets.forEach((b) => {
      expect(b.avgIntensity).toBe(0);
      expect(b.count).toBe(0);
    });
  });

  it('computes correct avgIntensity for a day with logs', () => {
    const logs = [
      makeLog('2025-01-07', 4, true),
      makeLog('2025-01-07', 6, true),
    ];
    const buckets = buildDayBuckets(logs, '2025-01-07');
    expect(buckets[6]!.avgIntensity).toBe(5);
    expect(buckets[6]!.count).toBe(2);
  });

  it('marks resistedAll true when all logs on that day were resisted', () => {
    const logs = [makeLog('2025-01-07', 4, true), makeLog('2025-01-07', 6, true)];
    const buckets = buildDayBuckets(logs, '2025-01-07');
    expect(buckets[6]!.resistedAll).toBe(true);
  });

  it('marks resistedAll false when any log was not resisted', () => {
    const logs = [makeLog('2025-01-07', 4, true), makeLog('2025-01-07', 6, false)];
    const buckets = buildDayBuckets(logs, '2025-01-07');
    expect(buckets[6]!.resistedAll).toBe(false);
  });

  it('resistedAll is false for empty day', () => {
    const buckets = buildDayBuckets([], '2025-01-07');
    expect(buckets[6]!.resistedAll).toBe(false);
  });

  it('only counts logs for the matching day', () => {
    const logs = [
      makeLog('2025-01-01', 8, false),
      makeLog('2025-01-07', 3, true),
    ];
    const buckets = buildDayBuckets(logs, '2025-01-07');
    expect(buckets[0]!.count).toBe(1);
    expect(buckets[6]!.count).toBe(1);
    expect(buckets[3]!.count).toBe(0);
  });

  it('rounds avgIntensity to 1 decimal', () => {
    const logs = [
      makeLog('2025-01-07', 3, true),
      makeLog('2025-01-07', 4, true),
      makeLog('2025-01-07', 5, true),
    ];
    const buckets = buildDayBuckets(logs, '2025-01-07');
    // avg = 4.0
    expect(buckets[6]!.avgIntensity).toBe(4);
  });
});

describe('computeTrend', () => {
  const makeBucket = (avgIntensity: number) => ({
    label: 'Mon' as const,
    date: '2025-01-01',
    avgIntensity,
    count: 1,
    resistedAll: false,
  });

  it('returns stable for fewer than 6 buckets', () => {
    expect(computeTrend([makeBucket(5), makeBucket(5)])).toBe('stable');
  });

  it('returns stable when delta is within ±0.5', () => {
    const buckets = [
      makeBucket(5), makeBucket(5), makeBucket(5),
      makeBucket(0),
      makeBucket(5), makeBucket(5), makeBucket(5),
    ];
    expect(computeTrend(buckets)).toBe('stable');
  });

  it('returns improving when last3 avg is significantly lower than first3', () => {
    const buckets = [
      makeBucket(8), makeBucket(8), makeBucket(8),
      makeBucket(0),
      makeBucket(3), makeBucket(3), makeBucket(3),
    ];
    expect(computeTrend(buckets)).toBe('improving');
  });

  it('returns worsening when last3 avg is significantly higher than first3', () => {
    const buckets = [
      makeBucket(2), makeBucket(2), makeBucket(2),
      makeBucket(0),
      makeBucket(7), makeBucket(7), makeBucket(7),
    ];
    expect(computeTrend(buckets)).toBe('worsening');
  });

  it('returns stable when delta is exactly 0.5 (boundary)', () => {
    // first3 avg = 4, last3 avg = 4.5 → delta = 0.5 → NOT > 0.5 → stable
    const buckets = [
      makeBucket(4), makeBucket(4), makeBucket(4),
      makeBucket(0),
      makeBucket(4.5), makeBucket(4.5), makeBucket(4.5),
    ];
    expect(computeTrend(buckets)).toBe('stable');
  });

  it('returns stable when delta is exactly -0.5 (boundary)', () => {
    const buckets = [
      makeBucket(4), makeBucket(4), makeBucket(4),
      makeBucket(0),
      makeBucket(3.5), makeBucket(3.5), makeBucket(3.5),
    ];
    expect(computeTrend(buckets)).toBe('stable');
  });
});
