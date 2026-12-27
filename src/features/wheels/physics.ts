/**
 * Smooth ease-out cubic curve: starts fast, decelerates gently to rest.
 * Clamps inputs outside [0, 1].
 */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Computes the next forward clockwise rotation (in degrees) that aligns
 * the center of `winnerIndex` directly under the top pointer (`0deg`).
 *
 * Segment `i` occupies `[i * sliceAngle, (i + 1) * sliceAngle]` clockwise
 * from the top (`12 o'clock`). Rotating the wheel clockwise by `R` places
 * segment center `c` at `(c + R) mod 360`; solving `(c + R) ≡ 0 (mod 360)`
 * lines the pointer up precisely with the winner.
 */
export function computeTargetRotation(
  currentDeg: number,
  winnerIndex: number,
  sliceCount: number,
  extraTurns: number = 5
): number {
  const safeCount = Math.max(1, Math.floor(sliceCount));
  const safeWinner = ((Math.floor(winnerIndex) % safeCount) + safeCount) % safeCount;
  const turns = Math.max(0, Math.floor(extraTurns));

  const sliceAngle = 360 / safeCount;
  const segmentCenter = (safeWinner + 0.5) * sliceAngle;
  const desiredMod = ((360 - (segmentCenter % 360)) % 360 + 360) % 360;
  const currentMod = ((currentDeg % 360) + 360) % 360;
  const forwardDelta = (desiredMod - currentMod + 360) % 360;

  return currentDeg + forwardDelta + turns * 360;
}

/**
 * Returns the 0-based slice index currently sitting under the top (`0deg`) pointer
 * for a given clockwise wheel rotation.
 */
export function getPointerSliceIndex(rotationDeg: number, sliceCount: number): number {
  const safeCount = Math.max(1, Math.floor(sliceCount));
  const wheelAngle = ((-rotationDeg % 360) + 360) % 360;
  return Math.floor(wheelAngle / (360 / safeCount)) % safeCount;
}
