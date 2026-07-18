'use client';

/**
 * Multimodal Urge Dashboard
 * Captures a 15-second WebRTC audio confessional, posts to /api/intervene
 * for distress analysis + CBT exercise generation.
 *
 * Busy-state rules:
 * - recording/processing disable primary actions
 * - always settle status (success/error/idle) so controls unlock
 * - cancel aborts in-flight recording via AbortController
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { callIntervene, ApiClientError } from '@/lib/api/client';
import {
  CONFESSIONAL_DURATION_MS,
  blobToBase64,
  recordConfessional,
  stopStream,
} from '@/lib/utils/audio';
import { useHabitStore } from '@/store/habit-store';
import { GameHub } from '@/components/game-hub';
import type { CbtExercise, RiskLevel } from '@/types/habit';

export type UrgeDashboardStatus =
  | 'idle'
  | 'recording'
  | 'processing'
  | 'success'
  | 'error';

const RISK_STYLES: Record<RiskLevel, string> = {
  low: 'text-clarity-success border-clarity-success',
  moderate: 'text-clarity-warning border-clarity-warning',
  high: 'text-clarity-danger border-clarity-danger',
  crisis: 'text-white bg-clarity-danger border-clarity-danger',
};

/** Pure error formatter — fully unit-testable without WebRTC. */
export function formatUrgeError(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return fallback;
}

/** Countdown tick helper — pure for coverage. */
export function tickSecondsLeft(seconds: number): number {
  if (seconds <= 0) return 0;
  return seconds - 1;
}

/** Abort-flag helper — pure for coverage. */
export function shouldAbort(flag: boolean): boolean {
  return flag === true;
}

/** Build text context that includes resisted/slipped outcome for the coach. */
export function buildUrgeContextText(
  notes: string,
  resisted: boolean
): string {
  const outcome = resisted
    ? 'Outcome: user is resisting / holding on.'
    : 'Outcome: user already slipped.';
  const trimmed = notes.trim();
  if (trimmed) return `${outcome} Notes: ${trimmed}`;
  return outcome;
}

export interface UrgeDashboardProps {
  /** Override recording duration (tests use short values). */
  durationMs?: number;
  /** Injectable record function for tests. */
  recordFn?: typeof recordConfessional;
  /** Injectable intervene client for tests. */
  interveneFn?: typeof callIntervene;
  /** Optional: open full distract game view after resisting. */
  onOpenDistract?: () => void;
}

export function UrgeDashboard({
  durationMs = CONFESSIONAL_DURATION_MS,
  recordFn = recordConfessional,
  interveneFn = callIntervene,
  onOpenDistract,
}: UrgeDashboardProps) {
  const profile = useHabitStore((s) => s.profile);
  const addLog = useHabitStore((s) => s.addLog);

  const [status, setStatus] = useState<UrgeDashboardStatus>('idle');
  const [intensity, setIntensity] = useState(5);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [riskLevel, setRiskLevel] = useState<RiskLevel | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [exercise, setExercise] = useState<CbtExercise | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resisted, setResisted] = useState(true);
  const [showDistractGame, setShowDistractGame] = useState(false);

  const abortRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const recordAbortRef = useRef<AbortController | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    abortRef.current = false;
    return () => {
      abortRef.current = true;
      clearTimer();
      stopStream(liveStreamRef.current);
      recordAbortRef.current?.abort();
    };
  }, [clearTimer]);

  const resetResults = useCallback(() => {
    setErrorMessage(null);
    setRiskLevel(null);
    setSummary(null);
    setExercise(null);
    setShowDistractGame(false);
  }, []);

  const cancelRecording = useCallback(() => {
    recordAbortRef.current?.abort();
    clearTimer();
    setSecondsLeft(0);
    setStatus('idle');
    setErrorMessage(null);
  }, [clearTimer]);

  const startNewCheckIn = useCallback(() => {
    recordAbortRef.current?.abort();
    clearTimer();
    resetResults();
    setSecondsLeft(0);
    setStatus('idle');
  }, [clearTimer, resetResults]);

  const startRecording = useCallback(async () => {
    resetResults();
    setStatus('recording');
    setSecondsLeft(Math.ceil(durationMs / 1000));

    // Fresh abort controller for this take
    recordAbortRef.current?.abort();
    const controller = new AbortController();
    recordAbortRef.current = controller;

    clearTimer();
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        const next = tickSecondsLeft(s);
        return next;
      });
    }, 1000);

    try {
      const result = await recordFn({
        durationMs,
        signal: controller.signal,
      });
      clearTimer();
      setSecondsLeft(0);

      if (shouldAbort(abortRef.current) || controller.signal.aborted) {
        setStatus('idle');
        return;
      }

      // Empty capture still unlocks UI and continues without audio if needed
      setStatus('processing');

      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      if (result.blob.size > 0) {
        audioBase64 = await blobToBase64(result.blob);
        audioMimeType = result.mimeType;
      }

      if (shouldAbort(abortRef.current) || controller.signal.aborted) {
        setStatus('idle');
        return;
      }

      const response = await interveneFn({
        mode: 'urge_analysis',
        text: buildUrgeContextText(notes, resisted),
        intensity,
        resisted,
        audioBase64,
        audioMimeType,
        profile: profile ?? undefined,
      });

      if (shouldAbort(abortRef.current) || controller.signal.aborted) {
        setStatus('idle');
        return;
      }

      if (response.mode !== 'urge_analysis') {
        throw new Error('Unexpected response mode');
      }

      setRiskLevel(response.riskLevel);
      setSummary(response.summary);
      setExercise(response.cbtExercise);
      setStatus('success');

      addLog({
        intensity,
        notes: notes.trim() || undefined,
        hasAudio: Boolean(audioBase64),
        riskLevel: response.riskLevel,
        cbtExercise: response.cbtExercise,
        resisted,
      });
    } catch (err) {
      clearTimer();
      setSecondsLeft(0);
      if (shouldAbort(abortRef.current)) return;
      // User cancelled — return to idle quietly
      if (err instanceof Error && /cancel/i.test(err.message)) {
        setStatus('idle');
        setErrorMessage(null);
        return;
      }
      setErrorMessage(formatUrgeError(err, 'Recording or analysis failed'));
      setStatus('error');
    } finally {
      clearTimer();
      // Safety: never leave "recording" if we somehow exit without a terminal status
      setStatus((prev) => (prev === 'recording' ? 'idle' : prev));
    }
  }, [
    addLog,
    clearTimer,
    durationMs,
    intensity,
    interveneFn,
    notes,
    profile,
    recordFn,
    resetResults,
    resisted,
  ]);

  const logWithoutAudio = useCallback(async () => {
    resetResults();
    setStatus('processing');
    try {
      const response = await interveneFn({
        mode: 'urge_analysis',
        text: buildUrgeContextText(notes, resisted),
        intensity,
        resisted,
        profile: profile ?? undefined,
      });

      if (response.mode !== 'urge_analysis') {
        throw new Error('Unexpected response mode');
      }

      setRiskLevel(response.riskLevel);
      setSummary(response.summary);
      setExercise(response.cbtExercise);
      setStatus('success');

      addLog({
        intensity,
        notes: notes.trim() || undefined,
        hasAudio: false,
        riskLevel: response.riskLevel,
        cbtExercise: response.cbtExercise,
        resisted,
      });
    } catch (err) {
      setErrorMessage(formatUrgeError(err, 'Analysis failed'));
      setStatus('error');
    }
  }, [addLog, intensity, interveneFn, notes, profile, resetResults, resisted]);

  const isBusy = status === 'recording' || status === 'processing';

  return (
    <section className="card space-y-6" aria-labelledby="urge-dashboard-heading">
      <div>
        <h2 id="urge-dashboard-heading" className="sr-only">
          Urge check-in
        </h2>
        <ol className="flex flex-wrap gap-2 text-xs text-clarity-faint">
          <li className="rounded-full bg-clarity-elevated px-3 py-1">1. Rate intensity</li>
          <li className="rounded-full bg-clarity-elevated px-3 py-1">2. Optional note / voice</li>
          <li className="rounded-full bg-clarity-elevated px-3 py-1">3. Get support</li>
        </ol>
      </div>

      <div>
        <label htmlFor="urge-intensity" className="label-text">
          How strong is the urge right now?{' '}
          <span className="text-clarity-primary">{intensity}/10</span>
        </label>
        <input
          id="urge-intensity"
          type="range"
          min={1}
          max={10}
          value={intensity}
          disabled={isBusy}
          onChange={(e) => setIntensity(Number(e.target.value))}
          className="mt-3 w-full accent-clarity-primary"
          aria-valuemin={1}
          aria-valuemax={10}
          aria-valuenow={intensity}
          aria-label="Urge intensity from 1 to 10"
        />
        <div className="mt-1 flex justify-between text-xs text-clarity-faint">
          <span>Mild</span>
          <span>Intense</span>
        </div>
      </div>

      <div>
        <label htmlFor="urge-notes" className="label-text">
          What triggered it?{' '}
          <span className="font-normal text-clarity-faint">(optional)</span>
        </label>
        <textarea
          id="urge-notes"
          value={notes}
          disabled={isBusy}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="input-field"
          placeholder="Stress, boredom, a place, a person…"
          aria-label="Optional notes about your urge"
        />
      </div>

      <fieldset>
        <legend className="label-text">Outcome so far</legend>
        <p className="help-text">
          This changes the coaching you get — slip support is different from resist support.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label
            className={`cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${
              resisted
                ? 'border-clarity-success bg-clarity-successSoft text-clarity-text'
                : 'border-clarity-border bg-clarity-elevated text-clarity-muted'
            } ${isBusy ? 'pointer-events-none opacity-50' : ''}`}
          >
            <input
              type="radio"
              name="resisted"
              className="sr-only"
              checked={resisted}
              disabled={isBusy}
              onChange={() => setResisted(true)}
            />
            I resisted / holding on
          </label>
          <label
            className={`cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${
              !resisted
                ? 'border-clarity-danger bg-clarity-dangerSoft text-clarity-text'
                : 'border-clarity-border bg-clarity-elevated text-clarity-muted'
            } ${isBusy ? 'pointer-events-none opacity-50' : ''}`}
          >
            <input
              type="radio"
              name="resisted"
              className="sr-only"
              checked={!resisted}
              disabled={isBusy}
              onChange={() => setResisted(false)}
            />
            I slipped
          </label>
        </div>
      </fieldset>

      {status === 'recording' && (
        <div
          className="rounded-2xl border border-clarity-primary/40 bg-clarity-primarySoft px-4 py-4 text-center"
          role="status"
          aria-live="polite"
        >
          <p className="text-3xl font-bold text-clarity-primary">{secondsLeft}s</p>
          <p className="mt-1 text-sm text-clarity-muted">
            Recording… speak freely. We&apos;ll analyze when this hits zero.
          </p>
          <button
            type="button"
            className="btn-secondary mt-3 !py-2 text-xs"
            onClick={cancelRecording}
            aria-label="Cancel recording"
          >
            Cancel recording
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={logWithoutAudio}
          disabled={isBusy}
          className="btn-primary flex-1"
          aria-label="Log urge without audio"
        >
          {status === 'processing'
            ? 'Getting support…'
            : 'Log check-in & get support'}
        </button>
        <button
          type="button"
          onClick={startRecording}
          disabled={isBusy}
          className="btn-secondary flex-1"
          aria-label={
            status === 'recording'
              ? `Recording, ${secondsLeft} seconds left`
              : 'Start 15 second audio confessional'
          }
        >
          {status === 'recording'
            ? `Recording… ${secondsLeft}s`
            : 'Add 15s voice note'}
        </button>
      </div>
      <p className="text-xs text-clarity-faint">
        Voice notes go only through our secure server. Prefer privacy? Use log
        without audio. If recording freezes, hit Cancel.
      </p>

      {status === 'processing' && (
        <p className="text-sm text-clarity-primary" role="status" aria-live="polite">
          Analyzing with secure AI coach
          {resisted ? ' for holding on' : ' for after a slip'}…
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft p-4 text-sm text-clarity-danger"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn-secondary !py-2 text-xs"
            onClick={startNewCheckIn}
          >
            Try again
          </button>
        </div>
      )}

      {status === 'success' && riskLevel && (
        <div
          className="space-y-3 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${RISK_STYLES[riskLevel]}`}
              aria-label={`Risk level: ${riskLevel}`}
            >
              Risk: {riskLevel}
            </p>
            <p className="text-xs font-medium text-clarity-muted">
              {resisted ? 'Coaching for: holding on' : 'Coaching for: after a slip'}
            </p>
          </div>
          {summary && <p className="text-clarity-text leading-relaxed">{summary}</p>}
          {exercise && (
            <article
              className="rounded-xl border border-clarity-primary/30 bg-clarity-primarySoft p-4"
              aria-label="Suggested CBT exercise"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-clarity-primary">
                Try this now
              </p>
              <h3 className="mt-1 font-semibold text-clarity-text">{exercise.title}</h3>
              <p className="mt-1 text-sm text-clarity-muted">
                {exercise.technique} · ~{exercise.durationMinutes} min
              </p>
              <p className="mt-2 text-sm leading-relaxed text-clarity-text">
                {exercise.instructions}
              </p>
            </article>
          )}
          {riskLevel === 'crisis' && (
            <p className="font-semibold text-clarity-danger" role="alert">
              If you are in immediate danger, contact local emergency services or
              a crisis hotline now. You are not alone.
            </p>
          )}

          {resisted && (
            <div className="rounded-xl border border-clarity-primary/30 bg-clarity-primarySoft p-3">
              <p className="text-sm text-clarity-text">
                Still riding the urge? A short game (tic-tac-toe, memory, or
                sequence) can occupy your mind while it passes.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-primary !py-2 text-sm"
                  onClick={() => setShowDistractGame(true)}
                  aria-label="Play a distraction game"
                >
                  Play a short game
                </button>
                {onOpenDistract && (
                  <button
                    type="button"
                    className="btn-secondary !py-2 text-sm"
                    onClick={onOpenDistract}
                  >
                    Open game screen
                  </button>
                )}
              </div>
            </div>
          )}

          {showDistractGame && resisted && (
            <div className="rounded-2xl border border-clarity-borderSoft bg-clarity-bg p-3">
              <GameHub compact />
            </div>
          )}

          <button
            type="button"
            className="btn-secondary w-full sm:w-auto"
            onClick={startNewCheckIn}
            aria-label="Start a new check-in"
          >
            New check-in
          </button>
        </div>
      )}
    </section>
  );
}

export default UrgeDashboard;
