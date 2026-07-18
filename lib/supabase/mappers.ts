/**
 * Map between app domain types and Supabase row shapes.
 */

import type {
  ContractAudit,
  ExcuseAnalysis,
  FrictionPayload,
  HabitCategory,
  ReductionTier,
  RiskLevel,
  UrgeLog,
  UserProfile,
} from '@/types/habit';

export type ProfileRow = {
  user_id: string;
  display_name: string;
  primary_habit: string;
  category: string;
  goal_statement: string;
  high_risk_hours: number[] | null;
  current_tier: number;
  started_at: string;
  preferred_support: string;
  last_friction: FrictionPayload | null;
  last_excuse_analysis: ExcuseAnalysis | null;
  last_contract_audit: ContractAudit | null;
};

export type UrgeLogRow = {
  id: string;
  user_id: string;
  timestamp: string;
  intensity: number;
  trigger: string | null;
  notes: string | null;
  risk_level: string | null;
  has_audio: boolean;
  cbt_exercise: UrgeLog['cbtExercise'] | null;
  resisted: boolean;
};

export function profileFromRow(row: ProfileRow): UserProfile {
  return {
    id: row.user_id,
    displayName: row.display_name || 'Friend',
    primaryHabit: row.primary_habit || '',
    category: (row.category as HabitCategory) || 'other',
    goalStatement: row.goal_statement || '',
    highRiskHours: Array.isArray(row.high_risk_hours)
      ? row.high_risk_hours
      : [20, 21, 22],
    currentTier: (row.current_tier as ReductionTier) || 1,
    startedAt: row.started_at,
    preferredSupport: row.preferred_support || 'CBT',
  };
}

export function profileToRow(
  userId: string,
  profile: UserProfile
): Omit<ProfileRow, 'last_friction' | 'last_excuse_analysis' | 'last_contract_audit'> {
  return {
    user_id: userId,
    display_name: profile.displayName,
    primary_habit: profile.primaryHabit,
    category: profile.category,
    goal_statement: profile.goalStatement,
    high_risk_hours: profile.highRiskHours,
    current_tier: profile.currentTier,
    started_at: profile.startedAt,
    preferred_support: profile.preferredSupport,
  };
}

export function urgeLogFromRow(row: UrgeLogRow): UrgeLog {
  return {
    id: row.id,
    timestamp: row.timestamp,
    intensity: row.intensity,
    trigger: row.trigger ?? undefined,
    notes: row.notes ?? undefined,
    riskLevel: (row.risk_level as RiskLevel | null) ?? undefined,
    hasAudio: row.has_audio,
    cbtExercise: row.cbt_exercise ?? undefined,
    resisted: row.resisted,
  };
}

export function urgeLogToRow(userId: string, log: UrgeLog): UrgeLogRow {
  return {
    id: log.id,
    user_id: userId,
    timestamp: log.timestamp,
    intensity: log.intensity,
    trigger: log.trigger ?? null,
    notes: log.notes ?? null,
    risk_level: log.riskLevel ?? null,
    has_audio: log.hasAudio,
    cbt_exercise: log.cbtExercise ?? null,
    resisted: log.resisted,
  };
}
