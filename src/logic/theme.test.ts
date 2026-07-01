import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveInitialTheme, type Theme } from './theme';

const themeArb: fc.Arbitrary<Theme> = fc.constantFrom('light', 'dark');

// Feature: interactive-developer-portfolio, Property 12: Theme resolution prefers stored value over system
describe('resolveInitialTheme', () => {
  it('returns the stored preference when present, regardless of system preference', () => {
    fc.assert(
      fc.property(themeArb, themeArb, (stored, systemPreference) => {
        expect(resolveInitialTheme(stored, systemPreference)).toBe(stored);
      }),
      { numRuns: 100 },
    );
  });

  it('returns the system preference when stored is null', () => {
    fc.assert(
      fc.property(themeArb, (systemPreference) => {
        expect(resolveInitialTheme(null, systemPreference)).toBe(systemPreference);
      }),
      { numRuns: 100 },
    );
  });
});
