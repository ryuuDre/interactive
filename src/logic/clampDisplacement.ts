/**
 * Pure logic for the Particle System interaction displacement.
 *
 * Validates: Requirements 2.3
 * Design: Property 3 — Interaction displacement magnitude is bounded.
 */

/**
 * Clamp a displacement vector's magnitude to at most `maxPx` while preserving
 * its direction (collinear with the input) for any non-zero input.
 *
 * - A zero vector (0, 0) is returned unchanged as (0, 0).
 * - When the input magnitude is already within `maxPx`, the vector is returned
 *   unchanged.
 * - When the input magnitude exceeds `maxPx`, the vector is scaled down to
 *   exactly `maxPx` along the same direction.
 *
 * @param dx - Horizontal displacement component, in pixels.
 * @param dy - Vertical displacement component, in pixels.
 * @param maxPx - Maximum allowed magnitude, in pixels (e.g. 80). Negative
 *   values are treated as 0.
 * @returns The clamped displacement vector.
 */
export function clampDisplacement(
  dx: number,
  dy: number,
  maxPx: number,
): { dx: number; dy: number } {
  const cap = maxPx > 0 ? maxPx : 0;
  const magnitude = Math.hypot(dx, dy);

  if (magnitude === 0 || magnitude <= cap) {
    return { dx, dy };
  }

  const scale = cap / magnitude;
  return { dx: dx * scale, dy: dy * scale };
}
