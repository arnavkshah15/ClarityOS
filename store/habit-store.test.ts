import {
  __setSupabaseUserIdForTests,
  useHabitStore,
} from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

jest.mock('@/lib/supabase/client', () => ({
  isSupabaseConfigured: jest.fn(() => false),
  getSupabaseBrowserClient: jest.fn(() => null),
}));

jest.mock('@/lib/supabase/data', () => ({
  ensureAuthUser: jest.fn(),
  fetchHabitSnapshot: jest.fn(),
  upsertProfile: jest.fn(async () => ({})),
  insertUrgeLog: jest.fn(async () => ({})),
  patchUrgeLog: jest.fn(async () => ({})),
  deleteUrgeLog: jest.fn(async () => ({})),
  deleteAllUserData: jest.fn(async () => ({})),
  updateAiCache: jest.fn(async () => ({})),
}));

import { isSupabaseConfigured, getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  ensureAuthUser,
  fetchHabitSnapshot,
  insertUrgeLog,
  upsertProfile,
  deleteAllUserData,
} from '@/lib/supabase/data';

const mockIsConfigured = isSupabaseConfigured as jest.MockedFunction<
  typeof isSupabaseConfigured
>;
const mockGetClient = getSupabaseBrowserClient as jest.MockedFunction<
  typeof getSupabaseBrowserClient
>;
const mockEnsureAuth = ensureAuthUser as jest.MockedFunction<typeof ensureAuthUser>;
const mockFetchSnap = fetchHabitSnapshot as jest.MockedFunction<
  typeof fetchHabitSnapshot
>;
const mockInsertLog = insertUrgeLog as jest.MockedFunction<typeof insertUrgeLog>;
const mockUpsert = upsertProfile as jest.MockedFunction<typeof upsertProfile>;
const mockDeleteAll = deleteAllUserData as jest.MockedFunction<
  typeof deleteAllUserData
>;

describe('useHabitStore (Supabase-only)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsConfigured.mockReturnValue(false);
    mockGetClient.mockReturnValue(null);
    __setSupabaseUserIdForTests(null);
    useHabitStore.getState().clearSessionState();
    // remove leftover legacy key if any
    try {
      localStorage.removeItem('clarityos-habit-v1');
    } catch {
      /* ignore */
    }
  });

  it('hydrates empty when Supabase is not configured', () => {
    useHabitStore.getState().hydrate();
    expect(useHabitStore.getState().isHydrated).toBe(true);
    expect(useHabitStore.getState().logs).toEqual([]);
    expect(useHabitStore.getState().profile).toBeNull();
  });

  it('does not read legacy LocalStorage habit blobs', () => {
    localStorage.setItem(
      'clarityos-habit-v1',
      JSON.stringify({
        profile: createEmptyProfile({ displayName: 'Legacy' }),
        logs: [
          {
            id: '1',
            timestamp: new Date().toISOString(),
            intensity: 5,
            hasAudio: false,
            resisted: true,
          },
        ],
      })
    );
    useHabitStore.getState().hydrate();
    expect(useHabitStore.getState().profile).toBeNull();
    expect(useHabitStore.getState().logs).toEqual([]);
    // legacy key is purged
    expect(localStorage.getItem('clarityos-habit-v1')).toBeNull();
  });

  it('hydrates from Supabase when signed in', async () => {
    mockIsConfigured.mockReturnValue(true);
    const client = { auth: {} } as never;
    mockGetClient.mockReturnValue(client);
    mockEnsureAuth.mockResolvedValue({ userId: 'user-1' });
    mockFetchSnap.mockResolvedValue({
      userId: 'user-1',
      profile: createEmptyProfile({
        id: 'user-1',
        displayName: 'Cloud',
        primaryHabit: 'scrolling',
      }),
      logs: [
        {
          id: 'log-1',
          timestamp: '2024-01-01T00:00:00.000Z',
          intensity: 3,
          hasAudio: false,
          resisted: true,
        },
      ],
      lastFriction: null,
      lastExcuseAnalysis: null,
      lastContractAudit: null,
    });

    useHabitStore.getState().hydrate();
    await Promise.resolve();
    await Promise.resolve();

    expect(useHabitStore.getState().isHydrated).toBe(true);
    expect(useHabitStore.getState().profile?.displayName).toBe('Cloud');
    expect(useHabitStore.getState().metrics.totalLogs).toBe(1);
  });

  it('hydrates empty when not signed in', async () => {
    mockIsConfigured.mockReturnValue(true);
    mockGetClient.mockReturnValue({ auth: {} } as never);
    mockEnsureAuth.mockResolvedValue({ error: 'Not signed in' });

    useHabitStore.getState().hydrate();
    await Promise.resolve();
    await Promise.resolve();

    expect(useHabitStore.getState().isHydrated).toBe(true);
    expect(useHabitStore.getState().profile).toBeNull();
  });

  it('setProfile and updateProfile work in memory', () => {
    useHabitStore.getState().setProfile(createEmptyProfile({ displayName: 'C' }));
    expect(useHabitStore.getState().profile?.displayName).toBe('C');

    useHabitStore.getState().updateProfile({ primaryHabit: 'scrolling' });
    expect(useHabitStore.getState().profile?.primaryHabit).toBe('scrolling');
  });

  it('updateProfile creates profile when none exists', () => {
    useHabitStore.getState().clearSessionState();
    useHabitStore.getState().updateProfile({ displayName: 'New' });
    expect(useHabitStore.getState().profile?.displayName).toBe('New');
  });

  it('addLog / updateLog / removeLog recompute metrics', () => {
    useHabitStore.getState().addLog({
      intensity: 4,
      hasAudio: false,
      resisted: true,
    });
    const id = useHabitStore.getState().logs[0].id;
    expect(useHabitStore.getState().metrics.totalLogs).toBe(1);

    useHabitStore.getState().updateLog(id, { intensity: 9 });
    expect(useHabitStore.getState().logs[0].intensity).toBe(9);

    useHabitStore.getState().removeLog(id);
    expect(useHabitStore.getState().logs).toHaveLength(0);
  });

  it('writes logs to Supabase when user id is set', async () => {
    __setSupabaseUserIdForTests('user-1');
    mockGetClient.mockReturnValue({ from: jest.fn() } as never);

    useHabitStore.getState().addLog({
      id: 'custom',
      intensity: 2,
      hasAudio: false,
      resisted: true,
    });
    await Promise.resolve();

    expect(mockInsertLog).toHaveBeenCalled();
    expect(mockInsertLog.mock.calls[0]![1]).toBe('user-1');
    expect(mockInsertLog.mock.calls[0]![2].id).toBe('custom');
  });

  it('syncs profile to remote when signed in', async () => {
    __setSupabaseUserIdForTests('user-1');
    mockGetClient.mockReturnValue({ from: jest.fn() } as never);

    useHabitStore
      .getState()
      .setProfile(createEmptyProfile({ id: 'user-1', displayName: 'Remote' }));
    await Promise.resolve();

    expect(mockUpsert).toHaveBeenCalled();
  });

  it('setLast* helpers update memory', () => {
    useHabitStore.getState().setLastFriction({
      headline: 'H',
      reflectionPrompt: 'R',
      delaySeconds: 10,
      alternativeActions: [],
      valuesReminder: 'V',
    });
    useHabitStore.getState().setLastExcuseAnalysis({
      originalText: 'x',
      distortions: [],
      reframes: [],
      empathyMessage: 'e',
      riskScore: 1,
    });
    useHabitStore.getState().setLastContractAudit({
      aligned: true,
      currentTier: 1,
      recommendedTier: 2,
      rationale: 'r',
      weeklyTarget: 'w',
      guardrails: [],
    });
    expect(useHabitStore.getState().lastFriction?.headline).toBe('H');
    expect(useHabitStore.getState().lastExcuseAnalysis?.originalText).toBe('x');
    expect(useHabitStore.getState().lastContractAudit?.aligned).toBe(true);
  });

  it('recomputeMetrics and resetAll clear memory', () => {
    useHabitStore.getState().addLog({
      intensity: 3,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().recomputeMetrics();
    expect(useHabitStore.getState().metrics.totalLogs).toBe(1);
    useHabitStore.getState().resetAll();
    expect(useHabitStore.getState().logs).toHaveLength(0);
  });

  it('resetAll deletes remote data when signed in', async () => {
    __setSupabaseUserIdForTests('user-1');
    mockGetClient.mockReturnValue({ from: jest.fn() } as never);
    useHabitStore.getState().addLog({
      intensity: 1,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().resetAll();
    await Promise.resolve();
    expect(mockDeleteAll).toHaveBeenCalledWith(expect.anything(), 'user-1');
    expect(useHabitStore.getState().logs).toHaveLength(0);
  });

  it('clearSessionState does not delete remote data', async () => {
    __setSupabaseUserIdForTests('user-1');
    mockGetClient.mockReturnValue({ from: jest.fn() } as never);
    useHabitStore.getState().addLog({
      intensity: 1,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().clearSessionState();
    await Promise.resolve();
    expect(mockDeleteAll).not.toHaveBeenCalled();
    expect(useHabitStore.getState().logs).toHaveLength(0);
  });

  it('addLog accepts custom id and timestamp', () => {
    useHabitStore.getState().addLog({
      id: 'custom',
      timestamp: '2020-01-01T00:00:00.000Z',
      intensity: 1,
      hasAudio: true,
      resisted: false,
      notes: 'n',
      trigger: 't',
    });
    expect(useHabitStore.getState().logs[0].id).toBe('custom');
  });

  it('updateLog no-ops identity for unknown id', () => {
    useHabitStore.getState().addLog({
      id: 'keep',
      intensity: 2,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().updateLog('missing', { intensity: 9 });
    expect(useHabitStore.getState().logs[0].intensity).toBe(2);
  });

  it('updateProfile fills defaults for partial without current', () => {
    useHabitStore.getState().clearSessionState();
    useHabitStore.getState().updateProfile({});
    const p = useHabitStore.getState().profile;
    expect(p?.id).toBe('user-pending');
    expect(p?.displayName).toBe('Friend');
    expect(p?.category).toBe('other');
    expect(p?.currentTier).toBe(1);
  });
});
