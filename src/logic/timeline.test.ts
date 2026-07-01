import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  initialTimelineAccordionState,
  timelineAccordionReducer,
  toggleEntry,
} from './timeline';
import type { TimelineAccordionState } from './timeline';

const ENTRY_IDS = ['a', 'b', 'c', 'd'] as const;
const entryIdArb = fc.constantFrom(...ENTRY_IDS);

// Feature: interactive-developer-portfolio, Property 6: Timeline accordion keeps at most one entry expanded
describe('timelineAccordionReducer', () => {
  it('keeps at most one entry expanded after any sequence of toggle actions', () => {
    fc.assert(
      fc.property(
        fc.array(entryIdArb, { minLength: 0, maxLength: 30 }),
        (ids) => {
          let state: TimelineAccordionState = initialTimelineAccordionState;

          for (const id of ids) {
            state = timelineAccordionReducer(state, toggleEntry(id));

            // Invariant: expandedId is either null or exactly one valid id —
            // never more than one entry expanded, and never an invalid value.
            expect(
              state.expandedId === null ||
                (typeof state.expandedId === 'string' &&
                  ENTRY_IDS.includes(
                    state.expandedId as (typeof ENTRY_IDS)[number],
                  )),
            ).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('fully collapses back to the initial state when toggling the same id twice from fresh state', () => {
    fc.assert(
      fc.property(entryIdArb, (id) => {
        const afterFirstToggle = timelineAccordionReducer(
          initialTimelineAccordionState,
          toggleEntry(id),
        );
        const afterSecondToggle = timelineAccordionReducer(
          afterFirstToggle,
          toggleEntry(id),
        );

        // Round trip: toggle(id) then toggle(id) again from a fresh,
        // fully-collapsed state returns exactly to that fully-collapsed state.
        expect(afterSecondToggle).toEqual(initialTimelineAccordionState);
      }),
      { numRuns: 100 },
    );
  });

  it('expanding entry A then entry B leaves only B expanded', () => {
    fc.assert(
      fc.property(entryIdArb, entryIdArb, (idA, idB) => {
        fc.pre(idA !== idB);

        const afterA = timelineAccordionReducer(
          initialTimelineAccordionState,
          toggleEntry(idA),
        );
        const afterB = timelineAccordionReducer(afterA, toggleEntry(idB));

        expect(afterA.expandedId).toBe(idA);
        expect(afterB.expandedId).toBe(idB);
      }),
      { numRuns: 100 },
    );
  });
});
