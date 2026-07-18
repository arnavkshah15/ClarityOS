import {
  SYSTEM_INSTRUCTION,
  buildUserPrompt,
  getSchemaForMode,
  isRiskLevel,
  urgeAnalysisSchema,
  frictionSchema,
  excuseVectorSchema,
  contractAuditSchema,
  dailyNudgeSchema,
  validateUrgeAnalysis,
  validateFriction,
  validateExcuseAnalysis,
  validateContractAudit,
  validateDailyNudge,
} from '@/lib/ai/schemas';
import type { InterveneMode } from '@/types/habit';

describe('SYSTEM_INSTRUCTION', () => {
  it('requires raw JSON and forbids markdown', () => {
    expect(SYSTEM_INSTRUCTION).toMatch(/raw, valid JSON/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/Do NOT wrap/i);
  });
});

describe('getSchemaForMode', () => {
  const modes: InterveneMode[] = [
    'urge_analysis',
    'friction',
    'excuse_vector',
    'contract_audit',
    'daily_nudge',
  ];

  it.each(modes)('returns a schema object for %s', (mode) => {
    const schema = getSchemaForMode(mode);
    expect(schema).toBeDefined();
    expect(typeof schema).toBe('object');
  });

  it('maps known schemas', () => {
    expect(getSchemaForMode('urge_analysis')).toBe(urgeAnalysisSchema);
    expect(getSchemaForMode('friction')).toBe(frictionSchema);
    expect(getSchemaForMode('excuse_vector')).toBe(excuseVectorSchema);
    expect(getSchemaForMode('contract_audit')).toBe(contractAuditSchema);
    expect(getSchemaForMode('daily_nudge')).toBe(dailyNudgeSchema);
  });

  it('throws on unsupported mode', () => {
    expect(() =>
      getSchemaForMode('nope' as InterveneMode)
    ).toThrow(/Unsupported intervene mode/);
    expect(() =>
      buildUserPrompt({ mode: 'nope' as InterveneMode })
    ).toThrow(/Unsupported intervene mode/);
  });
});

describe('buildUserPrompt', () => {
  it('builds urge_analysis prompt for resisting', () => {
    const p = buildUserPrompt({
      mode: 'urge_analysis',
      intensity: 7,
      text: 'stressed',
      profileSummary: 'habit=smoking',
      resisted: true,
    });
    expect(p).toMatch(/Urge intensity/);
    expect(p).toMatch(/stressed/);
    expect(p).toMatch(/habit=smoking/);
    expect(p).toMatch(/resisting/i);
    expect(p).toMatch(/holding on|Reinforce/i);
  });

  it('builds urge_analysis prompt for slip with different coaching', () => {
    const p = buildUserPrompt({
      mode: 'urge_analysis',
      intensity: 9,
      resisted: false,
    });
    expect(p).toMatch(/slipped/i);
    expect(p).toMatch(/self-compassion|Do NOT shame/i);
    expect(p).toMatch(/No text notes/);
  });

  it('handles missing text and intensity for urge', () => {
    const p = buildUserPrompt({ mode: 'urge_analysis' });
    expect(p).toMatch(/unknown/);
    expect(p).toMatch(/outcome unknown/i);
  });

  it('builds daily_nudge with and without text/hour', () => {
    const withCtx = buildUserPrompt({
      mode: 'daily_nudge',
      currentHour: 9,
      text: 'morning',
      profileSummary: 'habit=x',
    });
    expect(withCtx).toMatch(/Current hour: 9/);
    expect(withCtx).toMatch(/morning/);
    const bare = buildUserPrompt({ mode: 'daily_nudge' });
    expect(bare).toMatch(/daily nudge/i);
  });

  it('builds friction prompt', () => {
    const p = buildUserPrompt({
      mode: 'friction',
      currentHour: 21,
      text: 'evening',
    });
    expect(p).toMatch(/Current hour: 21/);
    expect(p).toMatch(/evening/);
    expect(p).toMatch(/speedbump/);
  });

  it('builds friction without optional text', () => {
    const p = buildUserPrompt({ mode: 'friction', currentHour: 9 });
    expect(p).toMatch(/Current hour: 9/);
    expect(p).not.toMatch(/Additional context/);
  });

  it('builds excuse and contract with empty text defaults', () => {
    expect(buildUserPrompt({ mode: 'excuse_vector' })).toMatch(/Excuse/);
    expect(buildUserPrompt({ mode: 'contract_audit' })).toMatch(/Goal/);
  });

  it('builds excuse_vector prompt', () => {
    const p = buildUserPrompt({
      mode: 'excuse_vector',
      text: 'just once',
    });
    expect(p).toMatch(/just once/);
    expect(p).toMatch(/distortions/);
  });

  it('builds contract_audit prompt', () => {
    const p = buildUserPrompt({
      mode: 'contract_audit',
      text: 'cut back weekly',
    });
    expect(p).toMatch(/cut back weekly/);
    expect(p).toMatch(/tiered reduction/);
  });

  it('builds daily_nudge prompt', () => {
    const p = buildUserPrompt({
      mode: 'daily_nudge',
      currentHour: 8,
      text: 'morning context',
    });
    expect(p).toMatch(/Current hour: 8/);
    expect(p).toMatch(/morning context/);
    expect(p).toMatch(/daily nudge/);
  });

  it('builds daily_nudge prompt without optional text', () => {
    const p = buildUserPrompt({ mode: 'daily_nudge', currentHour: 9 });
    expect(p).toMatch(/Current hour: 9/);
    expect(p).toMatch(/daily nudge/);
  });

  it('uses anonymous context when profile missing', () => {
    const p = buildUserPrompt({ mode: 'friction' });
    expect(p).toMatch(/anonymous local profile/);
  });
});

describe('isRiskLevel', () => {
  it('accepts valid levels', () => {
    expect(isRiskLevel('low')).toBe(true);
    expect(isRiskLevel('crisis')).toBe(true);
  });
  it('rejects invalid', () => {
    expect(isRiskLevel('extreme')).toBe(false);
    expect(isRiskLevel(1)).toBe(false);
  });
});

describe('validators', () => {
  const goodExercise = {
    title: 'Box breathing',
    instructions: 'In 4 hold 4 out 4',
    durationMinutes: 3,
    technique: 'breathing',
  };

  it('validateUrgeAnalysis accepts valid payload', () => {
    expect(
      validateUrgeAnalysis({
        riskLevel: 'moderate',
        summary: 'ok',
        cbtExercise: goodExercise,
      })
    ).toBe(true);
  });

  it('validateUrgeAnalysis rejects bad shapes', () => {
    expect(validateUrgeAnalysis(null)).toBe(false);
    expect(validateUrgeAnalysis({})).toBe(false);
    expect(
      validateUrgeAnalysis({
        riskLevel: 'nope',
        summary: 'x',
        cbtExercise: goodExercise,
      })
    ).toBe(false);
    expect(
      validateUrgeAnalysis({
        riskLevel: 'low',
        summary: 1,
        cbtExercise: goodExercise,
      })
    ).toBe(false);
    expect(
      validateUrgeAnalysis({
        riskLevel: 'low',
        summary: 's',
        cbtExercise: { title: 't' },
      })
    ).toBe(false);
  });

  it('validateFriction accepts and rejects', () => {
    expect(
      validateFriction({
        headline: 'Pause',
        reflectionPrompt: 'Why now?',
        delaySeconds: 30,
        alternativeActions: ['walk'],
        valuesReminder: 'health',
      })
    ).toBe(true);
    expect(validateFriction(null)).toBe(false);
    expect(
      validateFriction({
        headline: 'P',
        reflectionPrompt: 'R',
        delaySeconds: '30',
        alternativeActions: ['a'],
        valuesReminder: 'v',
      })
    ).toBe(false);
    expect(
      validateFriction({
        headline: 'P',
        reflectionPrompt: 'R',
        delaySeconds: 30,
        alternativeActions: [1],
        valuesReminder: 'v',
      })
    ).toBe(false);
  });

  it('validateExcuseAnalysis accepts and rejects', () => {
    expect(
      validateExcuseAnalysis({
        originalText: 'x',
        distortions: ['rationalization'],
        reframes: ['y'],
        empathyMessage: 'ok',
        riskScore: 40,
      })
    ).toBe(true);
    expect(validateExcuseAnalysis(null)).toBe(false);
    expect(
      validateExcuseAnalysis({
        originalText: 'x',
        distortions: [],
        reframes: [],
        empathyMessage: 'ok',
        riskScore: 'high',
      })
    ).toBe(false);
  });

  it('validateContractAudit accepts and rejects', () => {
    expect(
      validateContractAudit({
        aligned: true,
        currentTier: 2,
        recommendedTier: 3,
        rationale: 'r',
        weeklyTarget: 'w',
        guardrails: ['g'],
      })
    ).toBe(true);
    expect(validateContractAudit(null)).toBe(false);
    expect(
      validateContractAudit({
        aligned: 'yes',
        currentTier: 2,
        recommendedTier: 3,
        rationale: 'r',
        weeklyTarget: 'w',
        guardrails: ['g'],
      })
    ).toBe(false);
    expect(
      validateContractAudit({
        aligned: true,
        currentTier: 2,
        recommendedTier: 3,
        rationale: 'r',
        weeklyTarget: 'w',
        guardrails: [1],
      })
    ).toBe(false);
  });

  it('validateDailyNudge accepts valid payload', () => {
    expect(
      validateDailyNudge({
        greeting: 'Good morning!',
        motivationalMessage: 'You can do this.',
        todayFocus: 'Avoid scrolling after 9pm.',
        affirmation: 'I am in control.',
      })
    ).toBe(true);
  });

  it('validateDailyNudge rejects bad shapes', () => {
    expect(validateDailyNudge(null)).toBe(false);
    expect(validateDailyNudge({})).toBe(false);
    expect(
      validateDailyNudge({
        greeting: 'Hi',
        motivationalMessage: 'Great',
        todayFocus: 'Focus',
        // affirmation missing
      })
    ).toBe(false);
    expect(
      validateDailyNudge({
        greeting: 1,
        motivationalMessage: 'ok',
        todayFocus: 'ok',
        affirmation: 'ok',
      })
    ).toBe(false);
  });

  it('validateUrgeAnalysis rejects missing cbtExercise object', () => {
    expect(
      validateUrgeAnalysis({
        riskLevel: 'low',
        summary: 's',
        cbtExercise: null,
      })
    ).toBe(false);
  });

  it('validateFriction rejects missing fields', () => {
    expect(
      validateFriction({
        headline: 'h',
        reflectionPrompt: 'r',
        delaySeconds: 1,
        alternativeActions: ['a'],
        // valuesReminder missing
      })
    ).toBe(false);
  });
});
