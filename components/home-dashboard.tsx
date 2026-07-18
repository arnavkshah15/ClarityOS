'use client';

/**
 * Post-onboarding home: clear "what do I do next?" hierarchy.
 * Features: daily AI nudge, 7-day trend chart, progress stats, tool nav.
 */

import { useCallback, useEffect, useState } from 'react';
import { useHabitStore } from '@/store/habit-store';
import { hasPrimaryHabit } from '@/components/habit-metrics';
import { ProgressChart } from '@/components/progress-chart';
import { callIntervene } from '@/lib/api/client';
import type { DailyNudge } from '@/types/habit';

export type AppView =
  | 'home'
  | 'checkin'
  | 'pause'
  | 'distract'
  | 'excuses'
  | 'plan'
  | 'settings';

export interface HomeDashboardProps {
  onNavigate: (view: AppView) => void;
}

const TOOLS: {
  id: AppView;
  title: string;
  description: string;
  when: string;
  accent: string;
}[] = [
  {
    id: 'checkin',
    title: 'Urge check-in',
    description: 'Log intensity, optional short voice note, get a CBT exercise.',
    when: 'Use when a craving is happening now',
    accent: 'border-l-clarity-primary',
  },
  {
    id: 'pause',
    title: 'Pause moment',
    description: 'A forced slow-down with reflection prompts and alternatives.',
    when: 'Use in high-risk hours or before a slip',
    accent: 'border-l-clarity-warning',
  },
  {
    id: 'distract',
    title: 'Quick games (distract)',
    description: 'Tic-tac-toe, memory match, or sequence — wait out the urge wave.',
    when: 'Use when you need 1–2 minutes of focus elsewhere',
    accent: 'border-l-clarity-accent',
  },
  {
    id: 'excuses',
    title: 'Challenge excuses',
    description: 'Paste the story you tell yourself; we map thinking traps.',
    when: 'Use when your mind is bargaining',
    accent: 'border-l-clarity-accent',
  },
  {
    id: 'plan',
    title: 'My recovery plan',
    description: 'Audit your goal against a gentle tiered reduction model.',
    when: 'Use weekly to adjust targets',
    accent: 'border-l-clarity-success',
  },
];

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeDashboard({ onNavigate }: HomeDashboardProps) {
  const profile = useHabitStore((s) => s.profile);
  const metrics = useHabitStore((s) => s.metrics);

  const [nudge, setNudge] = useState<DailyNudge | null>(null);
  const [nudgeLoading, setNudgeLoading] = useState(false);

  const name = profile?.displayName?.trim() || 'Friend';
  const hour = new Date().getHours();
  const inRiskWindow = Boolean(
    profile?.highRiskHours?.includes(hour)
  );

  const fetchNudge = useCallback(async () => {
    if (!profile?.primaryHabit || nudge || nudgeLoading) return;
    setNudgeLoading(true);
    try {
      const res = await callIntervene({
        mode: 'daily_nudge',
        currentHour: hour,
        profile,
      });
      if (res.mode === 'daily_nudge') setNudge(res.nudge);
    } catch {
      // Non-critical — silently skip if AI unavailable
    } finally {
      setNudgeLoading(false);
    }
  }, [profile, nudge, nudgeLoading, hour]);

  useEffect(() => {
    void fetchNudge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="card shadow-glow" aria-labelledby="home-greeting">
        <p className="section-kicker">Today</p>
        <h1 id="home-greeting" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {greetingForHour(hour)}, {name}
        </h1>
        {hasPrimaryHabit(profile) ? (
          <p className="mt-3 text-base text-clarity-muted">
            You&apos;re working on{' '}
            <span className="font-semibold text-clarity-text">
              {profile!.primaryHabit}
            </span>
            {profile?.goalStatement ? (
              <>
                . Goal:{' '}
                <span className="text-clarity-text">{profile.goalStatement}</span>
              </>
            ) : null}
          </p>
        ) : (
          <p className="help-text">Finish setup to personalize coaching.</p>
        )}

        {inRiskWindow && (
          <div
            className="mt-4 rounded-xl border border-clarity-warning/40 bg-clarity-warningSoft px-4 py-3 text-sm text-clarity-text"
            role="status"
          >
            <strong className="text-clarity-warning">High-risk hour.</strong>{' '}
            You marked this time as harder. Consider a pause before acting.
            <div className="mt-3">
              <button
                type="button"
                className="btn-secondary !py-2 text-xs"
                onClick={() => onNavigate('pause')}
              >
                Open pause moment
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            className="btn-primary flex-1 text-base"
            onClick={() => onNavigate('checkin')}
          >
            I&apos;m feeling an urge
          </button>
          <button
            type="button"
            className="btn-secondary flex-1"
            onClick={() => onNavigate('plan')}
          >
            Review my plan
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-clarity-faint sm:text-left">
          Start here whenever a craving shows up. Everything else is optional support.
        </p>
      </section>

      {/* AI Daily Nudge */}
      {(nudge || nudgeLoading) && (
        <section
          className="card border-clarity-primary/30 bg-clarity-primarySoft"
          aria-labelledby="nudge-heading"
          aria-live="polite"
        >
          <p className="section-kicker text-clarity-primary">Today&apos;s nudge</p>
          {nudgeLoading ? (
            <p className="mt-2 text-sm text-clarity-muted" role="status">
              Generating your personalized message…
            </p>
          ) : nudge ? (
            <>
              <h2 id="nudge-heading" className="mt-2 text-lg font-semibold text-clarity-text">
                {nudge.greeting}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-clarity-text">
                {nudge.motivationalMessage}
              </p>
              <p className="mt-3 rounded-lg bg-clarity-primarySoft/60 px-3 py-2 text-sm font-medium text-clarity-primary">
                Today&apos;s focus: {nudge.todayFocus}
              </p>
              <p className="mt-2 text-xs italic text-clarity-muted">
                &ldquo;{nudge.affirmation}&rdquo;
              </p>
            </>
          ) : null}
        </section>
      )}

      {/* Progress */}
      <section aria-labelledby="progress-heading">
        <h2 id="progress-heading" className="text-sm font-semibold text-clarity-muted">
          Your progress
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: 'Streak',
              value: `${metrics.currentStreakDays}d`,
              hint: `Best ${metrics.longestStreakDays}d`,
            },
            {
              label: 'Resisted',
              value: String(metrics.resistedCount),
              hint: `${metrics.totalLogs} check-ins`,
            },
            {
              label: 'Avg urge',
              value: metrics.averageIntensity
                ? metrics.averageIntensity.toFixed(1)
                : '—',
              hint: 'Scale 1–10',
            },
            {
              label: 'Plan tier',
              value: profile ? String(profile.currentTier) : '—',
              hint: '1 start → 5 maintain',
            },
          ].map((c) => (
            <li key={c.label} className="card-quiet">
              <p className="text-xs font-medium uppercase tracking-wide text-clarity-faint">
                {c.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-clarity-primary">{c.value}</p>
              <p className="text-xs text-clarity-muted">{c.hint}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 7-day trend chart */}
      <ProgressChart />

      {/* How it works */}
      <section className="card-quiet" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-sm font-semibold text-clarity-text">
          How to use ClarityOS
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-clarity-muted">
          <li>
            When a craving hits, tap <strong className="text-clarity-text">I&apos;m feeling an urge</strong>.
          </li>
          <li>If you catch yourself rationalizing, use Challenge excuses.</li>
          <li>In tough hours, open a Pause moment and wait out the timer.</li>
          <li>
            Need a minute of focus elsewhere? Open{' '}
            <strong className="text-clarity-text">Games</strong> (tic-tac-toe,
            memory, or sequence).
          </li>
          <li>Once a week, open My recovery plan and adjust your target.</li>
        </ol>
      </section>

      {/* Tools */}
      <section aria-labelledby="tools-heading">
        <h2 id="tools-heading" className="text-sm font-semibold text-clarity-muted">
          Tools that help
        </h2>
        <ul className="mt-3 space-y-3">
          {TOOLS.map((tool) => (
            <li key={tool.id}>
              <button
                type="button"
                onClick={() => onNavigate(tool.id)}
                className={`card-quiet w-full border-l-4 ${tool.accent} text-left transition hover:border-clarity-primary/40 hover:bg-clarity-elevated focus:outline-none focus:ring-2 focus:ring-clarity-focus`}
              >
                <span className="block font-semibold text-clarity-text">
                  {tool.title}
                </span>
                <span className="mt-1 block text-sm text-clarity-muted">
                  {tool.description}
                </span>
                <span className="mt-2 block text-xs font-medium text-clarity-primary">
                  {tool.when} →
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default HomeDashboard;

