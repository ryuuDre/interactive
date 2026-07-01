import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clampDisplacement } from './clampDisplacement';

// Feature: interactive-developer-portfolio, Property 3: Interaction displacement magnitude is bounded
describe('clampDisplacement', () => {
  it('bounds output magnitude to maxPx and preserves direction for non-zero input (maxPx = 80)', () => {
    const MAX_PX = 80;
    // Floating point tolerance for magnitude/collinearity comparisons.
    const EPSILON = 1e-9;

    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        (dx, dy) => {
          const { dx: outDx, dy: outDy } = clampDisplacement(dx, dy, MAX_PX);

          // 1. Output magnitude is always <= maxPx (within tolerance).
          const outMagnitude = Math.hypot(outDx, outDy);
          expect(outMagnitude).toBeLessThanOrEqual(MAX_PX + EPSILON);

          // 3. Zero input maps to zero output.
          if (dx === 0 && dy === 0) {
            expect(outDx).toBe(0);
            expect(outDy).toBe(0);
            return;
          }

          // 2. Non-zero input: output is collinear with input and points in
          // the same direction (non-negative dot product). Use a
          // magnitude-scaled epsilon since cross/dot products scale with the
          // input magnitude.
          const inMagnitude = Math.hypot(dx, dy);
          const tolerance = EPSILON * Math.max(1, inMagnitude * MAX_PX);

          const cross = dx * outDy - dy * outDx;
          expect(Math.abs(cross)).toBeLessThanOrEqual(tolerance);

          const dot = dx * outDx + dy * outDy;
          expect(dot).toBeGreaterThanOrEqual(-tolerance);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('bounds output magnitude to an arbitrary positive maxPx and preserves direction', () => {
    const EPSILON = 1e-9;

    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: Math.fround(0.0001), max: 1e4, noNaN: true }),
        (dx, dy, maxPx) => {
          const { dx: outDx, dy: outDy } = clampDisplacement(dx, dy, maxPx);

          const outMagnitude = Math.hypot(outDx, outDy);
          expect(outMagnitude).toBeLessThanOrEqual(maxPx + EPSILON * Math.max(1, maxPx));

          if (dx === 0 && dy === 0) {
            expect(outDx).toBe(0);
            expect(outDy).toBe(0);
            return;
          }

          const inMagnitude = Math.hypot(dx, dy);
          const tolerance = EPSILON * Math.max(1, inMagnitude * maxPx);

          const cross = dx * outDy - dy * outDx;
          expect(Math.abs(cross)).toBeLessThanOrEqual(tolerance);

          const dot = dx * outDx + dy * outDy;
          expect(dot).toBeGreaterThanOrEqual(-tolerance);
        },
      ),
      { numRuns: 100 },
    );
  });
});
