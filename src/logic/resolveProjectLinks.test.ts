import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveProjectLinks } from './resolveProjectLinks';

// An arbitrary URL-ish input covering: null, empty string, whitespace-only
// strings, and normal non-empty URLs.
const urlArb = fc.oneof(
  fc.constant(null),
  fc.constant(''),
  fc.constant('   '),
  fc.constant('\t\n'),
  fc.webUrl(),
  fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
);

function isPresent(url: string | null): boolean {
  return url !== null && url.trim().length > 0;
}

// Feature: interactive-developer-portfolio, Property 8: Project link resolution is exhaustive and correct
describe('resolveProjectLinks', () => {
  it('exposes demo/repo links iff present, and none iff both absent, with trimmed values', () => {
    fc.assert(
      fc.property(urlArb, urlArb, (demoUrl, repoUrl) => {
        const result = resolveProjectLinks(demoUrl, repoUrl);
        const demoPresent = isPresent(demoUrl);
        const repoPresent = isPresent(repoUrl);

        // 1. both iff both present
        expect(result.kind === 'both').toBe(demoPresent && repoPresent);

        // 2. demo-only iff demo present and repo absent
        expect(result.kind === 'demo-only').toBe(demoPresent && !repoPresent);

        // 3. repo-only iff repo present and demo absent
        expect(result.kind === 'repo-only').toBe(repoPresent && !demoPresent);

        // 4. none iff both absent
        expect(result.kind === 'none').toBe(!demoPresent && !repoPresent);

        // 5. present URL values in the result are the trimmed originals
        if (result.kind === 'both') {
          expect(result.demoUrl).toBe((demoUrl as string).trim());
          expect(result.repoUrl).toBe((repoUrl as string).trim());
        } else if (result.kind === 'demo-only') {
          expect(result.demoUrl).toBe((demoUrl as string).trim());
        } else if (result.kind === 'repo-only') {
          expect(result.repoUrl).toBe((repoUrl as string).trim());
        }
      }),
      { numRuns: 100 },
    );
  });
});
