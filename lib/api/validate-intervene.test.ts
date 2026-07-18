import {
  listInterveneModes,
  parseInterveneBody,
} from '@/lib/api/validate-intervene';

describe('listInterveneModes', () => {
  it('returns all modes including daily_nudge', () => {
    expect(listInterveneModes()).toEqual(
      expect.arrayContaining([
        'urge_analysis',
        'friction',
        'excuse_vector',
        'contract_audit',
        'daily_nudge',
      ])
    );
  });

  it('returns 5 modes', () => {
    expect(listInterveneModes()).toHaveLength(5);
  });
});

describe('parseInterveneBody smoke', () => {
  it('accepts friction', () => {
    expect(parseInterveneBody({ mode: 'friction' }).ok).toBe(true);
  });

  it('accepts daily_nudge', () => {
    expect(parseInterveneBody({ mode: 'daily_nudge' }).ok).toBe(true);
  });

  it('accepts resisted boolean and rejects invalid type', () => {
    const ok = parseInterveneBody({
      mode: 'urge_analysis',
      resisted: false,
      intensity: 5,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.resisted).toBe(false);

    expect(
      parseInterveneBody({ mode: 'urge_analysis', resisted: 'yes' }).ok
    ).toBe(false);
  });
});
