/**
 * Server-only Groq chat client (replaces Gemini for coaching).
 * NEVER import from client components — key: process.env.GROQ_API_KEY
 *
 * Default model: llama-3.3-70b-versatile
 * Override: GROQ_MODEL
 */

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

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
/** Chat model for CBT coaching. */
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

export class AiConfigError extends Error {
  code = 'MISSING_API_KEY' as const;
  constructor(message = 'GROQ_API_KEY is not configured') {
    super(message);
    this.name = 'AiConfigError';
  }
}

export class AiParseError extends Error {
  code = 'PARSE_ERROR' as const;
  constructor(message: string) {
    super(message);
    this.name = 'AiParseError';
  }
}

export class AiFailureError extends Error {
  code = 'AI_FAILURE' as const;
  constructor(message: string) {
    super(message);
    this.name = 'AiFailureError';
  }
}

/** Back-compat aliases used by older tests / route handlers. */
export {
  AiConfigError as GeminiConfigError,
  AiParseError as GeminiParseError,
  AiFailureError as GeminiAiError,
};

export type EnvLike = Record<string, string | undefined>;
export type FetchFn = typeof fetch;

export function getGroqApiKey(env: EnvLike = process.env): string {
  const key = env.GROQ_API_KEY?.trim();
  if (!key) {
    throw new AiConfigError(
      'GROQ_API_KEY is not configured. Set it in .env.local (https://console.groq.com/keys).'
    );
  }
  return key;
}

export function getGroqModelName(env: EnvLike = process.env): string {
  const fromEnv = env.GROQ_MODEL?.trim();
  return fromEnv || DEFAULT_MODEL;
}

/** @deprecated use getGroqApiKey */
export const getGeminiApiKey = getGroqApiKey;
/** @deprecated use getGroqModelName */
export const getGeminiModelName = getGroqModelName;

export interface ChatCompletionClient {
  complete: (args: {
    system: string;
    user: string;
    model: string;
  }) => Promise<string>;
}

export function createGroqChatClient(
  apiKey: string,
  fetchImpl: FetchFn = fetch
): ChatCompletionClient {
  return {
    async complete({ system, user, model }) {
      const response = await fetchImpl(GROQ_CHAT_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new AiFailureError(
          `Groq HTTP ${response.status}: ${errBody.slice(0, 300)}`
        );
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content || !content.trim()) {
        throw new AiFailureError('Empty response from Groq');
      }
      return content;
    },
  };
}

/** @deprecated Gemini GenerativeModel factory no longer used */
export function createGenerativeModel(
  apiKey: string,
  _modelName?: string
): ChatCompletionClient {
  return createGroqChatClient(apiKey);
}

export interface GenerateOptions {
  /** Injectable chat client for tests */
  client?: ChatCompletionClient;
  /** @deprecated use client */
  model?: ChatCompletionClient;
  apiKey?: string;
  modelName?: string;
  fetchImpl?: FetchFn;
}

function buildSystemWithSchema(mode: InterveneMode): string {
  const schema = getSchemaForMode(mode);
  return [
    SYSTEM_INSTRUCTION,
    'You must respond with a single JSON object only (no markdown fences).',
    'The JSON must match this schema description:',
    JSON.stringify(schema),
  ].join('\n');
}

/**
 * Core intervene call via Groq chat completions → typed InterveneResponse.
 */
export async function generateIntervention(
  request: InterveneRequest,
  options: GenerateOptions = {}
): Promise<InterveneResponse> {
  const apiKey = options.apiKey ? options.apiKey : getGroqApiKey();
  const modelName = options.modelName
    ? options.modelName
    : getGroqModelName();
  const client =
    options.client ??
    options.model ??
    createGroqChatClient(apiKey, options.fetchImpl ?? fetch);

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

  let userPrompt = buildUserPrompt({
    mode: request.mode,
    text: request.text,
    intensity: request.intensity,
    currentHour: request.currentHour,
    profileSummary,
    resisted: request.resisted,
  });

  // Groq chat path is text-only; note audio was attached if present
  if (request.audioBase64 && request.mode === 'urge_analysis') {
    userPrompt +=
      ' [User also attached a short audio confessional; use notes/intensity if transcript is unavailable.]';
  }

  let rawText: string;
  try {
    rawText = await client.complete({
      system: buildSystemWithSchema(request.mode),
      user: userPrompt,
      model: modelName,
    });
  } catch (err) {
    if (err instanceof AiFailureError || err instanceof AiConfigError) {
      throw err;
    }
    throw new AiFailureError(formatCaughtError(err, 'Unknown AI error'));
  }

  return mapParsedResponse(request.mode, rawText);
}

export function formatCaughtError(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

export function mapParsedResponse(
  mode: InterveneMode,
  rawText: string
): InterveneResponse {
  let parsed: unknown;
  try {
    parsed = parseAiJson<unknown>(rawText);
  } catch (err) {
    throw new AiParseError(formatCaughtError(err, 'Parse failed'));
  }

  switch (mode) {
    case 'urge_analysis': {
      if (!validateUrgeAnalysis(parsed)) {
        throw new AiParseError('Invalid urge_analysis payload shape');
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
        throw new AiParseError('Invalid friction payload shape');
      }
      return { mode: 'friction', friction: parsed as FrictionPayload };
    }
    case 'excuse_vector': {
      if (!validateExcuseAnalysis(parsed)) {
        throw new AiParseError('Invalid excuse_vector payload shape');
      }
      return { mode: 'excuse_vector', analysis: parsed as ExcuseAnalysis };
    }
    case 'contract_audit': {
      if (!validateContractAudit(parsed)) {
        throw new AiParseError('Invalid contract_audit payload shape');
      }
      return { mode: 'contract_audit', audit: parsed as ContractAudit };
    }
    case 'daily_nudge': {
      if (!validateDailyNudge(parsed)) {
        throw new AiParseError('Invalid daily_nudge payload shape');
      }
      return { mode: 'daily_nudge', nudge: parsed as DailyNudge };
    }
    default:
      throw new AiParseError(`Unsupported mode: ${String(mode)}`);
  }
}
