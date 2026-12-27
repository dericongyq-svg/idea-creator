export const SPRINT_PRESET_MINUTES = [3, 5, 10] as const;
export const MIN_SPRINT_MINUTES = 1;
export const MAX_SPRINT_MINUTES = 60;

/**
 * Formats a duration in seconds as MM:SS, clamping zero, negative, or non-finite values to 00:00.
 */
export function formatCountdown(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Clamps a custom sprint duration in minutes into the safe [1, 60] range.
 * Non-finite inputs (such as NaN) fall back to 1 minute.
 */
export function clampCustomMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) {
    return MIN_SPRINT_MINUTES;
  }
  const rounded = Math.round(minutes);
  return Math.min(MAX_SPRINT_MINUTES, Math.max(MIN_SPRINT_MINUTES, rounded));
}
