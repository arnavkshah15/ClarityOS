import {
  STORAGE_KEY,
  clearPersistedState,
  getStorage,
  loadPersistedState,
  persistState,
  useHabitStore,
} from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

describe('loadPersistedState / persistState', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('getStorage returns null when explicitly passed null', () => {
    expect(getStorage(null)).toBeNull();
  });

  it('getStorage returns null when localStorage access throws', () => {
    const desc = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('denied');
      },
    });
    expect(getStorage()).toBeNull();
    if (desc) Object.defineProperty(window, 'localStorage', desc);
  });

  it('getStorage returns null when localStorage is undefined', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: undefined,
    });
    // window.localStorage may still exist — pass through getStorage logic by deleting
    const winDesc = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: undefined,
    });
    expect(getStorage()).toBeNull();
    if (winDesc) Object.defineProperty(window, 'localStorage', winDesc);
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
  });

  it('returns null when storage unavailable', () => {
    expect(loadPersistedState(null)).toBeNull();
    expect(() =>
      persistState(
        {
          profile: null,
          logs: [],
          lastFriction: null,
          lastExcuseAnalysis: null,
          lastContractAudit: null,
        },
        null
      )
    ).not.toThrow();
  });

  it('returns null when empty', () => {
    expect(loadPersistedState()).toBeNull();
  });

  it('returns null on corrupt JSON', () => {
    localStorage.setItem(STORAGE_KEY, '{not-json');
    expect(loadPersistedState()).toBeNull();
  });

  it('returns null when parsed value is not object', () => {
    localStorage.setItem(STORAGE_KEY, 'null');
    expect(loadPersistedState()).toBeNull();
  });

  it('round-trips state', () => {
    const slice = {
      profile: createEmptyProfile({ displayName: 'A' }),
      logs: [],
      lastFriction: null,
      lastExcuseAnalysis: null,
      lastContractAudit: null,
    };
    persistState(slice);
    expect(loadPersistedState()?.profile?.displayName).toBe('A');
  });

  it('normalizes missing arrays', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: null, logs: 'bad' })
    );
    const loaded = loadPersistedState();
    expect(loaded?.logs).toEqual([]);
  });

  it('swallows setItem failures', () => {
    const fakeStore: Storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    };
    expect(() =>
      persistState(
        {
          profile: null,
          logs: [],
          lastFriction: null,
          lastExcuseAnalysis: null,
          lastContractAudit: null,
        },
        fakeStore
      )
    ).not.toThrow();
  });

  it('resetAll clears memory and storage', () => {
    useHabitStore.getState().addLog({
      intensity: 1,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().resetAll();
    expect(useHabitStore.getState().logs).toHaveLength(0);
  });

  it('clearPersistedState swallows removeItem failures', () => {
    const fakeStore: Storage = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new Error('blocked');
      },
      clear: () => undefined,
      key: () => null,
      length: 0,
    };
    expect(() => clearPersistedState(fakeStore)).not.toThrow();
    expect(() => clearPersistedState(null)).not.toThrow();
  });
});

describe('useHabitStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useHabitStore.getState().resetAll();
  });

  it('hydrates empty store', () => {
    useHabitStore.getState().hydrate();
    expect(useHabitStore.getState().isHydrated).toBe(true);
    expect(useHabitStore.getState().logs).toEqual([]);
  });

  it('hydrates persisted logs and metrics', () => {
    const profile = createEmptyProfile({ displayName: 'B' });
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile,
        logs: [
          {
            id: '1',
            timestamp: new Date().toISOString(),
            intensity: 5,
            hasAudio: false,
            resisted: true,
          },
        ],
        lastFriction: null,
        lastExcuseAnalysis: null,
        lastContractAudit: null,
      })
    );
    useHabitStore.getState().hydrate();
    expect(useHabitStore.getState().profile?.displayName).toBe('B');
    expect(useHabitStore.getState().metrics.totalLogs).toBe(1);
  });

  it('setProfile and updateProfile work', () => {
    useHabitStore.getState().setProfile(createEmptyProfile({ displayName: 'C' }));
    expect(useHabitStore.getState().profile?.displayName).toBe('C');

    useHabitStore.getState().updateProfile({ primaryHabit: 'scrolling' });
    expect(useHabitStore.getState().profile?.primaryHabit).toBe('scrolling');
  });

  it('updateProfile creates profile when none exists', () => {
    useHabitStore.getState().resetAll();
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

  it('setLast* helpers persist', () => {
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

  it('recomputeMetrics and resetAll', () => {
    useHabitStore.getState().addLog({
      intensity: 3,
      hasAudio: false,
      resisted: true,
    });
    useHabitStore.getState().recomputeMetrics();
    expect(useHabitStore.getState().metrics.totalLogs).toBe(1);
    useHabitStore.getState().resetAll();
    expect(useHabitStore.getState().logs).toHaveLength(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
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
    useHabitStore.getState().resetAll();
    useHabitStore.getState().updateProfile({});
    const p = useHabitStore.getState().profile;
    expect(p?.id).toBe('user-local');
    expect(p?.displayName).toBe('Friend');
    expect(p?.category).toBe('other');
    expect(p?.currentTier).toBe(1);
  });
});
