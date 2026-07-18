'use client';

/**
 * Dashboard metrics panel — reads pure computed metrics from the Zustand store.
 */

import { useHabitStore } from '@/store/habit-store';
import type { HabitMetrics, UserProfile } from '@/types/habit';

export function resolveTierLabel(
  profile: UserProfile | null
): string {
  if (profile && profile.currentTier != null) {
    return String(profile.currentTier);
  }
  return '—';
}

export function buildMetricCards(
  metrics: HabitMetrics,
  profile: UserProfile | null
) {
  return [
    {
      label: 'Current streak',
      value: `${metrics.currentStreakDays}d`,
      hint: `Best: ${metrics.longestStreakDays}d`,
    },
    {
      label: 'Resisted',
      value: String(metrics.resistedCount),
      hint: `${metrics.totalLogs} total logs`,
    },
    {
      label: 'Avg intensity',
      value: metrics.averageIntensity.toFixed(1),
      hint: 'Scale 1–10',
    },
    {
      label: 'Tier',
      value: resolveTierLabel(profile),
      hint: 'Reduction tier',
    },
  ];
}

export function hasPrimaryHabit(profile: UserProfile | null): boolean {
  return Boolean(profile && profile.primaryHabit);
}

export function HabitMetricsPanel() {
  const metrics = useHabitStore((s) => s.metrics);
  const profile = useHabitStore((s) => s.profile);

  const cards = buildMetricCards(metrics, profile);

  return (
    <section
      className="rounded-xl border border-clarity-border bg-clarity-surface p-6"
      aria-labelledby="metrics-heading"
    >
      <h2
        id="metrics-heading"
        className="text-xl font-semibold text-clarity-text"
      >
        Your progress
      </h2>
      {hasPrimaryHabit(profile) ? (
        <p className="mt-1 text-sm text-clarity-muted">
          Tracking:{' '}
          <span className="text-clarity-text">{profile!.primaryHabit}</span>
        </p>
      ) : (
        <p className="mt-1 text-sm text-clarity-muted">
          Set up your profile to personalize coaching.
        </p>
      )}

      <ul
        className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"
        aria-label="Habit metrics"
      >
        {cards.map((card) => (
          <li
            key={card.label}
            className="rounded-lg border border-clarity-border bg-clarity-elevated p-3"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-clarity-muted">
              {card.label}
            </p>
            <p
              className="mt-1 text-2xl font-bold text-clarity-primary"
              aria-label={`${card.label}: ${card.value}`}
            >
              {card.value}
            </p>
            <p className="text-xs text-clarity-muted">{card.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default HabitMetricsPanel;
