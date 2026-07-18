/**
 * Zustand habit store — Supabase is the only persistence for user data.
 * Session tokens still use browser storage via the Supabase client (auth only).
 * Habit profile, logs, and AI cache are never written to LocalStorage.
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
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import {
  deleteAllUserData,
  deleteUrgeLog,
  ensureAuthUser,
  fetchHabitSnapshot,
  insertUrgeLog,
  patchUrgeLog,
  updateAiCache,
  upsertProfile,
} from '@/lib/supabase/data';

/** Active Supabase user id after a successful hydrate. */
let supabaseUserId: string | null = null;

export function getSupabaseUserId(): string | null {
  return supabaseUserId;
}

export function __setSupabaseUserIdForTests(id: string | null): void {
  supabaseUserId = id;
}

function emptyHydrated(): Partial<HabitStore> {
  return {
    profile: null,
    logs: [],
    metrics: createDefaultMetrics(),
    lastFriction: null,
    lastExcuseAnalysis: null,
    lastContractAudit: null,
    isHydrated: true,
  };
}

async function syncProfileToRemote(get: () => HabitStore): Promise<void> {
  const client = getSupabaseBrowserClient();
  const userId = supabaseUserId;
  const profile = get().profile;
  if (!client || !userId || !profile) return;

  const withUserId = { ...profile, id: userId };
  await upsertProfile(client, userId, withUserId, {
    lastFriction: get().lastFriction,
    lastExcuseAnalysis: get().lastExcuseAnalysis,
    lastContractAudit: get().lastContractAudit,
  });
}

/** Drop any leftover habit blob from older LocalStorage-based builds. */
function purgeLegacyLocalHabitBlob(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem('clarityos-habit-v1');
  } catch {
    // private mode / blocked storage
  }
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
    purgeLegacyLocalHabitBlob();

    if (typeof window === 'undefined') {
      set(emptyHydrated());
      return;
    }

    if (!isSupabaseConfigured()) {
      supabaseUserId = null;
      set(emptyHydrated());
      return;
    }

    void (async () => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        supabaseUserId = null;
        set(emptyHydrated());
        return;
      }

      const auth = await ensureAuthUser(client);
      if (!('userId' in auth)) {
        // Not signed in — shell shows login; do not load any local habit data
        supabaseUserId = null;
        set(emptyHydrated());
        return;
      }

      supabaseUserId = auth.userId;
      const snap = await fetchHabitSnapshot(client, auth.userId);
      if ('error' in snap) {
        console.warn('[ClarityOS] Supabase load failed:', snap.error);
        set(emptyHydrated());
        return;
      }

      set({
        profile: snap.profile,
        logs: snap.logs,
        lastFriction: snap.lastFriction,
        lastExcuseAnalysis: snap.lastExcuseAnalysis,
        lastContractAudit: snap.lastContractAudit,
        metrics: computeMetrics(snap.logs),
        isHydrated: true,
      });
    })();
  },

  setProfile: (profile) => {
    const userId = supabaseUserId;
    const next = userId ? { ...profile, id: userId } : profile;
    set({ profile: next });
    void syncProfileToRemote(get);
  },

  updateProfile: (partial) => {
    const current = get().profile;
    const userId = supabaseUserId;
    if (!current) {
      const next: UserProfile = {
        id: userId ?? partial.id ?? 'user-pending',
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
      set({
        profile: {
          ...current,
          ...partial,
          id: userId ?? current.id,
        },
      });
    }
    void syncProfileToRemote(get);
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

    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void insertUrgeLog(client, userId, log);
    }
  },

  updateLog: (id, partial) => {
    const logs = get().logs.map((l) =>
      l.id === id ? { ...l, ...partial } : l
    );
    set({ logs, metrics: computeMetrics(logs) });

    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void patchUrgeLog(client, userId, id, partial);
    }
  },

  removeLog: (id) => {
    const logs = get().logs.filter((l) => l.id !== id);
    set({ logs, metrics: computeMetrics(logs) });

    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void deleteUrgeLog(client, userId, id);
    }
  },

  setLastFriction: (friction) => {
    set({ lastFriction: friction });
    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void updateAiCache(client, userId, { lastFriction: friction });
    }
  },

  setLastExcuseAnalysis: (analysis) => {
    set({ lastExcuseAnalysis: analysis });
    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void updateAiCache(client, userId, { lastExcuseAnalysis: analysis });
    }
  },

  setLastContractAudit: (audit) => {
    set({ lastContractAudit: audit });
    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void updateAiCache(client, userId, { lastContractAudit: audit });
    }
  },

  recomputeMetrics: () => {
    set({ metrics: computeMetrics(get().logs) });
  },

  /**
   * Wipe habit data in memory and (when signed in) in Supabase.
   * Used by Settings “reset”. Sign-out should call clearSessionState instead.
   */
  resetAll: () => {
    const client = getSupabaseBrowserClient();
    const userId = supabaseUserId;
    if (client && userId) {
      void deleteAllUserData(client, userId);
    }
    supabaseUserId = null;
    set(emptyHydrated());
  },

  /** Clear in-memory habit state without deleting remote rows (logout). */
  clearSessionState: () => {
    supabaseUserId = null;
    set(emptyHydrated());
  },
}));
