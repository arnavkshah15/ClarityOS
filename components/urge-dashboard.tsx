'use client';

/**
 * Multimodal Urge Dashboard
 * Captures a 15-second WebRTC audio confessional, posts to /api/intervene
 * for distress analysis + CBT exercise generation.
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


export interface UrgeDashboardProps {
  /** Override recording duration (tests use short values). */
  durationMs?: number;
  /** Injectable record function for tests. */
  recordFn?: typeof recordConfessional;
  /** Injectable intervene client for tests. */
  interveneFn?: typeof callIntervene;
}

export function UrgeDashboard({
  durationMs = CONFESSIONAL_DURATION_MS,
  recordFn = recordConfessional,
  interveneFn = callIntervene,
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

  const abortRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current = true;
      clearTimer();
      stopStream(liveStreamRef.current);
    };
  }, [clearTimer]);

  const startRecording = useCallback(async () => {
    setErrorMessage(null);
    setRiskLevel(null);
    setSummary(null);
    setExercise(null);
    setStatus('recording');
    setSecondsLeft(Math.ceil(durationMs / 1000));

    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => tickSecondsLeft(s));
    }, 1000);

    try {
      const result = await recordFn({ durationMs });
      clearTimer();

      if (shouldAbort(abortRef.current)) return;

      setStatus('processing');
      const audioBase64 = await blobToBase64(result.blob);

      const response = await interveneFn({
        mode: 'urge_analysis',
        text: notes.trim() || undefined,
        intensity,
        audioBase64,
        audioMimeType: result.mimeType,
        profile: profile ?? undefined,
      });

      if (shouldAbort(abortRef.current)) return;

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
        hasAudio: true,
        riskLevel: response.riskLevel,
        cbtExercise: response.cbtExercise,
        resisted,
      });
    } catch (err) {
      clearTimer();
      if (shouldAbort(abortRef.current)) return;
      setErrorMessage(formatUrgeError(err, 'Recording or analysis failed'));
      setStatus('error');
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
    resisted,
  ]);

  const logWithoutAudio = useCallback(async () => {
    setErrorMessage(null);
    setStatus('processing');
    try {
      const response = await interveneFn({
        mode: 'urge_analysis',
        text: notes.trim() || 'Silent check-in',
        intensity,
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
  }, [addLog, intensity, interveneFn, notes, profile, resisted]);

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
        <div className="mt-2 flex flex-wrap gap-2">
          <label
            className={`cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${
              resisted
                ? 'border-clarity-success bg-clarity-successSoft text-clarity-text'
                : 'border-clarity-border bg-clarity-elevated text-clarity-muted'
            }`}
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
            }`}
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

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={logWithoutAudio}
          disabled={isBusy}
          className="btn-primary flex-1"
          aria-label="Log urge without audio"
        >
          {status === 'processing' ? 'Getting support…' : 'Log check-in & get support'}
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
        Voice notes are analyzed only through our secure server. Prefer privacy?
        Use log without audio.
      </p>

      {status === 'processing' && (
        <p className="text-sm text-clarity-primary" role="status" aria-live="polite">
          Analyzing with secure AI coach…
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft p-4 text-sm text-clarity-danger"
        >
          {errorMessage}
        </div>
      )}

      {status === 'success' && riskLevel && (
        <div
          className="space-y-3 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4"
          role="status"
          aria-live="polite"
        >
          <p
            className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${RISK_STYLES[riskLevel]}`}
            aria-label={`Risk level: ${riskLevel}`}
          >
            Risk: {riskLevel}
          </p>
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
        </div>
      )}
    </section>
  );
}

export default UrgeDashboard;
