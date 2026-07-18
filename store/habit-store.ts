/**
 * Zustand store with LocalStorage persistence.
 * No remote database — privacy-first for behavioral health data.
 */

import { create } from 'zustand';
import {
  computeMetrics,
  createDefaultMetrics,
  type ExcuseAnalysis,
  type FrictionPayload,
  type ContractAudit,
  type HabitStore,
  type UrgeLog,
  type UserProfile,
} from '@/types/habit';
import { createId } from '@/lib/utils/id';

export const STORAGE_KEY = 'clarityos-habit-v1';

interface PersistedSlice {
  profile: UserProfile | null;
  logs: UrgeLog[];
  lastFriction: FrictionPayload | null;
  lastExcuseAnalysis: ExcuseAnalysis | null;
  lastContractAudit: ContractAudit | null;
}

/** Resolve storage; null when unavailable (SSR / private mode without localStorage). */
export function getStorage(
  storage?: Storage | null
): Storage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** Load persisted state; returns null if missing/corrupt. */
export function loadPersistedState(
  storage?: Storage | null
): PersistedSlice | null {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSlice;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      profile: parsed.profile ?? null,
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      lastFriction: parsed.lastFriction ?? null,
      lastExcuseAnalysis: parsed.lastExcuseAnalysis ?? null,
      lastContractAudit: parsed.lastContractAudit ?? null,
    };
  } catch {
    return null;
  }
}

/** Persist a slice of store state to LocalStorage. */
export function persistState(
  slice: PersistedSlice,
  storage?: Storage | null
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(slice));
  } catch {
    // QuotaExceeded or private mode — fail silently; in-memory still works
  }
}

function toPersisted(state: {
  profile: UserProfile | null;
  logs: UrgeLog[];
  lastFriction: FrictionPayload | null;
  lastExcuseAnalysis: ExcuseAnalysis | null;
  lastContractAudit: ContractAudit | null;
}): PersistedSlice {
  return {
    profile: state.profile,
    logs: state.logs,
    lastFriction: state.lastFriction,
    lastExcuseAnalysis: state.lastExcuseAnalysis,
    lastContractAudit: state.lastContractAudit,
  };
}

export const useHabitStore = create<HabitStore>((set, get) => ({
  profile: null,
  logs: [],
  metrics: createDefaultMetrics(),
  lastFriction: null,
  lastExcuseAnalysis: null,
  lastContractAudit: null,
  isHydrated: false,

  hydrate: () => {
    const persisted = loadPersistedState();
    if (persisted) {
      set({
        ...persisted,
        metrics: computeMetrics(persisted.logs),
        isHydrated: true,
      });
    } else {
      set({ isHydrated: true });
    }
  },

  setProfile: (profile) => {
    set({ profile });
    persistState(toPersisted(get()));
  },

  updateProfile: (partial) => {
    const current = get().profile;
    if (!current) {
      // Create a minimal profile if none exists
      const next: UserProfile = {
        id: partial.id ?? 'user-local',
        displayName: partial.displayName ?? 'Friend',
        primaryHabit: partial.primaryHabit ?? '',
        category: partial.category ?? 'other',
        goalStatement: partial.goalStatement ?? '',
        highRiskHours: partial.highRiskHours ?? [20, 21, 22],
        currentTier: partial.currentTier ?? 1,
        startedAt: partial.startedAt ?? new Date().toISOString(),
        preferredSupport: partial.preferredSupport ?? 'CBT',
      };
      set({ profile: next });
    } else {
      set({ profile: { ...current, ...partial } });
    }
    persistState(toPersisted(get()));
  },

  addLog: (logInput) => {
    const log: UrgeLog = {
      id: logInput.id ?? createId('log'),
      timestamp: logInput.timestamp ?? new Date().toISOString(),
      intensity: logInput.intensity,
      trigger: logInput.trigger,
      notes: logInput.notes,
      riskLevel: logInput.riskLevel,
      hasAudio: logInput.hasAudio,
      cbtExercise: logInput.cbtExercise,
      resisted: logInput.resisted,
    };
    const logs = [...get().logs, log];
    set({ logs, metrics: computeMetrics(logs) });
    persistState(toPersisted(get()));
  },

  updateLog: (id, partial) => {
    const logs = get().logs.map((l) =>
      l.id === id ? { ...l, ...partial } : l
    );
    set({ logs, metrics: computeMetrics(logs) });
    persistState(toPersisted(get()));
  },

  removeLog: (id) => {
    const logs = get().logs.filter((l) => l.id !== id);
    set({ logs, metrics: computeMetrics(logs) });
    persistState(toPersisted(get()));
  },

  setLastFriction: (friction) => {
    set({ lastFriction: friction });
    persistState(toPersisted(get()));
  },

  setLastExcuseAnalysis: (analysis) => {
    set({ lastExcuseAnalysis: analysis });
    persistState(toPersisted(get()));
  },

  setLastContractAudit: (audit) => {
    set({ lastContractAudit: audit });
    persistState(toPersisted(get()));
  },

  recomputeMetrics: () => {
    set({ metrics: computeMetrics(get().logs) });
  },

  resetAll: () => {
    set({
      profile: null,
      logs: [],
      metrics: createDefaultMetrics(),
      lastFriction: null,
      lastExcuseAnalysis: null,
      lastContractAudit: null,
      isHydrated: true,
    });
    clearPersistedState();
  },
}));

/** Remove persisted slice; swallows storage errors. */
export function clearPersistedState(storage?: Storage | null): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // ignore private-mode / blocked storage
  }
}
