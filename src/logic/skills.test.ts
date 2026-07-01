import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  initialSkillFocusState,
  SKILL_CATEGORIES,
  skillFocusReducer,
  toggleCategoryFocus,
} from './skills';
import type { SkillFocusState } from './skills';

const categoryArb = fc.constantFrom(...SKILL_CATEGORIES);

/** Arbitrary SkillFocusState: focused is either null or one of SKILL_CATEGORIES. */
const skillFocusStateArb: fc.Arbitrary<SkillFocusState> = fc
  .option(categoryArb, { nil: null })
  .map((focused) => ({ focused }));

/**
 * Arbitrary starting state paired with a category to toggle, restricted to the
 * cases where double-toggle identity is well-defined: the state carries only a
 * single "which category (if any) is focused" bit, so toggling a *different*
 * category than the one currently focused switches focus directly (Req 3.3
 * clause 1) rather than restoring the prior category on a second toggle. The
 * inverse property therefore holds exactly when the starting state is the
 * default (null) or already matches the toggled category.
 */
const sameCategoryStartArb = categoryArb.map((category) => ({
  startState: { focused: category } as SkillFocusState,
  category,
}));
const defaultStartArb = categoryArb.map((category) => ({
  startState: initialSkillFocusState,
  category,
}));
const doubleToggleIdentityArb = fc.oneof(
  sameCategoryStartArb,
  defaultStartArb,
);

// Feature: interactive-developer-portfolio, Property 5: Skill category focus toggle is its own inverse
describe('skillFocusReducer', () => {
  it('double-toggling the same category returns to the exact starting state', () => {
    fc.assert(
      fc.property(doubleToggleIdentityArb, ({ startState, category }) => {
        const action = toggleCategoryFocus(category);
        const afterOne = skillFocusReducer(startState, action);
        const afterTwo = skillFocusReducer(afterOne, action);

        expect(afterTwo).toEqual(startState);
      }),
      { numRuns: 100 },
    );
  });

  it('toggling a different category while one is focused switches focus directly (not additive)', () => {
    fc.assert(
      fc.property(skillFocusStateArb, categoryArb, (startState, category) => {
        const result = skillFocusReducer(
          startState,
          toggleCategoryFocus(category),
        );

        // Toggling C always results in either isolating C (if it wasn't
        // already focused) or clearing focus (if C was already focused) —
        // per Req 3.3's two clauses.
        if (startState.focused === category) {
          expect(result).toEqual({ focused: null });
        } else {
          expect(result).toEqual({ focused: category });
        }
      }),
      { numRuns: 100 },
    );
  });

  it('a single toggle from the default state isolates exactly the targeted category', () => {
    fc.assert(
      fc.property(categoryArb, (category) => {
        const result = skillFocusReducer(
          initialSkillFocusState,
          toggleCategoryFocus(category),
        );

        expect(result).toEqual({ focused: category });
      }),
      { numRuns: 100 },
    );
  });
});
