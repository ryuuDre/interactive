import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeHeroYRotation, MAX_HERO_Y_ROTATION_RAD } from './heroRotation';

// Feature: interactive-developer-portfolio, Property 1: Hero rotation is clamped and proportional
describe('computeHeroYRotation', () => {
  it('is clamped to [-15deg, +15deg], zero at center, and monotonic in horizontal offset', () => {
    const finiteNumber = fc.double({
      min: -1_000_000,
      max: 1_000_000,
      noNaN: true,
    });
    const positiveViewportWidth = fc.double({
      min: 1,
      max: 100_000,
      noNaN: true,
    });

    fc.assert(
      fc.property(
        finiteNumber,
        finiteNumber,
        positiveViewportWidth,
        (pointerX, viewportCenterX, viewportWidth) => {
          const rotation = computeHeroYRotation(
            pointerX,
            viewportCenterX,
            viewportWidth,
          );

          // Assertion 1: always within [-MAX, +MAX].
          expect(rotation).toBeGreaterThanOrEqual(-MAX_HERO_Y_ROTATION_RAD);
          expect(rotation).toBeLessThanOrEqual(MAX_HERO_Y_ROTATION_RAD);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('is exactly 0 when the pointer is at the viewport center', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1_000_000, max: 1_000_000, noNaN: true }),
        fc.double({ min: 1, max: 100_000, noNaN: true }),
        (viewportCenterX, viewportWidth) => {
          const rotation = computeHeroYRotation(
            viewportCenterX,
            viewportCenterX,
            viewportWidth,
          );

          expect(rotation).toBe(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('is monotonic (non-decreasing) with respect to pointer X for a fixed center/width', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1_000_000, max: 1_000_000, noNaN: true }),
        fc.double({ min: -1_000_000, max: 1_000_000, noNaN: true }),
        fc.double({ min: 1, max: 100_000, noNaN: true }),
        fc.double({ min: 0, max: 1_000_000, noNaN: true }),
        (pointerXA, viewportCenterX, viewportWidth, delta) => {
          const pointerXB = pointerXA + delta; // pointerXB >= pointerXA

          const rotationA = computeHeroYRotation(
            pointerXA,
            viewportCenterX,
            viewportWidth,
          );
          const rotationB = computeHeroYRotation(
            pointerXB,
            viewportCenterX,
            viewportWidth,
          );

          expect(rotationB).toBeGreaterThanOrEqual(rotationA);
        },
      ),
      { numRuns: 100 },
    );
  });
});
