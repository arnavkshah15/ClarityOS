'use client';

/**
 * Excuse-Pattern Vectoring
 * Sends user excuses to Gemini via /api/intervene to surface cognitive
 * distortions and compassionate reframes.
 */

import { useCallback, useState } from 'react';
import { callIntervene, ApiClientError } from '@/lib/api/client';
import { useHabitStore } from '@/store/habit-store';
import type { ExcuseAnalysis } from '@/types/habit';

export interface ExcuseVectoringProps {
  interveneFn?: typeof callIntervene;
}

const DISTORTION_LABELS: Record<string, string> = {
  all_or_nothing: 'All-or-nothing thinking',
  catastrophizing: 'Catastrophizing',
  emotional_reasoning: 'Emotional reasoning',
  minimization: 'Minimization',
  rationalization: 'Rationalization',
  should_statements: 'Should statements',
  blaming: 'Blaming',
  fortune_telling: 'Fortune telling',
  mind_reading: 'Mind reading',
  other: 'Other pattern',
};

export function labelDistortion(code: string): string {
  return DISTORTION_LABELS[code] || code;
}

export function formatExcuseError(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Analysis failed';
}

export function ExcuseVectoring({
  interveneFn = callIntervene,
}: ExcuseVectoringProps) {
  const profile = useHabitStore((s) => s.profile);
  const lastAnalysis = useHabitStore((s) => s.lastExcuseAnalysis);
  const setLastExcuseAnalysis = useHabitStore((s) => s.setLastExcuseAnalysis);

  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ExcuseAnalysis | null>(lastAnalysis);

  const analyze = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter the excuse or rationalization you noticed.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await interveneFn({
        mode: 'excuse_vector',
        text: trimmed,
        profile: profile ?? undefined,
      });
      if (response.mode !== 'excuse_vector') {
        throw new Error('Unexpected response mode');
      }
      setAnalysis(response.analysis);
      setLastExcuseAnalysis(response.analysis);
    } catch (err) {
      setError(formatExcuseError(err));
    } finally {
      setLoading(false);
    }
  }, [interveneFn, profile, setLastExcuseAnalysis, text]);

  return (
    <section className="card space-y-5" aria-labelledby="excuse-vectoring-heading">
      <h2 id="excuse-vectoring-heading" className="sr-only">
        Challenge excuses
      </h2>
      <div className="card-quiet text-sm text-clarity-muted">
        Example: “Just this once won’t matter…” or “I’ve already failed today,
        so why stop?”
      </div>

      <div>
        <label htmlFor="excuse-text" className="label-text">
          What is your mind saying right now?
        </label>
        <textarea
          id="excuse-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          disabled={loading}
          className="input-field"
          placeholder="Type the excuse or bargain here…"
          aria-label="Excuse or rationalization text"
          aria-required="true"
        />
      </div>

      <button
        type="button"
        onClick={() => void analyze()}
        disabled={loading}
        className="btn-primary"
        aria-label="Analyze excuse patterns"
      >
        {loading ? 'Looking at the pattern…' : 'Find the thinking trap'}
      </button>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft p-3 text-sm text-clarity-danger"
        >
          {error}
        </div>
      )}

      {analysis && (
        <div
          className="space-y-4 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4"
          role="region"
          aria-label="Excuse analysis results"
        >
          <p className="leading-relaxed text-clarity-text">
            {analysis.empathyMessage}
          </p>
          <p className="text-sm text-clarity-muted">
            Slip risk:{' '}
            <span
              className="font-bold text-clarity-warning"
              aria-label={`Risk score ${analysis.riskScore} out of 100`}
            >
              {analysis.riskScore}/100
            </span>
          </p>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
              Patterns we noticed
            </h3>
            <ul
              className="mt-2 flex flex-wrap gap-2"
              aria-label="Cognitive distortions"
            >
              {analysis.distortions.map((d) => (
                <li
                  key={d}
                  className="rounded-full border border-clarity-border bg-clarity-elevated px-3 py-1 text-sm text-clarity-text"
                >
                  {labelDistortion(d)}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
              Kinder ways to see it
            </h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-clarity-text">
              {analysis.reframes.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}

export default ExcuseVectoring;
