/**
 * Request validation for /api/intervene — isolated from the route module
 * so Next.js typegen does not treat helpers as route exports.
 */

import type { InterveneMode, InterveneRequest } from '@/types/habit';

const VALID_MODES: InterveneMode[] = [
  'urge_analysis',
  'friction',
  'excuse_vector',
  'contract_audit',
  'daily_nudge',
];

export function parseInterveneBody(body: unknown): {
  ok: true;
  data: InterveneRequest;
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object' };
  }

  const b = body as Record<string, unknown>;
  const mode = b.mode;

  if (typeof mode !== 'string' || !VALID_MODES.includes(mode as InterveneMode)) {
    return {
      ok: false,
      error: `mode must be one of: ${VALID_MODES.join(', ')}`,
    };
  }

  if (b.text !== undefined && typeof b.text !== 'string') {
    return { ok: false, error: 'text must be a string when provided' };
  }

  if (b.intensity !== undefined) {
    if (typeof b.intensity !== 'number' || b.intensity < 1 || b.intensity > 10) {
      return { ok: false, error: 'intensity must be a number between 1 and 10' };
    }
  }

  if (b.audioBase64 !== undefined && typeof b.audioBase64 !== 'string') {
    return { ok: false, error: 'audioBase64 must be a string when provided' };
  }

  if (b.audioMimeType !== undefined && typeof b.audioMimeType !== 'string') {
    return { ok: false, error: 'audioMimeType must be a string when provided' };
  }

  if (b.currentHour !== undefined) {
    if (
      typeof b.currentHour !== 'number' ||
      b.currentHour < 0 ||
      b.currentHour > 23
    ) {
      return { ok: false, error: 'currentHour must be 0–23' };
    }
  }

  if (b.resisted !== undefined && typeof b.resisted !== 'boolean') {
    return { ok: false, error: 'resisted must be a boolean when provided' };
  }

  const data: InterveneRequest = {
    mode: mode as InterveneMode,
    text: typeof b.text === 'string' ? b.text : undefined,
    audioBase64: typeof b.audioBase64 === 'string' ? b.audioBase64 : undefined,
    audioMimeType:
      typeof b.audioMimeType === 'string' ? b.audioMimeType : undefined,
    intensity: typeof b.intensity === 'number' ? b.intensity : undefined,
    currentHour: typeof b.currentHour === 'number' ? b.currentHour : undefined,
    resisted: typeof b.resisted === 'boolean' ? b.resisted : undefined,
    profile:
      b.profile && typeof b.profile === 'object'
        ? (b.profile as InterveneRequest['profile'])
        : undefined,
  };

  if (data.mode === 'excuse_vector' && !data.text?.trim()) {
    return { ok: false, error: 'excuse_vector requires non-empty text' };
  }
  if (data.mode === 'contract_audit' && !data.text?.trim()) {
    return { ok: false, error: 'contract_audit requires non-empty text' };
  }

  return { ok: true, data };
}

export function listInterveneModes(): InterveneMode[] {
  return [...VALID_MODES];
}
