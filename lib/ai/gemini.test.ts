import {
  AiConfigError,
  AiFailureError,
  AiParseError,
  GeminiConfigError,
  createGroqChatClient,
  formatCaughtError,
  generateIntervention,
  getGroqApiKey,
  getGroqModelName,
  mapParsedResponse,
} from '@/lib/ai/groq';

describe('getGroqApiKey', () => {
  it('returns trimmed key', () => {
    expect(getGroqApiKey({ GROQ_API_KEY: '  abc  ' })).toBe('abc');
  });

  it('reads from process.env by default when key present', () => {
    const original = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'from-process';
    expect(getGroqApiKey()).toBe('from-process');
    if (original === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = original;
  });

  it('throws when missing', () => {
    expect(() => getGroqApiKey({})).toThrow(AiConfigError);
    expect(() => getGroqApiKey({ GROQ_API_KEY: '  ' })).toThrow(/GROQ_API_KEY/);
  });
});

describe('getGroqModelName', () => {
  it('defaults to llama-3.3-70b-versatile', () => {
    expect(getGroqModelName({})).toBe('llama-3.3-70b-versatile');
  });

  it('uses override', () => {
    expect(getGroqModelName({ GROQ_MODEL: 'llama-3.1-8b-instant' })).toBe(
      'llama-3.1-8b-instant'
    );
  });
});

describe('formatCaughtError', () => {
  it('handles Error and unknown', () => {
    expect(formatCaughtError(new Error('x'), 'f')).toBe('x');
    expect(formatCaughtError('y', 'f')).toBe('f');
  });
});

describe('mapParsedResponse', () => {
  it('maps urge_analysis', () => {
    const raw = JSON.stringify({
      riskLevel: 'low',
      summary: 'calm',
      cbtExercise: {
        title: 'Breathe',
        instructions: 'slow',
        durationMinutes: 2,
        technique: 'breathing',
      },
    });
    const res = mapParsedResponse('urge_analysis', raw);
    expect(res.mode).toBe('urge_analysis');
    if (res.mode === 'urge_analysis') {
      expect(res.riskLevel).toBe('low');
    }
  });

  it('strips markdown fences before parse', () => {
    const raw =
      '```json\n{"headline":"H","reflectionPrompt":"R","delaySeconds":20,"alternativeActions":["walk"],"valuesReminder":"V"}\n```';
    const res = mapParsedResponse('friction', raw);
    expect(res.mode).toBe('friction');
  });

  it('maps excuse_vector, contract_audit, daily_nudge', () => {
    expect(
      mapParsedResponse(
        'excuse_vector',
        JSON.stringify({
          originalText: 'x',
          distortions: ['rationalization'],
          reframes: ['y'],
          empathyMessage: 'e',
          riskScore: 10,
        })
      ).mode
    ).toBe('excuse_vector');

    expect(
      mapParsedResponse(
        'contract_audit',
        JSON.stringify({
          aligned: true,
          currentTier: 1,
          recommendedTier: 2,
          rationale: 'r',
          weeklyTarget: 'w',
          guardrails: ['g'],
        })
      ).mode
    ).toBe('contract_audit');

    expect(
      mapParsedResponse(
        'daily_nudge',
        JSON.stringify({
          greeting: 'Hi',
          motivationalMessage: 'You got this',
          todayFocus: 'One walk',
          affirmation: 'I am capable',
        })
      ).mode
    ).toBe('daily_nudge');
  });

  it('throws on empty / invalid / bad shape', () => {
    expect(() => mapParsedResponse('friction', '')).toThrow(AiParseError);
    expect(() => mapParsedResponse('friction', '{bad')).toThrow(AiParseError);
    expect(() =>
      mapParsedResponse('urge_analysis', JSON.stringify({ riskLevel: 'nope' }))
    ).toThrow(/Invalid urge_analysis/);
    expect(() =>
      mapParsedResponse('unknown' as never, '{}')
    ).toThrow(/Unsupported mode/);
  });
});

describe('createGroqChatClient', () => {
  it('posts to Groq and returns content', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"ok":true}' } }],
      }),
    }));
    const client = createGroqChatClient(
      'key',
      fetchImpl as unknown as typeof fetch
    );
    const text = await client.complete({
      system: 'sys',
      user: 'hi',
      model: 'llama-3.3-70b-versatile',
    });
    expect(text).toBe('{"ok":true}');
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('throws on HTTP error and empty content', async () => {
    const bad = createGroqChatClient(
      'k',
      jest.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => 'nope',
      })) as unknown as typeof fetch
    );
    await expect(
      bad.complete({ system: 's', user: 'u', model: 'm' })
    ).rejects.toBeInstanceOf(AiFailureError);

    const empty = createGroqChatClient(
      'k',
      jest.fn(async () => ({
        ok: true,
        json: async () => ({ choices: [{ message: { content: '' } }] }),
      })) as unknown as typeof fetch
    );
    await expect(
      empty.complete({ system: 's', user: 'u', model: 'm' })
    ).rejects.toThrow(/Empty response/);
  });
});

describe('generateIntervention', () => {
  const frictionJson = JSON.stringify({
    headline: 'H',
    reflectionPrompt: 'R',
    delaySeconds: 20,
    alternativeActions: ['walk'],
    valuesReminder: 'V',
  });

  it('returns typed friction via injectable client', async () => {
    const client = {
      complete: jest.fn(async () => frictionJson),
    };
    const result = await generateIntervention(
      { mode: 'friction', currentHour: 21 },
      { client, apiKey: 'k' }
    );
    expect(result.mode).toBe('friction');
    expect(client.complete).toHaveBeenCalled();
  });

  it('returns urge_analysis with audio note', async () => {
    const client = {
      complete: jest.fn(async () =>
        JSON.stringify({
          riskLevel: 'moderate',
          summary: 'elevated',
          cbtExercise: {
            title: 'Grounding',
            instructions: '5-4-3-2-1',
            durationMinutes: 5,
            technique: 'grounding',
          },
        })
      ),
    };
    const result = await generateIntervention(
      {
        mode: 'urge_analysis',
        intensity: 8,
        resisted: true,
        audioBase64: 'AAAA',
        audioMimeType: 'audio/webm',
        profile: {
          displayName: 'Sam',
          primaryHabit: 'vaping',
          category: 'substance',
          currentTier: 2,
          goalStatement: 'quit',
        },
      },
      { client, apiKey: 'k' }
    );
    expect(result.mode).toBe('urge_analysis');
    const calls = client.complete.mock.calls as unknown as Array<
      [{ user: string }]
    >;
    expect(calls[0]![0].user).toMatch(/audio confessional/i);
  });

  it('throws AiConfigError when no key and no client', async () => {
    const original = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    await expect(generateIntervention({ mode: 'friction' })).rejects.toBeInstanceOf(
      AiConfigError
    );
    // alias still works
    await expect(
      generateIntervention({ mode: 'friction' })
    ).rejects.toBeInstanceOf(GeminiConfigError);
    if (original !== undefined) process.env.GROQ_API_KEY = original;
  });

  it('wraps unexpected client errors', async () => {
    const client = {
      complete: jest.fn(async () => {
        throw 'explode';
      }),
    };
    await expect(
      generateIntervention({ mode: 'friction' }, { client, apiKey: 'k' })
    ).rejects.toMatchObject({ message: 'Unknown AI error' });
  });
});
