'use client';

/**
 * App shell:
 * 1. Supabase must be configured (no LocalStorage habit mode)
 * 2. Require login/signup
 * 3. Hydrate habit data from Supabase
 * 4. Onboarding if no habit
 * 5. Main app
 */

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useHabitStore } from '@/store/habit-store';
import { Onboarding, isOnboardingComplete } from '@/components/onboarding';
import { HomeDashboard, type AppView } from '@/components/home-dashboard';
import { UrgeDashboard } from '@/components/urge-dashboard';
import { GenerativeFriction } from '@/components/generative-friction';
import { ExcuseVectoring } from '@/components/excuse-vectoring';
import { ContractGuardrails } from '@/components/contract-guardrails';
import { ProfileSetup } from '@/components/profile-setup';
import { GameHub } from '@/components/game-hub';
import { AuthForm } from '@/components/auth-form';
import { PwaRegister } from '@/components/pwa-register';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  getCurrentSession,
  signOut,
  subscribeToAuth,
} from '@/lib/supabase/auth';

const NAV: { id: AppView; label: string; short: string }[] = [
  { id: 'home', label: 'Today', short: 'Today' },
  { id: 'checkin', label: 'Check-in', short: 'Urge' },
  { id: 'pause', label: 'Pause', short: 'Pause' },
  { id: 'distract', label: 'Game', short: 'Game' },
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
  distract: {
    title: 'Distract & wait',
    blurb:
      'Three short offline games — tic-tac-toe, memory match, and sequence memory. One round to ride out a craving wave, not chase a high score.',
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
    blurb:
      'Update your habit and goal. Profile and logs are stored in your Supabase account — not in LocalStorage.',
  },
};

function SetupRequired() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-clarity-bg px-4 text-clarity-text">
      <div className="card max-w-md text-center">
        <p className="section-kicker">ClarityOS</p>
        <h1 className="mt-2 text-xl font-bold tracking-tight">
          Supabase setup required
        </h1>
        <p className="help-text mt-3 text-left">
          User data is stored only in Supabase. Add these to{' '}
          <code className="text-clarity-text">.env</code> (or{' '}
          <code className="text-clarity-text">.env.local</code>), then restart{' '}
          <code className="text-clarity-text">npm run dev</code>:
        </p>
        <ul className="mt-3 list-inside list-disc text-left text-sm text-clarity-muted">
          <li>
            <code className="text-clarity-text">NEXT_PUBLIC_SUPABASE_URL</code>
          </li>
          <li>
            <code className="text-clarity-text">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{' '}
            or{' '}
            <code className="text-clarity-text">
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            </code>
          </li>
        </ul>
        <p className="help-text mt-3 text-left">
          Run <code className="text-clarity-text">supabase/schema.sql</code> in
          the Supabase SQL editor so profiles and urge_logs tables exist.
        </p>
      </div>
    </div>
  );
}

export function AppShell() {
  const hydrate = useHabitStore((s) => s.hydrate);
  const isHydrated = useHabitStore((s) => s.isHydrated);
  const profile = useHabitStore((s) => s.profile);
  const clearSessionState = useHabitStore((s) => s.clearSessionState);
  const [view, setView] = useState<AppView>('home');

  const [supabaseReady, setSupabaseReady] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const ok = isSupabaseConfigured();
    setConfigured(ok);
    setSupabaseReady(true);

    if (!ok) {
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      const s = await getCurrentSession();
      if (!cancelled) {
        setSession(s);
        setAuthReady(true);
      }
    })();

    const unsub = subscribeToAuth((s) => {
      setSession(s);
      setAuthReady(true);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  // Load habit data only when logged in
  useEffect(() => {
    if (!authReady || !configured || !session) return;
    hydrate();
  }, [authReady, configured, session, hydrate]);

  const handleAuthSuccess = useCallback(() => {
    void getCurrentSession().then((s) => {
      setSession(s);
      useHabitStore.setState({ isHydrated: false });
      hydrate();
    });
  }, [hydrate]);

  const handleSignOut = useCallback(async () => {
    await signOut();
    clearSessionState();
    setSession(null);
    setView('home');
  }, [clearSessionState]);

  if (!supabaseReady || !authReady) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-clarity-bg text-clarity-text"
        role="status"
        aria-live="polite"
      >
        <div className="text-center">
          <p className="section-kicker">ClarityOS</p>
          <p className="mt-3 text-clarity-muted">Checking your session…</p>
        </div>
      </div>
    );
  }

  if (!configured) {
    return (
      <>
        <PwaRegister />
        <SetupRequired />
      </>
    );
  }

  if (!session) {
    return (
      <>
        <PwaRegister />
        <AuthForm onSuccess={handleAuthSuccess} />
      </>
    );
  }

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

  if (!isOnboardingComplete(profile)) {
    return (
      <>
        <PwaRegister />
        <Onboarding />
      </>
    );
  }

  const meta = view !== 'home' ? VIEW_META[view] : null;
  const email = session.user?.email;

  return (
    <div className="flex min-h-screen flex-col bg-clarity-bg text-clarity-text">
      <PwaRegister />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-clarity-primary focus:px-4 focus:py-2 focus:text-clarity-bg"
      >
        Skip to main content
      </a>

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
          <div className="flex shrink-0 items-center gap-2">
            {email && (
              <span className="hidden max-w-[140px] truncate text-xs text-clarity-faint sm:inline">
                {email}
              </span>
            )}
            <button
              type="button"
              className="btn-ghost !min-h-0 !px-3 !py-2 text-xs"
              onClick={() => setView('settings')}
              aria-label="Open settings"
            >
              Settings
            </button>
          </div>
        </div>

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
        {view === 'checkin' && (
          <UrgeDashboard onOpenDistract={() => setView('distract')} />
        )}
        {view === 'pause' && (
          <GenerativeFriction
            forceShow
            onContinue={() => setView('home')}
            onAlternative={() => setView('home')}
            onOpenDistract={() => setView('distract')}
          />
        )}
        {view === 'distract' && <GameHub />}
        {view === 'excuses' && <ExcuseVectoring />}
        {view === 'plan' && <ContractGuardrails />}
        {view === 'settings' && (
          <ProfileSetup
            accountEmail={email ?? null}
            onSignOut={handleSignOut}
          />
        )}
      </main>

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
        Privacy-first · Data synced to your Supabase account · Not a substitute
        for professional care
      </footer>
    </div>
  );
}

export default AppShell;
