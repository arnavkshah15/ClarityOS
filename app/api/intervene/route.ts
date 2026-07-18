/**
 * Secure Vercel Serverless route — gateway to Groq chat (coaching).
 * Keys: GROQ_API_KEY (required). Optional second-pass safety can be added later.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { ApiErrorBody } from '@/types/habit';
import {
  AiConfigError,
  AiFailureError,
  AiParseError,
  generateIntervention,
} from '@/lib/ai/groq';
import {
  listInterveneModes,
  parseInterveneBody,
} from '@/lib/api/validate-intervene';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Security headers applied to every response from this route. */
function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('Content-Security-Policy', "default-src 'none'");
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'no-referrer');
  // Soft rate-limit signaling — hard enforcement handled at CDN/edge layer
  response.headers.set('X-RateLimit-Limit', '60');
  response.headers.set('X-RateLimit-Window', '60s');
  return response;
}

function jsonError(
  error: string,
  code: ApiErrorBody['code'],
  status: number
): NextResponse {
  return applySecurityHeaders(
    NextResponse.json({ error, code } satisfies ApiErrorBody, { status })
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body', 'INVALID_REQUEST', 400);
  }

  const parsed = parseInterveneBody(body);
  if (!parsed.ok) {
    return jsonError(parsed.error, 'INVALID_REQUEST', 400);
  }

  try {
    const result = await generateIntervention(parsed.data);
    return applySecurityHeaders(NextResponse.json(result, { status: 200 }));
  } catch (err) {
    if (err instanceof AiConfigError) {
      return jsonError(err.message, 'MISSING_API_KEY', 503);
    }
    if (err instanceof AiParseError) {
      return jsonError(err.message, 'PARSE_ERROR', 502);
    }
    if (err instanceof AiFailureError) {
      return jsonError(err.message, 'AI_FAILURE', 502);
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonError(message, 'AI_FAILURE', 500);
  }
}

/** Health / method probe — documents allowed method. */
export async function GET(): Promise<NextResponse> {
  return applySecurityHeaders(
    NextResponse.json(
      {
        service: 'clarityos-intervene',
        methods: ['POST'],
        modes: listInterveneModes(),
        provider: 'groq',
        defaultModel: 'llama-3.3-70b-versatile',
      },
      { status: 200 }
    )
  );
}

