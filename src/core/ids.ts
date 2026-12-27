let fallbackCounter = 0;

/**
 * Generates a collision-safe, human-readable prefixed ID without external dependencies.
 */
export function createId(prefix: string): string {
  const safePrefix = prefix.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'id';

  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${safePrefix}-${globalThis.crypto.randomUUID()}`;
  }

  fallbackCounter += 1;
  const timestamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}-${timestamp}-${fallbackCounter.toString(36)}-${rand}`;
}
