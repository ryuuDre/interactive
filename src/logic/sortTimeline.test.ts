import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sortTimeline } from './sortTimeline';
import type { TimelineEntry } from '@/types';

// Feature: interactive-developer-portfolio, Property 7: Timeline is ordered reverse-chronologically

/** ISO `yyyy-mm` date string arbitrary, e.g. "2019-07". */
const isoMonthArbitrary = fc
  .tuple(
    fc.integer({ min: 1970, max: 2035 }),
    fc.integer({ min: 1, max: 12 }),
  )
  .map(([year, month]) => `${year}-${String(month).padStart(2, '0')}`);

/** `endDate`: either `null` ("present") or a valid ISO `yyyy-mm` string. */
const endDateArbitrary = fc.option(isoMonthArbitrary, { nil: null });

/** Arbitrary for a single `TimelineEntry` with a given unique id. */
function timelineEntryArbitrary(id: string): fc.Arbitrary<TimelineEntry> {
  return fc
    .record({
      kind: fc.constantFrom<'work' | 'education'>('work', 'education'),
      title: fc.string({ minLength: 1, maxLength: 10 }),
      organization: fc.string({ minLength: 1, maxLength: 10 }),
      startDate: isoMonthArbitrary,
      endDate: endDateArbitrary,
      description: fc.string({ maxLength: 20 }),
      details: fc.array(fc.string({ maxLength: 10 }), { maxLength: 3 }),
    })
    .map((fields) => ({ id, ...fields }));
}

/** Arbitrary for an array of `TimelineEntry` values with unique ids. */
const timelineEntriesArbitrary: fc.Arbitrary<TimelineEntry[]> = fc
  .uniqueArray(fc.string({ minLength: 1, maxLength: 8 }), { minLength: 0, maxLength: 15 })
  .chain((ids) => fc.tuple(...ids.map((id) => timelineEntryArbitrary(id))));

/** Effective date used for ordering: `null` endDate ("present") sorts first. */
function effectiveDateValue(endDate: string | null): number {
  if (endDate === null) {
    return Number.POSITIVE_INFINITY;
  }
  const [yearPart, monthPart, dayPart] = endDate.split('-');
  const year = Number(yearPart);
  const month = monthPart !== undefined ? Number(monthPart) : 1;
  const day = dayPart !== undefined ? Number(dayPart) : 1;
  return year * 10000 + month * 100 + day;
}

describe('sortTimeline', () => {
  it('produces a permutation of the input ordered by non-increasing effective date (Req 5.1)', () => {
    fc.assert(
      fc.property(timelineEntriesArbitrary, (entries) => {
        // Snapshot the input contents before calling sortTimeline so we can
        // assert non-mutation afterward.
        const inputSnapshot = [...entries];

        const output = sortTimeline(entries);

        // 1. Output length equals input length, and is a permutation (same
        // multiset of ids) of the input.
        expect(output).toHaveLength(entries.length);
        const inputIds = inputSnapshot.map((entry) => entry.id).sort();
        const outputIds = output.map((entry) => entry.id).sort();
        expect(outputIds).toEqual(inputIds);
        // Every output entry is reference-identical to an input entry (no
        // copies or synthesized entries).
        for (const entry of output) {
          expect(inputSnapshot).toContain(entry);
        }

        // 2. Output is non-increasing by effective date (null endDate treated
        // as +Infinity, i.e. most recent).
        for (let i = 1; i < output.length; i += 1) {
          const previous = effectiveDateValue(output[i - 1].endDate);
          const current = effectiveDateValue(output[i].endDate);
          expect(current).toBeLessThanOrEqual(previous);
        }

        // 3. The original input array is not mutated: same length, same
        // elements in the same order as before the call.
        expect(entries).toHaveLength(inputSnapshot.length);
        expect(entries).toEqual(inputSnapshot);
      }),
      { numRuns: 100 },
    );
  });
});
