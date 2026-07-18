/**
 * Browser Supabase client.
 *
 * Env (either key name works — Supabase dashboard labels differ):
 * - NEXT_PUBLIC_SUPABASE_URL
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY  OR  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *
 * IMPORTANT: Next.js only inlines NEXT_PUBLIC_* when accessed as a *static*
 * property (process.env.NEXT_PUBLIC_FOO). Reading process.env as an object
 * and then indexing fails in the browser bundle.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

export type EnvLike = Record<string, string | undefined>;

/**
 * Resolve URL from an optional env bag (tests) or from process.env (runtime).
 * Runtime path uses static property access so Next.js can inline the value.
 */
export function getSupabaseUrl(env?: EnvLike): string {
  if (env) {
    return env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  }
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
}

/** Resolve anon/publishable key from either env name. */
export function getSupabaseAnonKey(env?: EnvLike): string {
  if (env) {
    return (
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      ''
    );
  }
  // Static access — required for client-side inlining in Next.js
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    ''
  );
}

export function isSupabaseConfigured(env?: EnvLike): boolean {
  return Boolean(getSupabaseUrl(env) && getSupabaseAnonKey(env));
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  if (!isSupabaseConfigured()) return null;

  if (!browserClient) {
    browserClient = createClient(getSupabaseUrl(), getSupabaseAnonKey(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage,
      },
    });
  }
  return browserClient;
}

/** Test helper to clear singleton between suites. */
export function __resetSupabaseBrowserClientForTests(): void {
  browserClient = null;
}
