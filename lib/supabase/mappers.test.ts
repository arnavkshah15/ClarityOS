import {
  profileFromRow,
  profileToRow,
  urgeLogFromRow,
  urgeLogToRow,
} from '@/lib/supabase/mappers';
import { createEmptyProfile } from '@/types/habit';

describe('profile mappers', () => {
  it('round-trips profile fields', () => {
    const profile = createEmptyProfile({
      id: 'u1',
      displayName: 'A',
      primaryHabit: 'scrolling',
      category: 'digital',
      currentTier: 2,
    });
    const row = profileToRow('u1', profile);
    expect(row.user_id).toBe('u1');
    expect(row.primary_habit).toBe('scrolling');
    const back = profileFromRow({
      ...row,
      last_friction: null,
      last_excuse_analysis: null,
      last_contract_audit: null,
    });
    expect(back.displayName).toBe('A');
    expect(back.category).toBe('digital');
    expect(back.currentTier).toBe(2);
  });

  it('handles missing high_risk_hours', () => {
    const p = profileFromRow({
      user_id: 'x',
      display_name: '',
      primary_habit: '',
      category: 'other',
      goal_statement: '',
      high_risk_hours: null,
      current_tier: 1,
      started_at: '2020-01-01T00:00:00.000Z',
      preferred_support: 'CBT',
      last_friction: null,
      last_excuse_analysis: null,
      last_contract_audit: null,
    });
    expect(p.highRiskHours).toEqual([20, 21, 22]);
    expect(p.displayName).toBe('Friend');
  });
});

describe('urge log mappers', () => {
  it('round-trips logs', () => {
    const log = {
      id: 'l1',
      timestamp: '2020-01-01T00:00:00.000Z',
      intensity: 7,
      trigger: 'stress',
      notes: 'n',
      riskLevel: 'moderate' as const,
      hasAudio: true,
      cbtExercise: {
        title: 't',
        instructions: 'i',
        durationMinutes: 2,
        technique: 'x',
      },
      resisted: false,
    };
    const row = urgeLogToRow('u1', log);
    expect(row.user_id).toBe('u1');
    expect(row.has_audio).toBe(true);
    const back = urgeLogFromRow(row);
    expect(back.resisted).toBe(false);
    expect(back.cbtExercise?.title).toBe('t');
    expect(back.trigger).toBe('stress');
  });
});
