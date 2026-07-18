'use client';

/**
 * Generative Friction UI — AI middleware interceptor for high-risk windows.
 * Renders customized cognitive speedbumps to disrupt impulsive loops.
 */

import { useCallback, useEffect, useState } from 'react';
import { callIntervene, ApiClientError } from '@/lib/api/client';
import { useHabitStore } from '@/store/habit-store';
import { GameHub } from '@/components/game-hub';
import type { FrictionPayload } from '@/types/habit';

export interface GenerativeFrictionProps {
  /** Force-show even outside high-risk hours (tests / manual trigger). */
  forceShow?: boolean;
  /** Injectable hour for tests (0–23). */
  hourOverride?: number;
  interveneFn?: typeof callIntervene;
  /** Called when user completes the delay and continues. */
  onContinue?: () => void;
  /** Called when user chooses an alternative action. */
  onAlternative?: (action: string) => void;
  /** Open full-screen distract game (optional). */
  onOpenDistract?: () => void;
}

/**
 * Pure helper: is the current hour inside the user's high-risk windows?
 */
export function isHighRiskHour(
  hour: number,
  highRiskHours: number[] | undefined
): boolean {
  if (!highRiskHours || highRiskHours.length === 0) return false;
  return highRiskHours.includes(hour);
}

/** Normalize friction load errors for UI — pure for full test coverage. */
export function formatFrictionError(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Could not load friction prompt';
}

export function resolveHour(hourOverride?: number): number {
  if (typeof hourOverride === 'number') return hourOverride;
  return new Date().getHours();
}

export function buildFrictionContext(
  profile: { primaryHabit?: string } | null | undefined
): string {
  if (profile && profile.primaryHabit) {
    return `High-risk window for habit: ${profile.primaryHabit}`;
  }
  return 'High-risk window check-in';
}



export function GenerativeFriction(props: GenerativeFrictionProps) {
  const forceShow = props.forceShow === true;
  const hourOverride = props.hourOverride;
  const interveneFn = props.interveneFn ? props.interveneFn : callIntervene;
  const onContinue = props.onContinue;
  const onAlternative = props.onAlternative;
  const onOpenDistract = props.onOpenDistract;

  const profile = useHabitStore((s) => s.profile);
  const lastFriction = useHabitStore((s) => s.lastFriction);
  const setLastFriction = useHabitStore((s) => s.setLastFriction);

  const currentHour = resolveHour(hourOverride);
  const highRisk = profile ? profile.highRiskHours : undefined;
  const inWindow = isHighRiskHour(currentHour, highRisk);
  const shouldIntercept = forceShow || inWindow;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [friction, setFriction] = useState<FrictionPayload | null>(lastFriction);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [showGame, setShowGame] = useState(false);

  const loadFriction = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await interveneFn({
        mode: 'friction',
        currentHour,
        text: buildFrictionContext(profile),
        profile: profile ?? undefined,
      });
      if (response.mode !== 'friction') {
        throw new Error('Unexpected response mode');
      }
      setFriction(response.friction);
      setLastFriction(response.friction);
      setSecondsLeft(response.friction.delaySeconds);
      setUnlocked(false);
    } catch (err) {
      setError(formatFrictionError(err));
    } finally {
      setLoading(false);
    }
  }, [currentHour, interveneFn, profile, setLastFriction]);

  useEffect(() => {
    if (shouldIntercept && !friction && !loading && !error) {
      void loadFriction();
    }
  }, [shouldIntercept, friction, loading, error, loadFriction]);

  // Countdown timer for cognitive delay
  useEffect(() => {
    if (!friction || unlocked || secondsLeft <= 0) {
      if (friction && secondsLeft <= 0 && !unlocked) {
        setUnlocked(true);
      }
      return;
    }
    const id = setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [friction, secondsLeft, unlocked]);

  if (!shouldIntercept) {
    return null;
  }

  return (
    <aside
      className="card border-clarity-warning/50 shadow-glow"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friction-heading"
      aria-describedby="friction-description"
    >
      <p className="section-kicker text-clarity-warning">Pause moment</p>
      <p className="mt-1 text-sm text-clarity-muted">
        Slow down before the next impulse. You only need a minute.
      </p>

      {loading && (
        <p className="mt-4 text-clarity-primary" role="status" aria-live="polite">
          Preparing your pause…
        </p>
      )}

      {error && (
        <div className="mt-4 space-y-3" role="alert">
          <p className="text-clarity-danger">{error}</p>
          <button
            type="button"
            onClick={() => void loadFriction()}
            className="btn-secondary"
            aria-label="Retry loading friction prompt"
          >
            Try again
          </button>
        </div>
      )}

      {friction && !loading && (
        <div className="mt-5 space-y-4">
          <h2
            id="friction-heading"
            className="text-2xl font-bold tracking-tight text-clarity-text"
          >
            {friction.headline}
          </h2>
          <p id="friction-description" className="leading-relaxed text-clarity-muted">
            {friction.reflectionPrompt}
          </p>
          <blockquote className="rounded-xl border-l-4 border-clarity-primary bg-clarity-primarySoft py-3 pl-4 pr-3 text-clarity-text">
            {friction.valuesReminder}
          </blockquote>

          {!unlocked ? (
            <div className="rounded-2xl border border-clarity-warning/40 bg-clarity-warningSoft px-4 py-4 text-center">
              <p
                className="text-3xl font-bold text-clarity-warning"
                role="timer"
                aria-live="polite"
                aria-label={`Please wait ${secondsLeft} seconds before continuing`}
              >
                {secondsLeft}s
              </p>
              <p className="mt-1 text-sm text-clarity-muted">
                Breathe. The urge usually peaks and falls.
              </p>
            </div>
          ) : (
            <p className="rounded-xl bg-clarity-successSoft px-4 py-3 text-sm text-clarity-success" role="status">
              You created space. Pick what helps next — a short game can ride out the rest of the wave.
            </p>
          )}

          {unlocked && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={() => {
                  setShowGame(true);
                  setAcknowledged(true);
                }}
                aria-label="Play a quick distraction game"
              >
                Play a short game
              </button>
              {onOpenDistract && (
                <button
                  type="button"
                  className="btn-secondary flex-1"
                  onClick={() => {
                    setAcknowledged(true);
                    onOpenDistract();
                  }}
                >
                  Open full game screen
                </button>
              )}
            </div>
          )}

          {showGame && unlocked && (
            <div className="rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4">
              <GameHub compact />
            </div>
          )}

          <ul className="space-y-2" aria-label="Alternative actions">
            {friction.alternativeActions.map((action) => (
              <li key={action}>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    setAcknowledged(true);
                    onAlternative?.(action);
                  }}
                  className="btn-secondary w-full !justify-start text-left disabled:opacity-40"
                  aria-label={`Choose alternative: ${action}`}
                >
                  {action}
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={!unlocked}
            onClick={() => {
              setAcknowledged(true);
              onContinue?.();
            }}
            className="btn-ghost w-full text-clarity-faint disabled:opacity-40"
            aria-label="Continue after reflection delay"
          >
            Continue after reflection
          </button>

          {acknowledged && (
            <p className="text-sm text-clarity-success" role="status">
              Choice noted. Be kind to yourself.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

export default GenerativeFriction;
