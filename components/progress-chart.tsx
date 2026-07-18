'use client';

/**
 * ProgressChart — 7-day urge intensity trend visualization.
 * Pure SVG bar chart, no external charting library.
 * Shows daily average intensity and a trend label.
 */

import { useMemo } from 'react';
import { useHabitStore } from '@/store/habit-store';
import type { UrgeLog } from '@/types/habit';

export interface DayBucket {
  label: string;   // e.g. "Mon"
  date: string;    // YYYY-MM-DD
  avgIntensity: number;
  count: number;
  resistedAll: boolean;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Build the last 7 day buckets from today backwards. Pure for testability. */
export function buildDayBuckets(logs: UrgeLog[], todayISO: string): DayBucket[] {
  const buckets: DayBucket[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayISO);
    d.setDate(d.getDate() - i);
    const date = d.toISOString().slice(0, 10);
    const dayLogs = logs.filter((l) => l.timestamp.slice(0, 10) === date);
    const avgIntensity =
      dayLogs.length > 0
        ? Math.round((dayLogs.reduce((s, l) => s + l.intensity, 0) / dayLogs.length) * 10) / 10
        : 0;
    const resistedAll = dayLogs.length > 0 && dayLogs.every((l) => l.resisted);
    buckets.push({
      label: DAY_LABELS[d.getDay()]!,
      date,
      avgIntensity,
      count: dayLogs.length,
      resistedAll,
    });
  }
  return buckets;
}

/** Compute trend: compare last 3 days avg vs first 3 days avg. */
export function computeTrend(buckets: DayBucket[]): 'improving' | 'stable' | 'worsening' {
  if (buckets.length < 6) return 'stable';
  const first3 = buckets.slice(0, 3);
  const last3 = buckets.slice(4, 7);
  const avgFirst = first3.reduce((s, b) => s + b.avgIntensity, 0) / 3;
  const avgLast = last3.reduce((s, b) => s + b.avgIntensity, 0) / 3;
  const delta = avgLast - avgFirst;
  if (delta < -0.5) return 'improving';
  if (delta > 0.5) return 'worsening';
  return 'stable';
}

const TREND_STYLES = {
  improving: { label: '↓ Improving', className: 'text-clarity-success' },
  stable: { label: '→ Stable', className: 'text-clarity-warning' },
  worsening: { label: '↑ Worsening', className: 'text-clarity-danger' },
} as const;

const BAR_HEIGHT = 80;
const BAR_WIDTH = 24;
const GAP = 10;

export interface ProgressChartProps {
  /** ISO date string for today — override in tests. */
  todayISO?: string;
}

export function ProgressChart({ todayISO }: ProgressChartProps) {
  const logs = useHabitStore((s) => s.logs);

  const today = todayISO ?? new Date().toISOString().slice(0, 10);
  const buckets = useMemo(() => buildDayBuckets(logs, today), [logs, today]);
  const trend = useMemo(() => computeTrend(buckets), [buckets]);
  const trendMeta = TREND_STYLES[trend];

  const hasAnyData = buckets.some((b) => b.count > 0);
  const svgWidth = (BAR_WIDTH + GAP) * 7 - GAP;

  return (
    <section
      className="card-quiet space-y-3"
      aria-labelledby="progress-chart-heading"
    >
      <div className="flex items-center justify-between">
        <h2
          id="progress-chart-heading"
          className="text-sm font-semibold text-clarity-text"
        >
          7-day urge trend
        </h2>
        <span
          className={`text-xs font-medium ${trendMeta.className}`}
          aria-label={`Trend: ${trend}`}
        >
          {trendMeta.label}
        </span>
      </div>

      {!hasAnyData ? (
        <p className="py-4 text-center text-xs text-clarity-faint">
          Log your first urge check-in to see your trend here.
        </p>
      ) : (
        <svg
          width="100%"
          viewBox={`0 0 ${svgWidth} ${BAR_HEIGHT + 20}`}
          aria-label="7-day urge intensity bar chart"
          role="img"
        >
          <title>7-day urge intensity chart</title>
          {buckets.map((bucket, i) => {
            const x = i * (BAR_WIDTH + GAP);
            const barH = bucket.avgIntensity > 0
              ? Math.max(4, (bucket.avgIntensity / 10) * BAR_HEIGHT)
              : 0;
            const y = BAR_HEIGHT - barH;
            const isEmpty = bucket.count === 0;
            const color = isEmpty
              ? 'var(--color-clarity-elevated)'
              : bucket.resistedAll
              ? 'var(--color-clarity-success, #22c55e)'
              : 'var(--color-clarity-primary, #7c3aed)';

            return (
              <g key={bucket.date} aria-label={`${bucket.label}: intensity ${bucket.avgIntensity}`}>
                {/* Background track */}
                <rect
                  x={x}
                  y={0}
                  width={BAR_WIDTH}
                  height={BAR_HEIGHT}
                  rx={4}
                  fill="var(--color-clarity-elevated, #1e1e2e)"
                  opacity={0.5}
                />
                {/* Value bar */}
                {barH > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={BAR_WIDTH}
                    height={barH}
                    rx={4}
                    fill={color}
                    opacity={0.85}
                  />
                )}
                {/* Day label */}
                <text
                  x={x + BAR_WIDTH / 2}
                  y={BAR_HEIGHT + 14}
                  textAnchor="middle"
                  fontSize={9}
                  fill="var(--color-clarity-faint, #6b7280)"
                >
                  {bucket.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      <p className="text-xs text-clarity-faint">
        <span className="mr-3">
          <span className="inline-block h-2 w-2 rounded-sm bg-clarity-success align-middle" />{' '}
          All resisted
        </span>
        <span>
          <span className="inline-block h-2 w-2 rounded-sm bg-clarity-primary align-middle" />{' '}
          Had urges
        </span>
      </p>
    </section>
  );
}

export default ProgressChart;
