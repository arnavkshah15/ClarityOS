'use client';

/**
 * First-run guided setup.
 * Flow: Welcome → Habit → Goal → Hard times → Ready
 * User cannot enter the main app until a habit is saved.
 */

import { useMemo, useState } from 'react';
import { useHabitStore } from '@/store/habit-store';
import { createId } from '@/lib/utils/id';
import {
  categoryLabel,
  getCategoryMismatch,
  suggestCategoryFromHabit,
} from '@/lib/habit/category-match';
import type { HabitCategory, ReductionTier } from '@/types/habit';

type StepId = 'welcome' | 'habit' | 'goal' | 'timing' | 'ready';

const STEPS: StepId[] = ['welcome', 'habit', 'goal', 'timing', 'ready'];

const CATEGORIES: {
  value: HabitCategory;
  label: string;
  hint: string;
  emoji: string;
}[] = [
  {
    value: 'substance',
    label: 'Substance',
    hint: 'Nicotine, alcohol, other substances',
    emoji: '🚭',
  },
  {
    value: 'digital',
    label: 'Screens & digital',
    hint: 'Doomscrolling, games, porn, social media',
    emoji: '📱',
  },
  {
    value: 'behavioral',
    label: 'Behavioral',
    hint: 'Gambling, shopping, nail-biting, etc.',
    emoji: '🔁',
  },
  {
    value: 'food',
    label: 'Food-related',
    hint: 'Binge eating, late-night snacking',
    emoji: '🍽️',
  },
  {
    value: 'other',
    label: 'Something else',
    hint: 'Any other habit you want to change',
    emoji: '✨',
  },
];

const RISK_PRESETS: { label: string; hours: number[]; hint: string }[] = [
  { label: 'Evenings', hours: [19, 20, 21, 22], hint: '7pm–10pm' },
  { label: 'Late night', hours: [22, 23, 0, 1], hint: '10pm–1am' },
  { label: 'After work', hours: [17, 18, 19], hint: '5pm–7pm' },
  { label: 'Weekends / free time', hours: [14, 15, 16, 20, 21], hint: 'Afternoons + evenings' },
];

function stepIndex(step: StepId): number {
  return STEPS.indexOf(step);
}

export function isOnboardingComplete(
  profile: { primaryHabit?: string } | null | undefined
): boolean {
  return Boolean(profile?.primaryHabit?.trim());
}

export function Onboarding() {
  const setProfile = useHabitStore((s) => s.setProfile);

  const [step, setStep] = useState<StepId>('welcome');
  const [displayName, setDisplayName] = useState('');
  const [primaryHabit, setPrimaryHabit] = useState('');
  const [category, setCategory] = useState<HabitCategory | null>(null);
  const [goalStatement, setGoalStatement] = useState('');
  const [highRiskHours, setHighRiskHours] = useState<number[]>([20, 21, 22]);
  const [error, setError] = useState<string | null>(null);

  const progress = useMemo(() => {
    const i = stepIndex(step);
    return Math.round(((i + 1) / STEPS.length) * 100);
  }, [step]);

  const suggestedCategory = useMemo(
    () => suggestCategoryFromHabit(primaryHabit),
    [primaryHabit]
  );

  const applyHabitText = (text: string) => {
    setPrimaryHabit(text);
    setError(null);
    const suggested = suggestCategoryFromHabit(text);
    if (suggested) {
      // Auto-pick the matching category so alcohol → Substance, not Screens
      setCategory(suggested);
    }
  };

  const goNext = () => {
    setError(null);
    if (step === 'habit') {
      if (!primaryHabit.trim()) {
        setError('Please name the habit or addiction you want to work on.');
        return;
      }
      if (!category) {
        setError('Pick a category so we can personalize support.');
        return;
      }
      const mismatch = getCategoryMismatch(primaryHabit, category);
      if (mismatch) {
        setError(mismatch.message);
        return;
      }
    }
    if (step === 'goal' && !goalStatement.trim()) {
      setError('A short goal helps the app coach you. Even one sentence is enough.');
      return;
    }
    if (step === 'timing' && highRiskHours.length === 0) {
      setError('Choose at least one high-risk window, or pick a preset.');
      return;
    }

    const i = stepIndex(step);
    if (i < STEPS.length - 1) {
      setStep(STEPS[i + 1]!);
    }
  };

  const goBack = () => {
    setError(null);
    const i = stepIndex(step);
    if (i > 0) setStep(STEPS[i - 1]!);
  };

  const finish = () => {
    if (!primaryHabit.trim() || !category) {
      setStep('habit');
      setError('We still need your habit details.');
      return;
    }
    const mismatch = getCategoryMismatch(primaryHabit, category);
    if (mismatch) {
      setStep('habit');
      setError(mismatch.message);
      return;
    }
    setProfile({
      id: createId('user'),
      displayName: displayName.trim() || 'Friend',
      primaryHabit: primaryHabit.trim(),
      category,
      goalStatement: goalStatement.trim(),
      highRiskHours: [...highRiskHours].sort((a, b) => a - b),
      currentTier: 1 as ReductionTier,
      startedAt: new Date().toISOString(),
      preferredSupport: 'CBT',
    });
  };

  const toggleHour = (hour: number) => {
    setHighRiskHours((prev) =>
      prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour]
    );
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-content px-4 pt-8 pb-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="section-kicker">ClarityOS</p>
            <p className="mt-1 text-sm text-clarity-muted">
              Private setup · synced to your account
            </p>
          </div>
          <p className="text-sm font-medium text-clarity-muted" aria-live="polite">
            Step {stepIndex(step) + 1} of {STEPS.length}
          </p>
        </div>
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-clarity-elevated"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Onboarding progress"
        >
          <div
            className="h-full rounded-full bg-clarity-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-content flex-1 flex-col px-4 py-6">
        {step === 'welcome' && (
          <section className="card flex flex-1 flex-col justify-center shadow-glow" aria-labelledby="welcome-title">
            <p className="section-kicker">Welcome</p>
            <h1 id="welcome-title" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Break free, one clear step at a time
            </h1>
            <p className="help-text mt-4 text-base">
              ClarityOS helps you pause before impulse, track urges, and practice
              kinder thinking — with optional AI coaching that never sees your
              data except through a secure server you control.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-clarity-muted">
              <li className="flex gap-3">
                <span className="text-clarity-primary" aria-hidden>
                  1
                </span>
                <span>
                  <strong className="text-clarity-text">Tell us what you&apos;re working on</strong>
                  <br />
                  Your habit, goal, and tough times of day
                </span>
              </li>
              <li className="flex gap-3">
                <span className="text-clarity-primary" aria-hidden>
                  2
                </span>
                <span>
                  <strong className="text-clarity-text">Use tools when cravings hit</strong>
                  <br />
                  Check-ins, pauses, excuse challenges, and a simple plan
                </span>
              </li>
              <li className="flex gap-3">
                <span className="text-clarity-primary" aria-hidden>
                  3
                </span>
                <span>
                  <strong className="text-clarity-text">See progress privately</strong>
                  <br />
                  Logs sync to your Supabase account, not shared with others
                </span>
              </li>
            </ul>
            <p className="mt-6 rounded-xl border border-clarity-warning/30 bg-clarity-warningSoft px-4 py-3 text-sm text-clarity-text">
              This app is support, not emergency care. If you are in crisis,
              contact local emergency services or a trusted hotline.
            </p>
          </section>
        )}

        {step === 'habit' && (
          <section className="card" aria-labelledby="habit-title">
            <p className="section-kicker">Step 1 · Your focus</p>
            <h1 id="habit-title" className="mt-3 text-2xl font-bold sm:text-3xl">
              What are you trying to change?
            </h1>
            <p className="help-text">
              Be specific. “Evening cigarettes after dinner” works better than
              just “smoking.”
            </p>

            <label htmlFor="onboard-habit" className="label-text mt-6">
              Habit or addiction
            </label>
            <input
              id="onboard-habit"
              className="input-field"
              value={primaryHabit}
              onChange={(e) => applyHabitText(e.target.value)}
              placeholder="e.g. late-night doomscrolling, vaping, weekend drinking"
              autoFocus
              aria-required="true"
            />

            <p className="label-text mt-6">Category</p>
            <p className="help-text">
              Must match what you wrote above (e.g. alcohol → Substance, not
              Screens). We auto-select when we can.
            </p>
            {primaryHabit.trim() &&
              suggestedCategory &&
              category === suggestedCategory && (
                <p
                  className="mt-2 rounded-xl border border-clarity-primary/30 bg-clarity-primarySoft px-3 py-2 text-sm text-clarity-text"
                  role="status"
                >
                  Suggested: {categoryLabel(suggestedCategory)} — based on “
                  {primaryHabit.trim()}”
                </p>
              )}
            <ul className="mt-3 grid gap-2 sm:grid-cols-2" role="listbox" aria-label="Habit category">
              {CATEGORIES.map((c) => {
                const selected = category === c.value;
                const mismatch =
                  selected && getCategoryMismatch(primaryHabit, c.value);
                const recommended = suggestedCategory === c.value;
                return (
                  <li key={c.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setCategory(c.value);
                        setError(null);
                      }}
                      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? mismatch
                            ? 'border-clarity-danger bg-clarity-dangerSoft shadow-soft'
                            : 'border-clarity-primary bg-clarity-primarySoft shadow-soft'
                          : recommended
                            ? 'border-clarity-primary/50 bg-clarity-elevated hover:border-clarity-primary/40'
                            : 'border-clarity-border bg-clarity-elevated hover:border-clarity-primary/40'
                      }`}
                    >
                      <span className="text-lg" aria-hidden>
                        {c.emoji}
                      </span>
                      <span className="mt-1 block font-semibold text-clarity-text">
                        {c.label}
                        {recommended && (
                          <span className="ml-2 text-xs font-medium text-clarity-primary">
                            Best match
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-clarity-muted">
                        {c.hint}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {step === 'goal' && (
          <section className="card" aria-labelledby="goal-title">
            <p className="section-kicker">Step 2 · Your why</p>
            <h1 id="goal-title" className="mt-3 text-2xl font-bold sm:text-3xl">
              What does success look like?
            </h1>
            <p className="help-text">
              Write a goal in your own words. Progressive reduction is fine —
              you don&apos;t need to go cold turkey.
            </p>
            <label htmlFor="onboard-goal" className="label-text mt-6">
              Goal statement
            </label>
            <textarea
              id="onboard-goal"
              className="input-field min-h-[120px] resize-y"
              value={goalStatement}
              onChange={(e) => setGoalStatement(e.target.value)}
              placeholder="e.g. Cut scrolling to 30 minutes at night within a month so I can sleep better"
              aria-required="true"
            />
            <div className="card-quiet mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
                Examples
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-clarity-muted">
                <li>“No cigarettes after 8pm this week.”</li>
                <li>“Replace the first drink with a walk on weeknights.”</li>
                <li>“One gaming session max on weekdays.”</li>
              </ul>
            </div>
          </section>
        )}

        {step === 'timing' && (
          <section className="card" aria-labelledby="timing-title">
            <p className="section-kicker">Step 3 · Hard moments</p>
            <h1 id="timing-title" className="mt-3 text-2xl font-bold sm:text-3xl">
              When is it usually hardest?
            </h1>
            <p className="help-text">
              We&apos;ll offer gentle “pause” prompts in these windows so you
              have a second chance before acting on impulse.
            </p>

            <p className="label-text mt-6">Quick presets</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {RISK_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="btn-secondary !min-h-0 !py-2 text-xs"
                  onClick={() => setHighRiskHours(p.hours)}
                >
                  {p.label}
                  <span className="text-clarity-faint">· {p.hint}</span>
                </button>
              ))}
            </div>

            <p className="label-text mt-6">Or tap hours (0–23)</p>
            <div className="mt-2 grid grid-cols-6 gap-1.5 sm:grid-cols-8">
              {Array.from({ length: 24 }, (_, hour) => {
                const on = highRiskHours.includes(hour);
                return (
                  <button
                    key={hour}
                    type="button"
                    onClick={() => toggleHour(hour)}
                    className={`rounded-lg py-2 text-xs font-medium transition ${
                      on
                        ? 'bg-clarity-primary text-clarity-bg'
                        : 'bg-clarity-elevated text-clarity-muted hover:text-clarity-text'
                    }`}
                    aria-pressed={on}
                    aria-label={`Hour ${hour}`}
                  >
                    {hour}
                  </button>
                );
              })}
            </div>

            <label htmlFor="onboard-name" className="label-text mt-8">
              What should we call you?{' '}
              <span className="font-normal text-clarity-faint">(optional)</span>
            </label>
            <input
              id="onboard-name"
              className="input-field"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Friend"
              autoComplete="nickname"
            />
          </section>
        )}

        {step === 'ready' && (
          <section className="card shadow-glow" aria-labelledby="ready-title">
            <p className="section-kicker">You&apos;re set</p>
            <h1 id="ready-title" className="mt-3 text-2xl font-bold sm:text-3xl">
              Here&apos;s your starting plan
            </h1>
            <p className="help-text">
              You can edit any of this later in Settings.
            </p>
            <dl className="mt-6 space-y-4">
              <div className="card-quiet">
                <dt className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
                  Working on
                </dt>
                <dd className="mt-1 text-lg font-semibold text-clarity-text">
                  {primaryHabit.trim() || '—'}
                </dd>
                <dd className="text-sm text-clarity-muted">
                  {CATEGORIES.find((c) => c.value === category)?.label ?? category}
                </dd>
              </div>
              <div className="card-quiet">
                <dt className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
                  Goal
                </dt>
                <dd className="mt-1 text-clarity-text">
                  {goalStatement.trim() || '—'}
                </dd>
              </div>
              <div className="card-quiet">
                <dt className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
                  High-risk hours
                </dt>
                <dd className="mt-1 text-clarity-text">
                  {highRiskHours.length
                    ? [...highRiskHours]
                        .sort((a, b) => a - b)
                        .map((h) => `${h}:00`)
                        .join(', ')
                    : 'None selected'}
                </dd>
              </div>
            </dl>
            <p className="help-text mt-6">
              Next you&apos;ll land on <strong className="text-clarity-text">Today</strong>,
              where the main button is: <em>“I&apos;m feeling an urge.”</em> Use
              that whenever cravings show up.
            </p>
          </section>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft px-4 py-3 text-sm text-clarity-danger" role="alert">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {step !== 'welcome' ? (
            <button type="button" className="btn-ghost" onClick={goBack}>
              Back
            </button>
          ) : (
            <span />
          )}
          {step === 'ready' ? (
            <button type="button" className="btn-primary w-full sm:w-auto" onClick={finish}>
              Enter ClarityOS
            </button>
          ) : (
            <button type="button" className="btn-primary w-full sm:w-auto" onClick={goNext}>
              {step === 'welcome' ? 'Get started' : 'Continue'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

export default Onboarding;
