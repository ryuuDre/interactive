/**
 * Pure logic for the Hero Section's pointer-driven scene rotation.
 *
 * Framework-agnostic (no DOM / Three.js) so it can be unit- and
 * property-tested in isolation. See design "Hero Section" and Requirement 1.2.
 */

/** Maximum absolute Y rotation: 15 degrees expressed in radians. */
export const MAX_HERO_Y_ROTATION_RAD = (15 * Math.PI) / 180; // ≈ 0.2617993878

/**
 * Map the pointer's horizontal offset from the viewport center to a Y-axis
 * rotation in radians.
 *
 * The rotation is linear in the horizontal offset and clamped to
 * `±MAX_HERO_Y_ROTATION_RAD` (±15°). It is exactly `0` when the pointer sits at
 * the viewport center and is monotonic (non-decreasing) with respect to the
 * pointer's horizontal offset from center.
 *
 * @param pointerX        Pointer X position in viewport pixels.
 * @param viewportCenterX Viewport center X position in pixels.
 * @param viewportWidth   Viewport width in pixels. Non-positive widths yield 0.
 * @returns Y rotation in radians within `[-MAX_HERO_Y_ROTATION_RAD, +MAX_HERO_Y_ROTATION_RAD]`.
 */
export function computeHeroYRotation(
  pointerX: number,
  viewportCenterX: number,
  viewportWidth: number,
): number {
  // Guard against degenerate / non-finite viewports: no meaningful offset.
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return 0;
  }
  if (!Number.isFinite(pointerX) || !Number.isFinite(viewportCenterX)) {
    return 0;
  }

  const offset = pointerX - viewportCenterX;
  // Normalize so the rotation reaches its maximum at half a viewport width
  // away from center, i.e. at the viewport edges relative to the center.
  const normalized = offset / (viewportWidth / 2);
  const rotation = normalized * MAX_HERO_Y_ROTATION_RAD;

  return clamp(rotation, -MAX_HERO_Y_ROTATION_RAD, MAX_HERO_Y_ROTATION_RAD);
}

/** Clamp `value` into the inclusive range `[min, max]`. */
function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
