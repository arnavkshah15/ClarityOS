'use client';

/**
 * Settings editor for an already-onboarded profile.
 * First-run setup lives in Onboarding; this is for edits later.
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

const CATEGORIES: { value: HabitCategory; label: string }[] = [
  { value: 'substance', label: 'Substance' },
  { value: 'digital', label: 'Digital / screen' },
  { value: 'behavioral', label: 'Behavioral' },
  { value: 'food', label: 'Food-related' },
  { value: 'other', label: 'Other' },
];

export interface ProfileSetupProps {
  accountEmail?: string | null;
  onSignOut?: () => void | Promise<void>;
}

export function ProfileSetup({
  accountEmail = null,
  onSignOut,
}: ProfileSetupProps = {}) {
  const profile = useHabitStore((s) => s.profile);
  const setProfile = useHabitStore((s) => s.setProfile);
  const resetAll = useHabitStore((s) => s.resetAll);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [primaryHabit, setPrimaryHabit] = useState(profile?.primaryHabit ?? '');
  const [category, setCategory] = useState<HabitCategory>(
    profile?.category ?? 'other'
  );
  const [goalStatement, setGoalStatement] = useState(
    profile?.goalStatement ?? ''
  );
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestedCategory = useMemo(
    () => suggestCategoryFromHabit(primaryHabit),
    [primaryHabit]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryHabit.trim()) return;
    const mismatch = getCategoryMismatch(primaryHabit, category);
    if (mismatch) {
      setError(mismatch.message);
      setSaved(false);
      return;
    }
    setError(null);
    setProfile({
      id: profile?.id ?? createId('user'),
      displayName: displayName.trim() || 'Friend',
      primaryHabit: primaryHabit.trim(),
      category,
      goalStatement: goalStatement.trim(),
      highRiskHours: profile?.highRiskHours ?? [20, 21, 22],
      currentTier: (profile?.currentTier ?? 1) as ReductionTier,
      startedAt: profile?.startedAt ?? new Date().toISOString(),
      preferredSupport: profile?.preferredSupport ?? 'CBT',
    });
    setSaved(true);
  };

  return (
    <div className="space-y-6">
      {(accountEmail || onSignOut) && (
        <section className="card" aria-labelledby="account-heading">
          <h2 id="account-heading" className="text-lg font-semibold">
            Account
          </h2>
          {accountEmail && (
            <p className="help-text mt-1">
              Signed in as{' '}
              <span className="font-medium text-clarity-text">{accountEmail}</span>
            </p>
          )}
          {onSignOut && (
            <button
              type="button"
              className="btn-secondary mt-4"
              onClick={() => void onSignOut()}
              aria-label="Log out"
            >
              Log out
            </button>
          )}
        </section>
      )}

      <section className="card" aria-labelledby="profile-setup-heading">
        <h2 id="profile-setup-heading" className="sr-only">
          Settings
        </h2>
        <p className="help-text">
          Profile and logs sync to your Supabase account (private to you via
          RLS). Category must match the habit you name.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="display-name" className="label-text">
              Display name
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => {
                setSaved(false);
                setDisplayName(e.target.value);
              }}
              className="input-field"
              autoComplete="nickname"
              aria-label="Display name"
            />
          </div>

          <div>
            <label htmlFor="primary-habit" className="label-text">
              Habit you want to change
            </label>
            <input
              id="primary-habit"
              type="text"
              value={primaryHabit}
              onChange={(e) => {
                setSaved(false);
                setError(null);
                const text = e.target.value;
                setPrimaryHabit(text);
                const suggested = suggestCategoryFromHabit(text);
                if (suggested) setCategory(suggested);
              }}
              className="input-field"
              placeholder="e.g. evening smoking, doomscrolling"
              aria-label="Primary habit to change"
              required
            />
          </div>

          <div>
            <label htmlFor="habit-category" className="label-text">
              Category
            </label>
            <p className="help-text !mt-0 mb-1">
              Must match the habit (alcohol → Substance, not Screens).
            </p>
            <select
              id="habit-category"
              value={category}
              onChange={(e) => {
                setSaved(false);
                setError(null);
                setCategory(e.target.value as HabitCategory);
              }}
              className="input-field"
              aria-label="Habit category"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                  {suggestedCategory === c.value ? ' (best match)' : ''}
                </option>
              ))}
            </select>
            {suggestedCategory && category === suggestedCategory && (
              <p className="mt-1 text-xs text-clarity-muted">
                Matched to {categoryLabel(suggestedCategory)} from your habit
                text.
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft px-3 py-2 text-sm text-clarity-danger"
            >
              {error}
            </p>
          )}

          <div>
            <label htmlFor="profile-goal" className="label-text">
              Goal statement
            </label>
            <textarea
              id="profile-goal"
              value={goalStatement}
              onChange={(e) => {
                setSaved(false);
                setGoalStatement(e.target.value);
              }}
              rows={3}
              className="input-field"
              aria-label="Goal statement"
            />
          </div>

          {profile?.highRiskHours && profile.highRiskHours.length > 0 && (
            <div className="card-quiet text-sm text-clarity-muted">
              <p className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
                High-risk hours
              </p>
              <p className="mt-1 text-clarity-text">
                {[...profile.highRiskHours]
                  .sort((a, b) => a - b)
                  .map((h) => `${h}:00`)
                  .join(', ')}
              </p>
              <p className="mt-1 text-xs">
                To change these, reset setup (below) or re-run onboarding later
                in a future update.
              </p>
            </div>
          )}

          <button type="submit" className="btn-primary" aria-label="Save profile">
            Save changes
          </button>

          {saved && (
            <p className="text-sm text-clarity-success" role="status">
              Saved to your account.
            </p>
          )}
        </form>
      </section>

      <section className="card border-clarity-danger/20">
        <h3 className="font-semibold text-clarity-text">Start over</h3>
        <p className="help-text">
          Deletes your profile and urge logs from Supabase and returns you to
          setup.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            className="btn-secondary mt-4 border-clarity-danger/40 text-clarity-danger"
            onClick={() => setConfirmReset(true)}
          >
            Reset all data
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary bg-clarity-danger hover:bg-clarity-danger"
              onClick={() => {
                resetAll();
                setConfirmReset(false);
              }}
            >
              Yes, erase everything
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export default ProfileSetup;
