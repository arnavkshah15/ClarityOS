/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/intervene/route';
import { parseInterveneBody } from '@/lib/api/validate-intervene';
import * as gemini from '@/lib/ai/gemini';

jest.mock('@/lib/ai/gemini', () => {
  const actual = jest.requireActual('@/lib/ai/gemini');
  return {
    ...actual,
    generateIntervention: jest.fn(),
  };
});

const generateIntervention = gemini.generateIntervention as jest.MockedFunction<
  typeof gemini.generateIntervention
>;

function postRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/intervene', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('parseInterveneBody', () => {
  it('rejects non-objects', () => {
    expect(parseInterveneBody(null).ok).toBe(false);
    expect(parseInterveneBody('x').ok).toBe(false);
  });

  it('rejects invalid mode', () => {
    const r = parseInterveneBody({ mode: 'nope' });
    expect(r.ok).toBe(false);
  });

  it('rejects bad text type', () => {
    expect(parseInterveneBody({ mode: 'friction', text: 1 }).ok).toBe(false);
  });

  it('rejects bad intensity', () => {
    expect(parseInterveneBody({ mode: 'urge_analysis', intensity: 0 }).ok).toBe(
      false
    );
    expect(
      parseInterveneBody({ mode: 'urge_analysis', intensity: 11 }).ok
    ).toBe(false);
    expect(
      parseInterveneBody({ mode: 'urge_analysis', intensity: '5' }).ok
    ).toBe(false);
  });

  it('rejects bad audio fields', () => {
    expect(
      parseInterveneBody({ mode: 'urge_analysis', audioBase64: 1 }).ok
    ).toBe(false);
    expect(
      parseInterveneBody({ mode: 'urge_analysis', audioMimeType: 1 }).ok
    ).toBe(false);
  });

  it('rejects bad currentHour', () => {
    expect(parseInterveneBody({ mode: 'friction', currentHour: -1 }).ok).toBe(
      false
    );
    expect(parseInterveneBody({ mode: 'friction', currentHour: 24 }).ok).toBe(
      false
    );
  });

  it('requires text for excuse_vector and contract_audit', () => {
    expect(parseInterveneBody({ mode: 'excuse_vector', text: '  ' }).ok).toBe(
      false
    );
    expect(parseInterveneBody({ mode: 'excuse_vector' }).ok).toBe(false);
    expect(parseInterveneBody({ mode: 'contract_audit' }).ok).toBe(false);
    expect(parseInterveneBody({ mode: 'contract_audit', text: '   ' }).ok).toBe(
      false
    );
    expect(
      parseInterveneBody({ mode: 'contract_audit', text: 'valid goal' }).ok
    ).toBe(true);
  });

  it('accepts valid friction body', () => {
    const r = parseInterveneBody({
      mode: 'friction',
      currentHour: 21,
      profile: { displayName: 'A' },
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.mode).toBe('friction');
      expect(r.data.currentHour).toBe(21);
    }
  });

  it('accepts excuse with text', () => {
    const r = parseInterveneBody({
      mode: 'excuse_vector',
      text: 'just once',
    });
    expect(r.ok).toBe(true);
  });

  it('accepts full urge body with audio and intensity', () => {
    const r = parseInterveneBody({
      mode: 'urge_analysis',
      text: 'notes',
      intensity: 5,
      audioBase64: 'abc',
      audioMimeType: 'audio/webm',
      currentHour: 12,
      profile: { displayName: 'A' },
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.audioBase64).toBe('abc');
      expect(r.data.profile?.displayName).toBe('A');
    }
  });

  it('ignores non-object profile', () => {
    const r = parseInterveneBody({
      mode: 'friction',
      profile: 'nope',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.profile).toBeUndefined();
    }
  });
});

describe('POST /api/intervene', () => {
  beforeEach(() => {
    generateIntervention.mockReset();
  });

  it('returns 400 on invalid JSON', async () => {
    const req = new NextRequest('http://localhost/api/intervene', {
      method: 'POST',
      body: 'not-json',
      headers: { 'Content-Type': 'application/json' },
    });
    jest.spyOn(req, 'json').mockRejectedValue(new Error('bad'));
    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe('INVALID_REQUEST');
  });

  it('returns 400 on invalid body', async () => {
    const res = await POST(postRequest({ mode: 'nope' }));
    expect(res.status).toBe(400);
  });

  it('returns 200 on success with security headers', async () => {
    generateIntervention.mockResolvedValue({
      mode: 'friction',
      friction: {
        headline: 'H',
        reflectionPrompt: 'R',
        delaySeconds: 20,
        alternativeActions: ['walk'],
        valuesReminder: 'V',
      },
    });
    const res = await POST(postRequest({ mode: 'friction', currentHour: 20 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe('friction');
    // Security headers
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-RateLimit-Limit')).toBe('60');
  });

  it('maps GeminiConfigError to 503', async () => {
    generateIntervention.mockRejectedValue(new gemini.GeminiConfigError());
    const res = await POST(postRequest({ mode: 'friction' }));
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('MISSING_API_KEY');
  });

  it('maps GeminiParseError to 502', async () => {
    generateIntervention.mockRejectedValue(
      new gemini.GeminiParseError('bad json')
    );
    const res = await POST(postRequest({ mode: 'friction' }));
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe('PARSE_ERROR');
  });

  it('maps GeminiAiError to 502', async () => {
    generateIntervention.mockRejectedValue(new gemini.GeminiAiError('down'));
    const res = await POST(postRequest({ mode: 'friction' }));
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe('AI_FAILURE');
  });

  it('maps unknown errors to 500', async () => {
    generateIntervention.mockRejectedValue(new Error('boom'));
    const res = await POST(postRequest({ mode: 'friction' }));
    expect(res.status).toBe(500);
  });

  it('maps non-Error throws to 500', async () => {
    generateIntervention.mockRejectedValue('string-fail');
    const res = await POST(postRequest({ mode: 'friction' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/Unexpected/);
  });
});

describe('GET /api/intervene', () => {
  it('documents modes and includes daily_nudge', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.service).toBe('clarityos-intervene');
    expect(body.modes).toContain('urge_analysis');
    expect(body.modes).toContain('daily_nudge');
    // Security headers on GET too
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
