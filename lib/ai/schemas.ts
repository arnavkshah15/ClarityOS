/**
 * Gemini responseSchema definitions for deterministic structured output.
 * These mirror the TypeScript interfaces in /types/habit.ts and are passed
 * to generateContent via generationConfig.responseSchema.
 *
 * Note: Schema format follows Google Generative AI Schema type
 * (OpenAPI 3.0 subset used by Gemini).
 */

import type {
  ContractAudit,
  ExcuseAnalysis,
  FrictionPayload,
  InterveneMode,
  RiskLevel,
} from '@/types/habit';

/** Shared string enums as const arrays for schema + validation. */
export const RISK_LEVELS = ['low', 'moderate', 'high', 'crisis'] as const;

export const DISTORTIONS = [
  'all_or_nothing',
  'catastrophizing',
  'emotional_reasoning',
  'minimization',
  'rationalization',
  'should_statements',
  'blaming',
  'fortune_telling',
  'mind_reading',
  'other',
] as const;

/**
 * Gemini Schema-like objects (plain JSON Schema subset).
 * Kept untyped loosely so they can be passed to the SDK without friction.
 */
export const urgeAnalysisSchema = {
  type: 'object',
  properties: {
    riskLevel: { type: 'string', enum: [...RISK_LEVELS] },
    summary: { type: 'string' },
    cbtExercise: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        instructions: { type: 'string' },
        durationMinutes: { type: 'number' },
        technique: { type: 'string' },
      },
      required: ['title', 'instructions', 'durationMinutes', 'technique'],
    },
  },
  required: ['riskLevel', 'summary', 'cbtExercise'],
} as const;

export const frictionSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    reflectionPrompt: { type: 'string' },
    delaySeconds: { type: 'number' },
    alternativeActions: {
      type: 'array',
      items: { type: 'string' },
    },
    valuesReminder: { type: 'string' },
  },
  required: [
    'headline',
    'reflectionPrompt',
    'delaySeconds',
    'alternativeActions',
    'valuesReminder',
  ],
} as const;

export const excuseVectorSchema = {
  type: 'object',
  properties: {
    originalText: { type: 'string' },
    distortions: {
      type: 'array',
      items: { type: 'string', enum: [...DISTORTIONS] },
    },
    reframes: {
      type: 'array',
      items: { type: 'string' },
    },
    empathyMessage: { type: 'string' },
    riskScore: { type: 'number' },
  },
  required: [
    'originalText',
    'distortions',
    'reframes',
    'empathyMessage',
    'riskScore',
  ],
} as const;

export const contractAuditSchema = {
  type: 'object',
  properties: {
    aligned: { type: 'boolean' },
    currentTier: { type: 'number' },
    recommendedTier: { type: 'number' },
    rationale: { type: 'string' },
    weeklyTarget: { type: 'string' },
    guardrails: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'aligned',
    'currentTier',
    'recommendedTier',
    'rationale',
    'weeklyTarget',
    'guardrails',
  ],
} as const;

/** Map intervene mode → Gemini response schema. */
const SCHEMA_BY_MODE: Record<InterveneMode, object> = {
  urge_analysis: urgeAnalysisSchema,
  friction: frictionSchema,
  excuse_vector: excuseVectorSchema,
  contract_audit: contractAuditSchema,
};

export function getSchemaForMode(mode: InterveneMode): object {
  const schema = SCHEMA_BY_MODE[mode];
  if (!schema) {
    throw new Error(`Unsupported intervene mode: ${String(mode)}`);
  }
  return schema;
}

/** System instruction shared across all intervene modes. */
export const SYSTEM_INSTRUCTION = [
  'You are ClarityOS, a compassionate behavioral-health CBT coach.',
  'Return ONLY raw, valid JSON matching the provided schema.',
  'Do NOT wrap the JSON in markdown code fences.',
  'Do NOT include explanatory prose before or after the JSON.',
  'Never give medical advice that replaces professional care.',
  'If crisis/suicidality cues appear, set risk to crisis and urge seeking emergency help.',
  'Be warm, non-judgmental, and practical.',
].join(' ');

/**
 * Build a mode-specific user prompt from request context.
 * Pure function — fully unit-testable.
 */
export function buildUserPrompt(params: {
  mode: InterveneMode;
  text?: string;
  intensity?: number;
  currentHour?: number;
  profileSummary?: string;
}): string {
  const { mode, text, intensity, currentHour, profileSummary } = params;
  const profileLine = profileSummary
    ? `User context: ${profileSummary}`
    : 'User context: anonymous local profile';

  switch (mode) {
    case 'urge_analysis':
      return [
        profileLine,
        `Urge intensity (1-10): ${intensity ?? 'unknown'}.`,
        text ? `User notes / transcription: ${text}` : 'No text notes provided.',
        'Analyze distress and return a CBT micro-exercise plus riskLevel and summary.',
      ].join(' ');

    case 'friction':
      return [
        profileLine,
        `Current hour: ${currentHour ?? 'unknown'}.`,
        text ? `Additional context: ${text}` : '',
        'Generate a cognitive speedbump (friction) to disrupt an impulsive loop.',
        'delaySeconds should be between 15 and 90.',
      ]
        .filter(Boolean)
        .join(' ');

    case 'excuse_vector':
      return [
        profileLine,
        `Excuse / rationalization text: ${text ?? ''}`,
        'Identify cognitive distortions, provide compassionate reframes, empathyMessage, and riskScore 0-100.',
      ].join(' ');

    case 'contract_audit':
      return [
        profileLine,
        `Goal / contract statement: ${text ?? ''}`,
        'Audit alignment with a tiered reduction model (tiers 1-5).',
        'Recommend weeklyTarget and concrete guardrails.',
      ].join(' ');

    default:
      throw new Error(`Unsupported intervene mode: ${String(mode)}`);
  }
}

/** Runtime validators — defensive checks after JSON parse. */
export function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === 'string' && (RISK_LEVELS as readonly string[]).includes(value);
}

export function validateUrgeAnalysis(data: unknown): data is {
  riskLevel: RiskLevel;
  summary: string;
  cbtExercise: {
    title: string;
    instructions: string;
    durationMinutes: number;
    technique: string;
  };
} {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  if (!isRiskLevel(d.riskLevel)) return false;
  if (typeof d.summary !== 'string') return false;
  if (!d.cbtExercise || typeof d.cbtExercise !== 'object') return false;
  const ex = d.cbtExercise as Record<string, unknown>;
  return (
    typeof ex.title === 'string' &&
    typeof ex.instructions === 'string' &&
    typeof ex.durationMinutes === 'number' &&
    typeof ex.technique === 'string'
  );
}

export function validateFriction(data: unknown): data is FrictionPayload {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.headline === 'string' &&
    typeof d.reflectionPrompt === 'string' &&
    typeof d.delaySeconds === 'number' &&
    Array.isArray(d.alternativeActions) &&
    d.alternativeActions.every((a) => typeof a === 'string') &&
    typeof d.valuesReminder === 'string'
  );
}

export function validateExcuseAnalysis(data: unknown): data is ExcuseAnalysis {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.originalText === 'string' &&
    Array.isArray(d.distortions) &&
    Array.isArray(d.reframes) &&
    typeof d.empathyMessage === 'string' &&
    typeof d.riskScore === 'number'
  );
}

export function validateContractAudit(data: unknown): data is ContractAudit {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.aligned === 'boolean' &&
    typeof d.currentTier === 'number' &&
    typeof d.recommendedTier === 'number' &&
    typeof d.rationale === 'string' &&
    typeof d.weeklyTarget === 'string' &&
    Array.isArray(d.guardrails) &&
    d.guardrails.every((g) => typeof g === 'string')
  );
}
