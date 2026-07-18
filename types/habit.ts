/**
 * Strict domain types for ClarityOS habit-breaking PWA.
 * All AI responses and store state must conform to these interfaces.
 */

/** Supported habit categories for personalized coaching. */
export type HabitCategory =
  | 'substance'
  | 'digital'
  | 'behavioral'
  | 'food'
  | 'other';

/** Cognitive distortions detected by excuse-pattern vectoring. */
export type CognitiveDistortion =
  | 'all_or_nothing'
  | 'catastrophizing'
  | 'emotional_reasoning'
  | 'minimization'
  | 'rationalization'
  | 'should_statements'
  | 'blaming'
  | 'fortune_telling'
  | 'mind_reading'
  | 'other';

/** Risk level returned by distress / urge analysis. */
export type RiskLevel = 'low' | 'moderate' | 'high' | 'crisis';

/** Tiered reduction stage in the contract model. */
export type ReductionTier = 1 | 2 | 3 | 4 | 5;

/** User profile attributes (Supabase profiles table / local fallback). */
export interface UserProfile {
  /** Local id or Supabase auth.users UUID */
  id: string;
  displayName: string;
  /** Primary habit the user is working to break. */
  primaryHabit: string;
  category: HabitCategory;
  /** Daily free-will goal statement used by Contract Guardrails. */
  goalStatement: string;
  /** High-risk hour windows (0–23). */
  highRiskHours: number[];
  /** Current reduction tier (1 = highest use → 5 = abstinence/maintenance). */
  currentTier: ReductionTier;
  /** ISO date when the user started tracking. */
  startedAt: string;
  /** Preferred CBT modality label for personalization. */
  preferredSupport: string;
}

/** Single urge / check-in log entry. */
export interface UrgeLog {
  id: string;
  timestamp: string;
  intensity: number; // 1–10
  trigger?: string;
  notes?: string;
  riskLevel?: RiskLevel;
  /** Whether an audio confessional was attached. */
  hasAudio: boolean;
  /** CBT exercise suggested by AI (if any). */
  cbtExercise?: CbtExercise;
  resisted: boolean;
}

/** Structured CBT micro-exercise from Gemini. */
export interface CbtExercise {
  title: string;
  instructions: string;
  durationMinutes: number;
  technique: string;
}

/** Excuse pattern analysis result. */
export interface ExcuseAnalysis {
  originalText: string;
  distortions: CognitiveDistortion[];
  reframes: string[];
  empathyMessage: string;
  riskScore: number; // 0–100
}

/** Generative friction / cognitive speedbump payload. */
export interface FrictionPayload {
  headline: string;
  reflectionPrompt: string;
  delaySeconds: number;
  alternativeActions: string[];
  valuesReminder: string;
}

/** Tiered reduction contract audit result. */
export interface ContractAudit {
  aligned: boolean;
  currentTier: ReductionTier;
  recommendedTier: ReductionTier;
  rationale: string;
  weeklyTarget: string;
  guardrails: string[];
}

/** Aggregate metrics for the dashboard. */
export interface HabitMetrics {
  totalLogs: number;
  resistedCount: number;
  relapseCount: number;
  averageIntensity: number;
  currentStreakDays: number;
  longestStreakDays: number;
  lastLogAt: string | null;
}

/** Intervention request modes routed through /api/intervene. */
export type InterveneMode =
  | 'urge_analysis'
  | 'friction'
  | 'excuse_vector'
  | 'contract_audit'
  | 'daily_nudge';

/** Client → server intervene request body. */
export interface InterveneRequest {
  mode: InterveneMode;
  /** Free-text context (excuse, goal, notes). */
  text?: string;
  /** Base64-encoded audio (optional, for urge_analysis). */
  audioBase64?: string;
  /** MIME type of audio payload. */
  audioMimeType?: string;
  /** Urge intensity 1–10. */
  intensity?: number;
  /**
   * Whether the user is resisting the urge (true) or already slipped (false).
   * Used so coaching tone and exercises differ by outcome.
   */
  resisted?: boolean;
  /** Profile snapshot for personalization (no PII beyond displayName). */
  profile?: Partial<UserProfile>;
  /** Current hour (0–23) for high-risk window detection. */
  currentHour?: number;
}

/** AI-generated daily motivational nudge for the home dashboard. */
export interface DailyNudge {
  greeting: string;
  motivationalMessage: string;
  todayFocus: string;
  affirmation: string;
}

/** Discriminated union of successful AI responses. */
export type InterveneResponse =
  | { mode: 'urge_analysis'; riskLevel: RiskLevel; cbtExercise: CbtExercise; summary: string }
  | { mode: 'friction'; friction: FrictionPayload }
  | { mode: 'excuse_vector'; analysis: ExcuseAnalysis }
  | { mode: 'contract_audit'; audit: ContractAudit }
  | { mode: 'daily_nudge'; nudge: DailyNudge };

/** Standard API error envelope. */
export interface ApiErrorBody {
  error: string;
  code:
    | 'MISSING_API_KEY'
    | 'INVALID_REQUEST'
    | 'AI_FAILURE'
    | 'PARSE_ERROR'
    | 'NETWORK';
}

/** Full Zustand store shape. */
export interface HabitState {
  profile: UserProfile | null;
  logs: UrgeLog[];
  metrics: HabitMetrics;
  lastFriction: FrictionPayload | null;
  lastExcuseAnalysis: ExcuseAnalysis | null;
  lastContractAudit: ContractAudit | null;
  isHydrated: boolean;
}

export interface HabitActions {
  /** Load habit data from Supabase for the signed-in user. */
  hydrate: () => void;
  setProfile: (profile: UserProfile) => void;
  updateProfile: (partial: Partial<UserProfile>) => void;
  addLog: (log: Omit<UrgeLog, 'id' | 'timestamp'> & { id?: string; timestamp?: string }) => void;
  updateLog: (id: string, partial: Partial<UrgeLog>) => void;
  removeLog: (id: string) => void;
  setLastFriction: (friction: FrictionPayload | null) => void;
  setLastExcuseAnalysis: (analysis: ExcuseAnalysis | null) => void;
  setLastContractAudit: (audit: ContractAudit | null) => void;
  recomputeMetrics: () => void;
  /** Wipe memory + remote habit data (Settings reset). */
  resetAll: () => void;
  /** Clear memory only after logout (keeps cloud data). */
  clearSessionState: () => void;
}

export type HabitStore = HabitState & HabitActions;

/** Factory defaults — pure functions for testability. */
export function createDefaultMetrics(): HabitMetrics {
  return {
    totalLogs: 0,
    resistedCount: 0,
    relapseCount: 0,
    averageIntensity: 0,
    currentStreakDays: 0,
    longestStreakDays: 0,
    lastLogAt: null,
  };
}

export function createEmptyProfile(overrides?: Partial<UserProfile>): UserProfile {
  return {
    id: overrides?.id ?? 'user-local',
    displayName: overrides?.displayName ?? 'Friend',
    primaryHabit: overrides?.primaryHabit ?? '',
    category: overrides?.category ?? 'other',
    goalStatement: overrides?.goalStatement ?? '',
    highRiskHours: overrides?.highRiskHours ?? [20, 21, 22],
    currentTier: overrides?.currentTier ?? 1,
    startedAt: overrides?.startedAt ?? new Date().toISOString(),
    preferredSupport: overrides?.preferredSupport ?? 'CBT',
  };
}

/**
 * Pure metrics calculator — isolated for unit testing without store.
 */
export function computeMetrics(logs: UrgeLog[]): HabitMetrics {
  if (logs.length === 0) {
    return createDefaultMetrics();
  }

  const sorted = [...logs].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const resistedCount = logs.filter((l) => l.resisted).length;
  const relapseCount = logs.length - resistedCount;
  const averageIntensity =
    logs.reduce((sum, l) => sum + l.intensity, 0) / logs.length;

  // Streak: consecutive calendar days with at least one resisted log and no relapse
  const dayKey = (iso: string) => iso.slice(0, 10);
  const byDay = new Map<string, { resisted: boolean; relapse: boolean }>();
  for (const log of sorted) {
    const key = dayKey(log.timestamp);
    const entry = byDay.get(key) ?? { resisted: false, relapse: false };
    if (log.resisted) entry.resisted = true;
    else entry.relapse = true;
    byDay.set(key, entry);
  }

  const days = Array.from(byDay.keys()).sort();
  let longest = 0;
  let current = 0;
  let run = 0;
  let prev: string | null = null;

  for (const day of days) {
    const entry = byDay.get(day)!;
    const isGoodDay = entry.resisted && !entry.relapse;
    if (isGoodDay) {
      if (prev) {
        const prevDate = new Date(prev);
        const curDate = new Date(day);
        const diffDays =
          (curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);
        run = diffDays === 1 ? run + 1 : 1;
      } else {
        run = 1;
      }
      longest = Math.max(longest, run);
      current = run;
    } else {
      run = 0;
      current = 0;
    }
    prev = day;
  }

  // Current streak only counts if the last good day is today or yesterday
  if (days.length > 0) {
    const lastDay = days[days.length - 1];
    const lastEntry = byDay.get(lastDay)!;
    if (!(lastEntry.resisted && !lastEntry.relapse)) {
      current = 0;
    } else {
      const today = new Date().toISOString().slice(0, 10);
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      if (lastDay !== today && lastDay !== yesterday) {
        current = 0;
      }
    }
  }

  return {
    totalLogs: logs.length,
    resistedCount,
    relapseCount,
    averageIntensity: Math.round(averageIntensity * 10) / 10,
    currentStreakDays: current,
    longestStreakDays: longest,
    lastLogAt: sorted[sorted.length - 1].timestamp,
  };
}
