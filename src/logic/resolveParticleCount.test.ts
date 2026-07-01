import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveParticleCount } from './resolveParticleCount';

// Feature: interactive-developer-portfolio, Property 2: Particle count respects device tiers and the hard cap
describe('resolveParticleCount', () => {
  it('returns at least 500 for logicalCores <= 2 (including 0 and negative)', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer({ min: -1000, max: 2 }),
          fc.double({ min: -1000, max: 2, noNaN: true }),
        ),
        (logicalCores) => {
          expect(resolveParticleCount(logicalCores)).toBeGreaterThanOrEqual(500);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns at least 1500 for logicalCores in [3, 7]', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer({ min: 3, max: 7 }),
          fc.double({ min: 3, max: 7, noNaN: true }),
        ),
        (logicalCores) => {
          expect(resolveParticleCount(logicalCores)).toBeGreaterThanOrEqual(1500);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns at least 3000 for logicalCores >= 8 (including very large values and Infinity)', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer({ min: 8, max: Number.MAX_SAFE_INTEGER }),
          fc.double({ min: 8, max: 1e9, noNaN: true }),
          fc.constant(1e9),
          fc.constant(Number.POSITIVE_INFINITY),
        ),
        (logicalCores) => {
          expect(resolveParticleCount(logicalCores)).toBeGreaterThanOrEqual(3000);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('never returns more than 3000 for any input', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.double({ min: -1e12, max: 1e12, noNaN: true }),
          fc.constant(Number.POSITIVE_INFINITY),
          fc.constant(Number.NEGATIVE_INFINITY),
          fc.constant(Number.NaN),
        ),
        (logicalCores) => {
          expect(resolveParticleCount(logicalCores)).toBeLessThanOrEqual(3000);
        },
      ),
      { numRuns: 100 },
    );
  });

  it.each([
    [0, 500],
    [2, 500],
    [3, 1500],
    [7, 1500],
    [8, 3000],
  ])('resolves boundary value %i to at least %i', (logicalCores, expectedMin) => {
    expect(resolveParticleCount(logicalCores)).toBeGreaterThanOrEqual(expectedMin);
  });
});
