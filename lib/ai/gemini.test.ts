import {
  GeminiAiError,
  GeminiConfigError,
  GeminiParseError,
  createGenerativeModel,
  formatCaughtError,
  generateIntervention,
  getGeminiApiKey,
  getGeminiModelName,
  mapParsedResponse,
} from '@/lib/ai/gemini';

describe('getGeminiApiKey', () => {
  it('returns trimmed key', () => {
    expect(getGeminiApiKey({ GEMINI_API_KEY: '  abc  ' })).toBe('abc');
  });

  it('reads from process.env by default when key present', () => {
    const original = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'from-process';
    expect(getGeminiApiKey()).toBe('from-process');
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });

  it('throws GeminiConfigError when missing', () => {
    expect(() => getGeminiApiKey({})).toThrow(GeminiConfigError);
    expect(() => getGeminiApiKey({ GEMINI_API_KEY: '  ' })).toThrow(
      /GEMINI_API_KEY/
    );
  });
});

describe('getGeminiModelName', () => {
  it('defaults to gemini-2.5-flash', () => {
    expect(getGeminiModelName({})).toBe('gemini-2.5-flash');
  });

  it('uses override', () => {
    expect(getGeminiModelName({ GEMINI_MODEL: 'gemini-2.0-flash' })).toBe(
      'gemini-2.0-flash'
    );
  });

  it('ignores blank model override', () => {
    expect(getGeminiModelName({ GEMINI_MODEL: '   ' })).toBe('gemini-2.5-flash');
  });

  it('reads process.env model by default', () => {
    const original = process.env.GEMINI_MODEL;
    process.env.GEMINI_MODEL = 'gemini-test';
    expect(getGeminiModelName()).toBe('gemini-test');
    if (original === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = original;
  });
});

describe('createGenerativeModel', () => {
  it('returns a model instance with generateContent', () => {
    const model = createGenerativeModel('fake-key', 'gemini-2.5-flash');
    expect(model).toBeDefined();
    expect(typeof model.generateContent).toBe('function');
  });

  it('defaults model name when omitted or blank', () => {
    expect(createGenerativeModel('fake-key')).toBeDefined();
    expect(createGenerativeModel('fake-key', '  ')).toBeDefined();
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
      expect(res.cbtExercise.title).toBe('Breathe');
    }
  });

  it('strips markdown fences before parse', () => {
    const raw =
      '```json\n{"headline":"H","reflectionPrompt":"R","delaySeconds":20,"alternativeActions":["walk"],"valuesReminder":"V"}\n```';
    const res = mapParsedResponse('friction', raw);
    expect(res.mode).toBe('friction');
    if (res.mode === 'friction') {
      expect(res.friction.headline).toBe('H');
    }
  });

  it('maps excuse_vector, contract_audit, and daily_nudge', () => {
    const excuse = mapParsedResponse(
      'excuse_vector',
      JSON.stringify({
        originalText: 'x',
        distortions: ['rationalization'],
        reframes: ['y'],
        empathyMessage: 'e',
        riskScore: 10,
      })
    );
    expect(excuse.mode).toBe('excuse_vector');

    const audit = mapParsedResponse(
      'contract_audit',
      JSON.stringify({
        aligned: true,
        currentTier: 1,
        recommendedTier: 2,
        rationale: 'r',
        weeklyTarget: 'w',
        guardrails: ['g'],
      })
    );
    expect(audit.mode).toBe('contract_audit');

    const nudge = mapParsedResponse(
      'daily_nudge',
      JSON.stringify({
        greeting: 'Good morning!',
        motivationalMessage: 'You got this.',
        todayFocus: 'No scrolling after 9pm.',
        affirmation: 'I am in control.',
      })
    );
    expect(nudge.mode).toBe('daily_nudge');
    if (nudge.mode === 'daily_nudge') {
      expect(nudge.nudge.greeting).toBe('Good morning!');
    }
  });

  it('throws GeminiParseError on empty / invalid / bad shape', () => {
    expect(() => mapParsedResponse('friction', '')).toThrow(GeminiParseError);
    expect(() => mapParsedResponse('friction', '{bad')).toThrow(GeminiParseError);
    expect(() =>
      mapParsedResponse('urge_analysis', JSON.stringify({ riskLevel: 'nope' }))
    ).toThrow(/Invalid urge_analysis/);
    expect(() =>
      mapParsedResponse('friction', JSON.stringify({ headline: 1 }))
    ).toThrow(/Invalid friction/);
    expect(() =>
      mapParsedResponse('excuse_vector', JSON.stringify({ originalText: 1 }))
    ).toThrow(/Invalid excuse_vector/);
    expect(() =>
      mapParsedResponse('contract_audit', JSON.stringify({ aligned: 'x' }))
    ).toThrow(/Invalid contract_audit/);
    expect(() =>
      mapParsedResponse('daily_nudge', JSON.stringify({ greeting: 1 }))
    ).toThrow(/Invalid daily_nudge/);
    expect(() =>
      mapParsedResponse('unknown' as never, '{}')
    ).toThrow(/Unsupported mode/);
  });

  it('wraps non-Error parse failures', () => {
    jest.spyOn(JSON, 'parse').mockImplementationOnce(() => {
      // Force parseAiJson catch non-Error path via extract returning invalid then mock
      throw 'not-an-error';
    });
    // parseAiJson will catch and rethrow Error — mapParsedResponse sees Error
    expect(() => mapParsedResponse('friction', '{"a":1}')).toThrow();
    jest.restoreAllMocks();
  });
});

describe('generateIntervention', () => {
  const baseUrgePayload = {
    riskLevel: 'moderate',
    summary: 'elevated',
    cbtExercise: {
      title: 'Grounding',
      instructions: '5-4-3-2-1',
      durationMinutes: 5,
      technique: 'grounding',
    },
  };

  function mockModel(text: string, shouldThrow = false) {
    return {
      generateContent: jest.fn(async () => {
        if (shouldThrow) throw new Error('upstream down');
        return { response: { text: () => text } };
      }),
    } as unknown as import('@google/generative-ai').GenerativeModel;
  }

  it('returns typed urge_analysis with audio part', async () => {
    const model = mockModel(JSON.stringify(baseUrgePayload));
    const result = await generateIntervention(
      {
        mode: 'urge_analysis',
        intensity: 8,
        text: 'hard day',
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
      { model, apiKey: 'test-key' }
    );
    expect(result.mode).toBe('urge_analysis');
    expect(model.generateContent).toHaveBeenCalled();
    const callArg = (model.generateContent as jest.Mock).mock.calls[0][0];
    expect(callArg.contents[0].parts.length).toBe(2);
    expect(callArg.generationConfig.responseMimeType).toBe('application/json');
  });

  it('defaults audio mime type when missing', async () => {
    const model = mockModel(JSON.stringify(baseUrgePayload));
    await generateIntervention(
      {
        mode: 'urge_analysis',
        audioBase64: 'BBBB',
      },
      { model, apiKey: 'k' }
    );
    const parts = (model.generateContent as jest.Mock).mock.calls[0][0]
      .contents[0].parts;
    expect(parts[1].inlineData.mimeType).toBe('audio/webm');
  });

  it('omits audio for non-urge modes', async () => {
    const friction = {
      headline: 'Wait',
      reflectionPrompt: 'Reflect',
      delaySeconds: 30,
      alternativeActions: ['tea'],
      valuesReminder: 'family',
    };
    const model = mockModel(JSON.stringify(friction));
    const result = await generateIntervention(
      { mode: 'friction', currentHour: 21, audioBase64: 'ignore' },
      { model, apiKey: 'k' }
    );
    expect(result.mode).toBe('friction');
    const parts = (model.generateContent as jest.Mock).mock.calls[0][0]
      .contents[0].parts;
    expect(parts.length).toBe(1);
  });

  it('throws GeminiAiError when model fails', async () => {
    const model = mockModel('', true);
    await expect(
      generateIntervention({ mode: 'friction' }, { model, apiKey: 'k' })
    ).rejects.toBeInstanceOf(GeminiAiError);
  });

  it('throws GeminiConfigError when no key and no model', async () => {
    const original = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    await expect(
      generateIntervention({ mode: 'friction' })
    ).rejects.toBeInstanceOf(GeminiConfigError);
    if (original !== undefined) process.env.GEMINI_API_KEY = original;
  });

  it('builds model from apiKey when model not injected', async () => {
    const friction = {
      headline: 'H',
      reflectionPrompt: 'R',
      delaySeconds: 10,
      alternativeActions: [],
      valuesReminder: 'V',
    };
    // Spy createGenerativeModel via module mock path: inject by patching prototype is hard;
    // instead provide apiKey and modelName without model — will construct real client
    // that fails network; we assert AI_FAILURE path exercises createGenerativeModel.
    const original = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key-for-create';
    await expect(
      generateIntervention(
        { mode: 'friction' },
        { apiKey: 'test-key-for-create', modelName: 'gemini-2.5-flash' }
      )
    ).rejects.toBeInstanceOf(GeminiAiError);
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
    void friction;
  });

  it('handles profile without optional fields', async () => {
    const model = mockModel(
      JSON.stringify({
        originalText: 'x',
        distortions: [],
        reframes: [],
        empathyMessage: 'e',
        riskScore: 1,
      })
    );
    await generateIntervention(
      { mode: 'excuse_vector', text: 'x', profile: {} },
      { model, apiKey: 'k' }
    );
    expect(model.generateContent).toHaveBeenCalled();
  });

  it('wraps non-Error model failures', async () => {
    const model = {
      generateContent: jest.fn(async () => {
        throw 'explode';
      }),
    } as unknown as import('@google/generative-ai').GenerativeModel;
    await expect(
      generateIntervention({ mode: 'friction' }, { model, apiKey: 'k' })
    ).rejects.toMatchObject({ message: 'Unknown AI error' });
  });

  it('uses modelName option', async () => {
    const model = mockModel(
      JSON.stringify({
        headline: 'H',
        reflectionPrompt: 'R',
        delaySeconds: 10,
        alternativeActions: [],
        valuesReminder: 'V',
      })
    );
    await generateIntervention(
      { mode: 'friction' },
      { model, apiKey: 'k', modelName: 'gemini-2.5-flash' }
    );
    expect(model.generateContent).toHaveBeenCalled();
  });
});
