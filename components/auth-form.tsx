'use client';

/**
 * Login / Sign up screen for Supabase email+password auth.
 */

import { useState } from 'react';
import {
  signInWithEmail,
  signUpWithEmail,
} from '@/lib/supabase/auth';

export type AuthMode = 'login' | 'signup';

export interface AuthFormProps {
  /** Called after successful login or signup with a session */
  onSuccess: () => void;
}

export function AuthForm({ onSuccess }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const em = email.trim();
    if (!em || !password) {
      setError('Email and password are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail(em, password);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        // Email confirmation may be required — no session until confirmed
        if (!res.session) {
          setInfo(
            'Account created. If email confirmation is enabled in Supabase, check your inbox, then log in.'
          );
          setMode('login');
          return;
        }
        onSuccess();
        return;
      }

      const res = await signInWithEmail(em, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md shadow-glow">
        <p className="section-kicker">ClarityOS</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="help-text mt-2">
          {mode === 'login'
            ? 'Sign in to sync your profile and urge logs securely with Supabase.'
            : 'Sign up to save progress across devices. Your data is private to your account.'}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="auth-email" className="label-text">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              aria-label="Email"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="label-text">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              aria-label="Password"
            />
          </div>
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-confirm" className="label-text">
                Confirm password
              </label>
              <input
                id="auth-confirm"
                type="password"
                autoComplete="new-password"
                className="input-field"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={6}
                aria-label="Confirm password"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-clarity-danger/40 bg-clarity-dangerSoft px-3 py-2 text-sm text-clarity-danger"
            >
              {error}
            </p>
          )}
          {info && (
            <p
              role="status"
              className="rounded-xl border border-clarity-primary/30 bg-clarity-primarySoft px-3 py-2 text-sm text-clarity-text"
            >
              {info}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={loading}
            aria-label={mode === 'login' ? 'Log in' : 'Sign up'}
          >
            {loading
              ? 'Please wait…'
              : mode === 'login'
                ? 'Log in'
                : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-clarity-muted">
          {mode === 'login' ? (
            <>
              No account?{' '}
              <button
                type="button"
                className="font-semibold text-clarity-primary hover:underline"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfo(null);
                }}
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="font-semibold text-clarity-primary hover:underline"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
              >
                Log in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export default AuthForm;
