/**
 * Supabase email/password auth helpers (browser only).
 */

import type { Session, User, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export type AuthResult =
  | { ok: true; user: User; session: Session | null }
  | { ok: false; error: string };

/** Use injected client, or browser default when arg is omitted. Explicit null = no client. */
function resolveClient(
  client?: SupabaseClient | null
): SupabaseClient | null {
  if (client === undefined) return getSupabaseBrowserClient();
  return client;
}

export async function getCurrentSession(
  client?: SupabaseClient | null
): Promise<Session | null> {
  const c = resolveClient(client);
  if (!c) return null;
  const { data, error } = await c.auth.getSession();
  if (error) return null;
  return data.session ?? null;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  client?: SupabaseClient | null
): Promise<AuthResult> {
  const c = resolveClient(client);
  if (!c) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const { data, error } = await c.auth.signUp({
    email: email.trim(),
    password,
  });
  if (error) return { ok: false, error: error.message };
  if (!data.user) {
    return { ok: false, error: 'Sign up failed. Try again.' };
  }
  return { ok: true, user: data.user, session: data.session };
}

export async function signInWithEmail(
  email: string,
  password: string,
  client?: SupabaseClient | null
): Promise<AuthResult> {
  const c = resolveClient(client);
  if (!c) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const { data, error } = await c.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { ok: false, error: error.message };
  if (!data.user) {
    return { ok: false, error: 'Sign in failed. Try again.' };
  }
  return { ok: true, user: data.user, session: data.session };
}

export async function signOut(
  client?: SupabaseClient | null
): Promise<{ error?: string }> {
  const c = resolveClient(client);
  if (!c) return {};
  const { error } = await c.auth.signOut();
  return error ? { error: error.message } : {};
}

export function subscribeToAuth(
  onChange: (session: Session | null) => void,
  client?: SupabaseClient | null
): () => void {
  const c = resolveClient(client);
  if (!c) {
    onChange(null);
    return () => undefined;
  }
  const { data } = c.auth.onAuthStateChange((_event, session) => {
    onChange(session);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}
