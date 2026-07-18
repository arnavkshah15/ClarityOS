'use client';

/**
 * Registers the service worker for offline shell caching (PWA).
 * No-ops on the server and when serviceWorker is unavailable.
 */

import { useEffect, useState } from 'react';

/** Resolve serviceWorker from an optional navigator-like object. */
export function getServiceWorker(
  nav: { serviceWorker?: ServiceWorkerContainer } | null | undefined
): ServiceWorkerContainer | undefined {
  if (!nav) return undefined;
  return nav.serviceWorker;
}

export function PwaRegister() {
  const [status, setStatus] = useState<'idle' | 'registered' | 'error'>('idle');

  useEffect(() => {
    const sw =
      typeof navigator !== 'undefined'
        ? getServiceWorker(navigator)
        : undefined;
    if (!sw || typeof sw.register !== 'function') return;

    let cancelled = false;

    sw
      .register('/sw.js')
      .then(() => {
        if (!cancelled) setStatus('registered');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Visually hidden status for assistive tech / tests
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {status === 'registered' && 'App ready for offline use'}
      {status === 'error' && 'Offline registration failed'}
    </span>
  );
}

export default PwaRegister;
