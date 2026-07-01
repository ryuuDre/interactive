/**
 * Pure logic: device-scaled particle count.
 *
 * Maps the device's logical CPU core count to a particle count using
 * capability tiers, with a hard cap of 3000 particles (Requirement 2.1):
 *   - <= 2 cores  -> 500   (low tier)
 *   - 3..7 cores  -> 1500  (mid tier)
 *   - >= 8 cores  -> 3000  (high tier, also the hard cap)
 *
 * Edge cases (0 cores, negative, non-integer, NaN, Infinity) are handled
 * gracefully: any value that is not a finite number, or that falls at or
 * below the low-tier boundary, resolves to the low tier. Very large core
 * counts never exceed the 3000 cap.
 */

const LOW_TIER_COUNT = 500;
const MID_TIER_COUNT = 1500;
const HIGH_TIER_COUNT = 3000;

const MID_TIER_MIN_CORES = 3;
const HIGH_TIER_MIN_CORES = 8;

export function resolveParticleCount(logicalCores: number): number {
  // Treat any non-finite input (NaN, Infinity) defensively. Infinity maps to
  // the high tier (capped); NaN and other invalid values fall to the low tier.
  if (!Number.isFinite(logicalCores)) {
    return logicalCores === Number.POSITIVE_INFINITY
      ? HIGH_TIER_COUNT
      : LOW_TIER_COUNT;
  }

  if (logicalCores >= HIGH_TIER_MIN_CORES) {
    return HIGH_TIER_COUNT;
  }

  if (logicalCores >= MID_TIER_MIN_CORES) {
    return MID_TIER_COUNT;
  }

  // <= 2 cores, including 0, negative, and fractional values below the mid tier.
  return LOW_TIER_COUNT;
}
