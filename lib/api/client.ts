/**
 * Browser-side API client. Talks ONLY to our Next.js route handlers.
 * Never embeds Gemini keys — security boundary is the server.
 */

import type {
  ApiErrorBody,
  InterveneRequest,
  InterveneResponse,
} from '@/types/habit';

export class ApiClientError extends Error {
  status: number;
  code: ApiErrorBody['code'];

  constructor(message: string, status: number, code: ApiErrorBody['code']) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export type FetchFn = typeof fetch;

/**
 * POST /api/intervene with typed request/response.
 * @param body InterveneRequest
 * @param fetchImpl injectable for tests
 */
export async function callIntervene(
  body: InterveneRequest,
  fetchImpl: FetchFn = fetch
): Promise<InterveneResponse> {
  let response: Response;
  try {
    response = await fetchImpl('/api/intervene', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError('Network request failed', 0, 'NETWORK');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError(
      'Invalid JSON from server',
      response.status,
      'PARSE_ERROR'
    );
  }

  if (!response.ok) {
    const err = payload as Partial<ApiErrorBody>;
    throw new ApiClientError(
      err.error || `Request failed (${response.status})`,
      response.status,
      err.code || 'AI_FAILURE'
    );
  }

  return payload as InterveneResponse;
}
