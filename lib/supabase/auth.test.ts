import {
  getCurrentSession,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  subscribeToAuth,
} from '@/lib/supabase/auth';
import type { SupabaseClient } from '@supabase/supabase-js';

function mockClient(auth: Record<string, unknown>): SupabaseClient {
  return { auth } as unknown as SupabaseClient;
}

describe('auth helpers', () => {
  it('getCurrentSession returns session or null', async () => {
    expect(await getCurrentSession(null)).toBeNull();
    const withSession = mockClient({
      getSession: async () => ({
        data: { session: { user: { id: 'u1' } } },
        error: null,
      }),
    });
    expect(await getCurrentSession(withSession)).toEqual({
      user: { id: 'u1' },
    });

    const err = mockClient({
      getSession: async () => ({ data: { session: null }, error: { message: 'x' } }),
    });
    expect(await getCurrentSession(err)).toBeNull();
  });

  it('signUpWithEmail success and errors', async () => {
    expect(await signUpWithEmail('a@b.com', 'pass', null)).toEqual({
      ok: false,
      error: 'Supabase is not configured.',
    });

    const ok = mockClient({
      signUp: async () => ({
        data: {
          user: { id: 'u1', email: 'a@b.com' },
          session: { access_token: 't' },
        },
        error: null,
      }),
    });
    const res = await signUpWithEmail('a@b.com', 'secret1', ok);
    expect(res.ok).toBe(true);

    const fail = mockClient({
      signUp: async () => ({
        data: { user: null, session: null },
        error: { message: 'exists' },
      }),
    });
    expect(await signUpWithEmail('a@b.com', 'x', fail)).toEqual({
      ok: false,
      error: 'exists',
    });
  });

  it('signInWithEmail success and errors', async () => {
    const ok = mockClient({
      signInWithPassword: async () => ({
        data: {
          user: { id: 'u1' },
          session: { access_token: 't' },
        },
        error: null,
      }),
    });
    const res = await signInWithEmail('a@b.com', 'secret1', ok);
    expect(res.ok).toBe(true);

    const fail = mockClient({
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: { message: 'Invalid login' },
      }),
    });
    expect(await signInWithEmail('a@b.com', 'bad', fail)).toEqual({
      ok: false,
      error: 'Invalid login',
    });
  });

  it('signOut and subscribeToAuth', async () => {
    expect(await signOut(null)).toEqual({});
    const client = mockClient({
      signOut: async () => ({ error: null }),
      onAuthStateChange: (cb: (e: string, s: null) => void) => {
        cb('SIGNED_OUT', null);
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    });
    expect(await signOut(client)).toEqual({});
    const onChange = jest.fn();
    const unsub = subscribeToAuth(onChange, client);
    expect(onChange).toHaveBeenCalledWith(null);
    unsub();
  });
});
