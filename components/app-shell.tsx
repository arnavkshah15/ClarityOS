'use client';

/**
 * App shell with gated onboarding and plain-language navigation.
 *
 * Flow:
 * 1. Hydrate store from LocalStorage
 * 2. If no habit set → full-screen Onboarding wizard
 * 3. Else → Today home + tools (check-in, pause, excuses, plan, settings)
 */

import { useEffect, useState } from 'react';
import { useHabitStore } from '@/store/habit-store';
import { Onboarding, isOnboardingComplete } from '@/components/onboarding';
import { HomeDashboard, type AppView } from '@/components/home-dashboard';
import { UrgeDashboard } from '@/components/urge-dashboard';
import { GenerativeFriction } from '@/components/generative-friction';
import { ExcuseVectoring } from '@/components/excuse-vectoring';
import { ContractGuardrails } from '@/components/contract-guardrails';
import { ProfileSetup } from '@/components/profile-setup';
import { PwaRegister } from '@/components/pwa-register';

const NAV: { id: AppView; label: string; short: string }[] = [
  { id: 'home', label: 'Today', short: 'Today' },
  { id: 'checkin', label: 'Check-in', short: 'Urge' },
  { id: 'pause', label: 'Pause', short: 'Pause' },
  { id: 'excuses', label: 'Excuses', short: 'Excuses' },
  { id: 'plan', label: 'Plan', short: 'Plan' },
  { id: 'settings', label: 'Settings', short: 'You' },
];

const VIEW_META: Record<
  Exclude<AppView, 'home'>,
  { title: string; blurb: string }
> = {
  checkin: {
    title: 'Urge check-in',
    blurb:
      'Capture how strong the craving is. Optionally record a short private voice note. We’ll suggest a quick exercise.',
  },
  pause: {
    title: 'Pause moment',
    blurb:
      'A cognitive speedbump for high-risk windows. Sit with the prompt before you act.',
  },
  excuses: {
    title: 'Challenge excuses',
    blurb:
      'Write the bargain your mind is making. We’ll name thinking traps and offer kinder reframes.',
  },
  plan: {
    title: 'My recovery plan',
    blurb:
      'Check that your goal still fits a realistic tiered reduction path, and tighten your guardrails.',
  },
  settings: {
    title: 'Settings',
    blurb: 'Update your habit, goal, and high-risk hours. Everything stays on this device.',
  },
};

export function AppShell() {
  const hydrate = useHabitStore((s) => s.hydrate);
  const isHydrated = useHabitStore((s) => s.isHydrated);
  const profile = useHabitStore((s) => s.profile);
  const [view, setView] = useState<AppView>('home');

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!isHydrated) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-clarity-bg text-clarity-text"
        role="status"
        aria-live="polite"
      >
        <div className="text-center">
          <p className="section-kicker">ClarityOS</p>
          <p className="mt-3 text-clarity-muted">Loading your private data…</p>
        </div>
      </div>
    );
  }

  // Gate: no main app until habit is defined
  if (!isOnboardingComplete(profile)) {
    return (
      <>
        <PwaRegister />
        <Onboarding />
      </>
    );
  }

  const meta = view !== 'home' ? VIEW_META[view] : null;

  return (
    <div className="flex min-h-screen flex-col bg-clarity-bg text-clarity-text">
      <PwaRegister />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-clarity-primary focus:px-4 focus:py-2 focus:text-clarity-bg"
      >
        Skip to main content
      </a>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-clarity-borderSoft/80 bg-clarity-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-shell items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="section-kicker">ClarityOS</p>
            <p className="truncate text-sm text-clarity-muted">
              Working on{' '}
              <span className="font-medium text-clarity-text">
                {profile!.primaryHabit}
              </span>
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost !min-h-0 shrink-0 !px-3 !py-2 text-xs"
            onClick={() => setView('settings')}
            aria-label="Open settings"
          >
            Settings
          </button>
        </div>

        {/* Desktop / tablet nav */}
        <nav
          className="mx-auto hidden max-w-shell gap-1 overflow-x-auto px-4 pb-3 sm:flex"
          aria-label="Primary"
        >
          {NAV.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`min-h-touch whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-clarity-focus ${
                  active
                    ? 'bg-clarity-primary text-clarity-bg shadow-soft'
                    : 'text-clarity-muted hover:bg-clarity-elevated hover:text-clarity-text'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-shell flex-1 px-4 py-6 pb-28 sm:pb-10"
        tabIndex={-1}
      >
        {view !== 'home' && meta && (
          <div className="mb-5">
            <button
              type="button"
              className="btn-ghost !min-h-0 !px-0 !py-1 text-sm text-clarity-primary"
              onClick={() => setView('home')}
            >
              ← Back to Today
            </button>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">{meta.title}</h1>
            <p className="help-text max-w-prose">{meta.blurb}</p>
          </div>
        )}

        {view === 'home' && <HomeDashboard onNavigate={setView} />}
        {view === 'checkin' && <UrgeDashboard />}
        {view === 'pause' && (
          <GenerativeFriction
            forceShow
            onContinue={() => setView('home')}
            onAlternative={() => setView('home')}
          />
        )}
        {view === 'excuses' && <ExcuseVectoring />}
        {view === 'plan' && <ContractGuardrails />}
        {view === 'settings' && <ProfileSetup />}
      </main>

      {/* Mobile bottom nav */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-20 border-t border-clarity-borderSoft bg-clarity-surface/95 backdrop-blur-md sm:hidden"
        aria-label="Mobile primary"
      >
        <ul className="mx-auto flex max-w-shell items-stretch justify-between px-1 py-1">
          {NAV.map((item) => {
            const active = view === item.id;
            return (
              <li key={item.id} className="flex-1">
                <button
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[10px] font-medium transition ${
                    active
                      ? 'text-clarity-primary'
                      : 'text-clarity-faint hover:text-clarity-muted'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span
                    className={`h-1 w-1 rounded-full ${
                      active ? 'bg-clarity-primary' : 'bg-transparent'
                    }`}
                    aria-hidden
                  />
                  {item.short}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <footer className="hidden border-t border-clarity-borderSoft py-5 text-center text-xs text-clarity-faint sm:block">
        Privacy-first · Data stays in your browser · Not a substitute for professional care
      </footer>
    </div>
  );
}

export default AppShell;
