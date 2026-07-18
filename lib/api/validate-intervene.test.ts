import {
  listInterveneModes,
  parseInterveneBody,
} from '@/lib/api/validate-intervene';

describe('listInterveneModes', () => {
  it('returns all modes', () => {
    expect(listInterveneModes()).toEqual(
      expect.arrayContaining([
        'urge_analysis',
        'friction',
        'excuse_vector',
        'contract_audit',
      ])
    );
  });
});

describe('parseInterveneBody smoke', () => {
  it('accepts friction', () => {
    expect(parseInterveneBody({ mode: 'friction' }).ok).toBe(true);
  });
});
