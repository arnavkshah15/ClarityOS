'use client';

/**
 * Contract Guardrails
 * Audits the user's goal statement against a tiered reduction model (1–5)
 * via Gemini, producing weekly targets and protective guardrails.
 */

import { useCallback, useState } from 'react';
import { callIntervene, ApiClientError } from '@/lib/api/client';
import { useHabitStore } from '@/store/habit-store';
import type { ContractAudit, ReductionTier, UserProfile } from '@/types/habit';

export interface ContractGuardrailsProps {
  interveneFn?: typeof callIntervene;
}

export function clampTier(n: number): ReductionTier {
  const rounded = Math.round(n);
  if (rounded <= 1) return 1;
  if (rounded >= 5) return 5;
  return rounded as ReductionTier;
}

export function formatContractError(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Contract audit failed';
}

export function buildAuditProfile(
  profile: UserProfile | null,
  goalStatement: string
): Partial<UserProfile> {
  if (profile) {
    return { ...profile, goalStatement };
  }
  return { goalStatement };
}

export function ContractGuardrails({
  interveneFn = callIntervene,
}: ContractGuardrailsProps) {
  const profile = useHabitStore((s) => s.profile);
  const updateProfile = useHabitStore((s) => s.updateProfile);
  const lastAudit = useHabitStore((s) => s.lastContractAudit);
  const setLastContractAudit = useHabitStore((s) => s.setLastContractAudit);

  const [goal, setGoal] = useState(profile?.goalStatement ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<ContractAudit | null>(lastAudit);

  const runAudit = useCallback(async () => {
    const trimmed = goal.trim();
    if (!trimmed) {
      setError('Enter a clear goal or recovery contract statement.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await interveneFn({
        mode: 'contract_audit',
        text: trimmed,
        profile: buildAuditProfile(profile, trimmed),
      });
      if (response.mode !== 'contract_audit') {
        throw new Error('Unexpected response mode');
      }
      const result = response.audit;
      setAudit(result);
      setLastContractAudit(result);
      updateProfile({
        goalStatement: trimmed,
        currentTier: clampTier(result.recommendedTier),
      });
    } catch (err) {
      setError(formatContractError(err));
    } finally {
      setLoading(false);
    }
  }, [
    goal,
    interveneFn,
    profile,
    setLastContractAudit,
    updateProfile,
  ]);

  return (
    <section className="card space-y-5" aria-labelledby="contract-guardrails-heading">
      <h2 id="contract-guardrails-heading" className="sr-only">
        My recovery plan
      </h2>
      <div className="card-quiet text-sm text-clarity-muted">
        <p>
          <strong className="text-clarity-text">Tiers:</strong> 1 = highest use ·
          5 = maintenance / near-abstinence. Progress can be gradual.
        </p>
      </div>

      <div>
        <label htmlFor="goal-statement" className="label-text">
          Your goal
        </label>
        <textarea
          id="goal-statement"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          rows={3}
          disabled={loading}
          className="input-field"
          placeholder="e.g. Reduce evening scrolling to 30 minutes within 4 weeks"
          aria-label="Goal or recovery contract statement"
          aria-required="true"
        />
      </div>

      <button
        type="button"
        onClick={() => void runAudit()}
        disabled={loading}
        className="btn-primary"
        aria-label="Audit goal against reduction tiers"
      >
        {loading ? 'Reviewing plan…' : 'Review & update my plan'}
      </button>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft p-3 text-sm text-clarity-danger"
        >
          {error}
        </div>
      )}

      {audit && (
        <div
          className="space-y-4 rounded-2xl border border-clarity-borderSoft bg-clarity-card p-4"
          role="region"
          aria-label="Contract audit results"
        >
          <p
            className={
              audit.aligned
                ? 'font-semibold text-clarity-success'
                : 'font-semibold text-clarity-warning'
            }
          >
            {audit.aligned
              ? 'This goal fits a safer reduction path'
              : 'We suggest adjusting the goal for steadier progress'}
          </p>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="card-quiet">
              <dt className="text-clarity-faint">Current tier</dt>
              <dd className="text-2xl font-bold text-clarity-text">
                {audit.currentTier}
              </dd>
            </div>
            <div className="card-quiet">
              <dt className="text-clarity-faint">Suggested tier</dt>
              <dd className="text-2xl font-bold text-clarity-primary">
                {audit.recommendedTier}
              </dd>
            </div>
          </dl>
          <p className="leading-relaxed text-clarity-text">{audit.rationale}</p>
          <p className="text-clarity-text">
            <span className="font-semibold text-clarity-muted">This week: </span>
            {audit.weeklyTarget}
          </p>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-clarity-faint">
              Guardrails to protect you
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-clarity-text">
              {audit.guardrails.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

export default ContractGuardrails;
