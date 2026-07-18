/**
 * Server-only Gemini 2.5 Flash client.
 * NEVER import this module from client components — key lives in process.env.
 */

import {
  GoogleGenerativeAI,
  type GenerativeModel,
  type Part,
  type Schema,
} from '@google/generative-ai';
import type {
  ContractAudit,
  DailyNudge,
  ExcuseAnalysis,
  FrictionPayload,
  InterveneMode,
  InterveneRequest,
  InterveneResponse,
  RiskLevel,
} from '@/types/habit';
import { parseAiJson } from '@/lib/ai/parse-json';
import {
  SYSTEM_INSTRUCTION,
  buildUserPrompt,
  getSchemaForMode,
  validateContractAudit,
  validateDailyNudge,
  validateExcuseAnalysis,
  validateFriction,
  validateUrgeAnalysis,
} from '@/lib/ai/schemas';

const DEFAULT_MODEL = 'gemini-2.5-flash';

export class GeminiConfigError extends Error {
  code = 'MISSING_API_KEY' as const;
  constructor(message = 'GEMINI_API_KEY is not configured') {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class GeminiParseError extends Error {
  code = 'PARSE_ERROR' as const;
  constructor(message: string) {
    super(message);
    this.name = 'GeminiParseError';
  }
}

export class GeminiAiError extends Error {
  code = 'AI_FAILURE' as const;
  constructor(message: string) {
    super(message);
    this.name = 'GeminiAiError';
  }
}

export type EnvLike = Record<string, string | undefined>;

/** Read and validate API key — throws GeminiConfigError if missing. */
export function getGeminiApiKey(env: EnvLike = process.env): string {
  const key = env.GEMINI_API_KEY;
  if (!key || !key.trim()) {
    throw new GeminiConfigError();
  }
  return key.trim();
}

/** Resolve model name from env or default. */
export function getGeminiModelName(env: EnvLike = process.env): string {
  const fromEnv = env.GEMINI_MODEL;
  if (typeof fromEnv === 'string' && fromEnv.trim()) {
    return fromEnv.trim();
  }
  return DEFAULT_MODEL;
}

/**
 * Factory for the GenerativeModel instance.
 * Injected in tests to avoid real network calls.
 */
export function createGenerativeModel(
  apiKey: string,
  modelName?: string
): GenerativeModel {
  const resolved = modelName && modelName.trim() ? modelName : DEFAULT_MODEL;
  const client = new GoogleGenerativeAI(apiKey);
  return client.getGenerativeModel({
    model: resolved,
    systemInstruction: SYSTEM_INSTRUCTION,
  });
}

export interface GenerateOptions {
  model?: GenerativeModel;
  apiKey?: string;
  modelName?: string;
}

/**
 * Core intervene call: builds prompt, enforces responseSchema, parses JSON.
 */
export async function generateIntervention(
  request: InterveneRequest,
  options: GenerateOptions = {}
): Promise<InterveneResponse> {
  const apiKey = options.apiKey ? options.apiKey : getGeminiApiKey();
  const modelName = options.modelName
    ? options.modelName
    : getGeminiModelName();
  const model = options.model
    ? options.model
    : createGenerativeModel(apiKey, modelName);

  const profileSummary = request.profile
    ? [
        request.profile.displayName && `name=${request.profile.displayName}`,
        request.profile.primaryHabit && `habit=${request.profile.primaryHabit}`,
        request.profile.category && `category=${request.profile.category}`,
        request.profile.currentTier != null &&
          `tier=${request.profile.currentTier}`,
        request.profile.goalStatement &&
          `goal=${request.profile.goalStatement}`,
      ]
        .filter(Boolean)
        .join('; ')
    : undefined;

  const userPrompt = buildUserPrompt({
    mode: request.mode,
    text: request.text,
    intensity: request.intensity,
    currentHour: request.currentHour,
    profileSummary,
    resisted: request.resisted,
  });

  const parts: Part[] = [{ text: userPrompt }];

  // Multimodal: attach audio if provided (urge confessional)
  if (request.audioBase64 && request.mode === 'urge_analysis') {
    const mime = request.audioMimeType
      ? request.audioMimeType
      : 'audio/webm';
    parts.push({
      inlineData: {
        mimeType: mime,
        data: request.audioBase64,
      },
    });
  }

  const schema = getSchemaForMode(request.mode);

  let rawText: string;
  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        // Force JSON-only output — never markdown-wrapped
        responseMimeType: 'application/json',
        // Cast to SDK Schema type — our plain-object schemas are structurally compatible
        responseSchema: schema as Schema,
        temperature: 0.4,
      },
    });
    rawText = result.response.text();
  } catch (err) {
    throw new GeminiAiError(formatCaughtError(err, 'Unknown AI error'));
  }

  return mapParsedResponse(request.mode, rawText);
}

/** Shared catch formatter for Error vs unknown throws. */
export function formatCaughtError(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

/**
 * Parse + validate raw model text into a typed InterveneResponse.
 * Exported for unit tests covering markdown-stripping edge cases.
 */
export function mapParsedResponse(
  mode: InterveneMode,
  rawText: string
): InterveneResponse {
  let parsed: unknown;
  try {
    parsed = parseAiJson<unknown>(rawText);
  } catch (err) {
    throw new GeminiParseError(formatCaughtError(err, 'Parse failed'));
  }


  switch (mode) {
    case 'urge_analysis': {
      if (!validateUrgeAnalysis(parsed)) {
        throw new GeminiParseError('Invalid urge_analysis payload shape');
      }
      return {
        mode: 'urge_analysis',
        riskLevel: parsed.riskLevel as RiskLevel,
        summary: parsed.summary,
        cbtExercise: parsed.cbtExercise,
      };
    }
    case 'friction': {
      if (!validateFriction(parsed)) {
        throw new GeminiParseError('Invalid friction payload shape');
      }
      return { mode: 'friction', friction: parsed as FrictionPayload };
    }
    case 'excuse_vector': {
      if (!validateExcuseAnalysis(parsed)) {
        throw new GeminiParseError('Invalid excuse_vector payload shape');
      }
      return { mode: 'excuse_vector', analysis: parsed as ExcuseAnalysis };
    }
    case 'contract_audit': {
      if (!validateContractAudit(parsed)) {
        throw new GeminiParseError('Invalid contract_audit payload shape');
      }
      return { mode: 'contract_audit', audit: parsed as ContractAudit };
    }
    case 'daily_nudge': {
      if (!validateDailyNudge(parsed)) {
        throw new GeminiParseError('Invalid daily_nudge payload shape');
      }
      return { mode: 'daily_nudge', nudge: parsed as DailyNudge };
    }
    default:
      throw new GeminiParseError(`Unsupported mode: ${String(mode)}`);
  }
}
