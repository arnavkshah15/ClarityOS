/**
 * Back-compat re-export: coaching now uses Groq (see lib/ai/groq.ts).
 * Existing imports of @/lib/ai/gemini continue to work.
 */

export {
  AiConfigError,
  AiParseError,
  AiFailureError,
  GeminiConfigError,
  GeminiParseError,
  GeminiAiError,
  getGroqApiKey,
  getGroqModelName,
  getGeminiApiKey,
  getGeminiModelName,
  createGroqChatClient,
  createGenerativeModel,
  generateIntervention,
  formatCaughtError,
  mapParsedResponse,
  type GenerateOptions,
  type ChatCompletionClient,
  type EnvLike,
  type FetchFn,
} from '@/lib/ai/groq';
