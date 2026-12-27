import { DIMENSION_KEYS, WHEEL_WINDOW_SIZE } from './types';
import type { DimensionKey, IdeaPack, SpinCombo, WheelSlice } from './types';

function pickIndex(length: number, rng: () => number): number {
  if (length <= 1) return 0;
  const value = rng();
  const clamped = Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999999) : 0;
  return Math.floor(clamped * length);
}

/**
 * Returns enabled slices for a given dimension belonging to enabled packs.
 */
export function getActiveSlices(
  slices: WheelSlice[],
  packs: IdeaPack[],
  dimension: DimensionKey
): WheelSlice[] {
  const enabledPackIds = new Set(packs.filter((p) => p.enabled).map((p) => p.id));
  return slices.filter(
    (slice) => slice.dimension === dimension && slice.enabled && enabledPackIds.has(slice.packId)
  );
}

/**
 * Picks a random slice while avoiding recently spun IDs.
 * Falls back to the full candidate list once every candidate is inside the recent window.
 */
export function pickRandomSlice(
  candidates: WheelSlice[],
  recentIds: string[],
  rng: () => number = Math.random
): WheelSlice | null {
  if (candidates.length === 0) return null;

  const recentSet = new Set(recentIds);
  const freshPool = candidates.filter((slice) => !recentSet.has(slice.id));
  const pool = freshPool.length > 0 ? freshPool : candidates;
  return pool[pickIndex(pool.length, rng)] ?? null;
}

/**
 * Builds a readable wheel display window capped at maxSlices while guaranteeing winner inclusion.
 */
export function buildWheelWindow(
  candidates: WheelSlice[],
  winner: WheelSlice,
  maxSlices: number = WHEEL_WINDOW_SIZE,
  rng: () => number = Math.random
): WheelSlice[] {
  const cap = Math.max(1, Math.floor(maxSlices));
  const seen = new Set<string>([winner.id]);
  const others: WheelSlice[] = [];

  for (const slice of candidates) {
    if (!seen.has(slice.id)) {
      seen.add(slice.id);
      others.push(slice);
    }
  }

  // Fisher-Yates shuffle on other candidates so large pools rotate smoothly across spins
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = pickIndex(i + 1, rng);
    const temp = others[i];
    others[i] = others[j];
    others[j] = temp;
  }

  const windowSlices = others.slice(0, cap - 1);
  const insertAt = pickIndex(windowSlices.length + 1, rng);
  windowSlices.splice(insertAt, 0, winner);
  return windowSlices;
}

export type SpinResult =
  | { ok: true; combo: SpinCombo; emptyDimensions: [] }
  | { ok: false; emptyDimensions: DimensionKey[] };

/**
 * Spins unlocked dimensions from active pools and preserves locked values from current combo.
 */
export function spinComboFromPools(
  slices: WheelSlice[],
  packs: IdeaPack[],
  locks: Record<DimensionKey, boolean>,
  current: SpinCombo | null,
  recentByDim: Record<DimensionKey, string[]>,
  rng: () => number = Math.random
): SpinResult {
  const emptyDimensions: DimensionKey[] = [];
  const nextValues: Record<DimensionKey, string> = {
    who: '',
    doingWhat: '',
    where: '',
    forWhat: '',
  };
  const nextSliceIds: Partial<Record<DimensionKey, string>> = {};

  for (const dim of DIMENSION_KEYS) {
    const hasLockedValue =
      locks[dim] && current !== null && typeof current[dim] === 'string' && current[dim].trim().length > 0;

    if (hasLockedValue && current) {
      nextValues[dim] = current[dim];
      if (current.sliceIds?.[dim]) {
        nextSliceIds[dim] = current.sliceIds[dim];
      }
      continue;
    }

    const candidates = getActiveSlices(slices, packs, dim);
    const picked = pickRandomSlice(candidates, recentByDim[dim] ?? [], rng);
    if (!picked) {
      emptyDimensions.push(dim);
      continue;
    }

    nextValues[dim] = picked.text;
    nextSliceIds[dim] = picked.id;
  }

  if (emptyDimensions.length > 0) {
    return { ok: false, emptyDimensions };
  }

  return {
    ok: true,
    combo: {
      who: nextValues.who,
      doingWhat: nextValues.doingWhat,
      where: nextValues.where,
      forWhat: nextValues.forWhat,
      sliceIds: nextSliceIds,
    },
    emptyDimensions: [],
  };
}
