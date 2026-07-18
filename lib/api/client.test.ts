import { ApiClientError, callIntervene } from '@/lib/api/client';

describe('callIntervene', () => {
  it('returns parsed success payload', async () => {
    const payload = {
      mode: 'friction',
      friction: {
        headline: 'H',
        reflectionPrompt: 'R',
        delaySeconds: 15,
        alternativeActions: ['a'],
        valuesReminder: 'v',
      },
    };
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => payload,
    })) as unknown as typeof fetch;

    const result = await callIntervene({ mode: 'friction' }, fetchImpl);
    expect(result).toEqual(payload);
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/intervene',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('throws NETWORK on fetch failure', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;

    await expect(
      callIntervene({ mode: 'friction' }, fetchImpl)
    ).rejects.toMatchObject({ code: 'NETWORK', name: 'ApiClientError' });
  });

  it('throws PARSE_ERROR when body is not JSON', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error('bad');
      },
    })) as unknown as typeof fetch;

    await expect(
      callIntervene({ mode: 'friction' }, fetchImpl)
    ).rejects.toMatchObject({ code: 'PARSE_ERROR' });
  });

  it('maps server error envelope', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({
        error: 'GEMINI_API_KEY is not configured',
        code: 'MISSING_API_KEY',
      }),
    })) as unknown as typeof fetch;

    try {
      await callIntervene({ mode: 'friction' }, fetchImpl);
      fail('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const e = err as ApiClientError;
      expect(e.code).toBe('MISSING_API_KEY');
      expect(e.status).toBe(503);
      expect(e.message).toMatch(/GEMINI_API_KEY/);
    }
  });

  it('defaults error fields when envelope incomplete', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    await expect(
      callIntervene({ mode: 'friction' }, fetchImpl)
    ).rejects.toMatchObject({ code: 'AI_FAILURE', status: 500 });
  });

  it('uses global fetch by default when not injected', async () => {
    const original = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        mode: 'friction',
        friction: {
          headline: 'H',
          reflectionPrompt: 'R',
          delaySeconds: 1,
          alternativeActions: [],
          valuesReminder: 'V',
        },
      }),
    })) as unknown as typeof fetch;

    const result = await callIntervene({ mode: 'friction' });
    expect(result.mode).toBe('friction');
    global.fetch = original;
  });
});
