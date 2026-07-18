/**
 * Lightweight unique ID generator for client-side logs.
 * Uses crypto.randomUUID when available; falls back to timestamp + random.
 */
export function createId(prefix = 'id'): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
