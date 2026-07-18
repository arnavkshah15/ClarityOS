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
import type { SupabaseClient } from '@supabase/supabase-js';
import { createEmptyProfile } from '@/types/habit';

function mockClient(overrides: {
  getSession?: () => Promise<unknown>;
  signInAnonymously?: () => Promise<unknown>;
  fromHandlers?: Record<string, unknown>;
}): SupabaseClient {
  const from = jest.fn((table: string) => {
    const h = overrides.fromHandlers?.[table] as Record<string, unknown> | undefined;
    return h ?? chainOk();
  });
  return {
    auth: {
      getSession:
        overrides.getSession ??
        (async () => ({ data: { session: null }, error: null })),
      signInAnonymously:
        overrides.signInAnonymously ??
        (async () => ({
          data: { user: { id: 'anon-1' } },
          error: null,
        })),
    },
    from,
  } as unknown as SupabaseClient;
}

function chainOk(data: unknown = null) {
  const api: Record<string, unknown> = {};
  const self = () => api;
  api.select = jest.fn(self);
  api.eq = jest.fn(self);
  api.order = jest.fn(self);
  api.maybeSingle = jest.fn(async () => ({ data, error: null }));
  api.upsert = jest.fn(async () => ({ error: null }));
  api.update = jest.fn(self);
  api.delete = jest.fn(self);
  api.insert = jest.fn(async () => ({ error: null }));
  // terminal for update/delete chains ending with eq
  const eqTerminal = jest.fn(async () => ({ error: null }));
  api.eq = jest.fn(() => ({
    ...api,
    eq: eqTerminal,
    order: jest.fn(async () => ({ data: [], error: null })),
    maybeSingle: jest.fn(async () => ({ data, error: null })),
  }));
  return api;
}

describe('ensureAuthUser', () => {
  it('returns existing session user', async () => {
    const client = mockClient({
      getSession: async () => ({
        data: { session: { user: { id: 'u-existing' } } },
        error: null,
      }),
    });
    const res = await ensureAuthUser(client);
    expect(res).toEqual({ userId: 'u-existing' });
  });

  it('returns not signed in when no session', async () => {
    const client = mockClient({
      getSession: async () => ({ data: { session: null }, error: null }),
    });
    const res = await ensureAuthUser(client);
    expect(res).toEqual(
      expect.objectContaining({ error: expect.stringMatching(/Not signed in/i) })
    );
  });
});

describe('fetchHabitSnapshot / writes', () => {
  it('loads empty profile and logs', async () => {
    const profileChain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async () => ({ data: null, error: null })),
    };
    const logsChain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn(async () => ({ data: [], error: null })),
    };
    const client = mockClient({
      fromHandlers: {
        profiles: profileChain,
        urge_logs: logsChain,
      },
    });
    const snap = await fetchHabitSnapshot(client, 'u1');
    expect('error' in snap).toBe(false);
    if (!('error' in snap)) {
      expect(snap.profile).toBeNull();
      expect(snap.logs).toEqual([]);
    }
  });

  it('upserts profile and log helpers', async () => {
    const upsert = jest.fn(async () => ({ error: null }));
    const updateEq = jest.fn(async () => ({ error: null }));
    const deleteEq = jest.fn(async () => ({ error: null }));
    const profiles = {
      upsert,
      update: jest.fn(() => ({ eq: updateEq })),
      delete: jest.fn(() => ({ eq: deleteEq })),
    };
    const urge_logs = {
      upsert: jest.fn(async () => ({ error: null })),
      update: jest.fn(() => ({
        eq: jest.fn(() => ({ eq: updateEq })),
      })),
      delete: jest.fn(() => ({
        eq: jest.fn(() => ({ eq: deleteEq })),
      })),
    };
    const client = mockClient({
      fromHandlers: { profiles, urge_logs },
    });

    const profile = createEmptyProfile({ id: 'u1', primaryHabit: 'x' });
    expect(await upsertProfile(client, 'u1', profile)).toEqual({});
    expect(
      await insertUrgeLog(client, 'u1', {
        id: 'l1',
        timestamp: new Date().toISOString(),
        intensity: 3,
        hasAudio: false,
        resisted: true,
      })
    ).toEqual({});
    expect(await patchUrgeLog(client, 'u1', 'l1', { intensity: 5 })).toEqual(
      {}
    );
    expect(await deleteUrgeLog(client, 'u1', 'l1')).toEqual({});
    expect(
      await updateAiCache(client, 'u1', { lastFriction: null })
    ).toEqual({});
    expect(await deleteAllUserData(client, 'u1')).toEqual({});
  });
});
