/**
 * Pure logic for the Skills visualization.
 *
 * Framework-agnostic helpers (no React / Three.js) covering:
 *  - whether the Skills Section should render at all (Req 3.1),
 *  - grouping skill nodes by category for the visualization (Req 3.1), and
 *  - an origin-agnostic focus-toggle reducer where toggling a category
 *    isolates it and re-toggling returns to the default view (Req 3.3, 3.6).
 *
 * These functions are the target of Property 5 (skill category focus toggle is
 * its own inverse) and supporting unit tests.
 */

import type { SkillCategory, SkillNode } from '@/types';

/** The canonical, exhaustive list of skill categories. */
export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  'Frontend',
  'Backend',
  'DevOps',
  'Databases',
] as const;

/**
 * Decide whether the Skills Section should be rendered.
 *
 * Returns `false` when there are no skill nodes, in which case the Skills
 * Section is hidden entirely and its navigation link is dropped (Req 3.1).
 */
export function shouldRenderSkills(nodes: SkillNode[]): boolean {
  return nodes.length > 0;
}

/**
 * Group skill nodes into their categories.
 *
 * The result always contains an entry for every {@link SkillCategory}, defaulting
 * to an empty array, so consumers can iterate categories without guarding for
 * missing keys. Within each category the original relative order of the input
 * nodes is preserved.
 */
export function groupByCategory(
  nodes: SkillNode[],
): Record<SkillCategory, SkillNode[]> {
  const grouped = {
    Frontend: [],
    Backend: [],
    DevOps: [],
    Databases: [],
  } as Record<SkillCategory, SkillNode[]>;

  for (const node of nodes) {
    grouped[node.category].push(node);
  }

  return grouped;
}

// ---------------------------------------------------------------------------
// Focus-toggle reducer
// ---------------------------------------------------------------------------

/**
 * Focus state for the Skills visualization.
 *
 * `focused === null` is the default view showing all categories; a non-null
 * value isolates and focuses exactly that one category.
 */
export interface SkillFocusState {
  focused: SkillCategory | null;
}

/** The default view: no category isolated, all categories visible. */
export const initialSkillFocusState: SkillFocusState = { focused: null };

/**
 * The single, origin-agnostic focus action.
 *
 * The same action is dispatched whether the toggle originates from a pointer
 * click or from an Enter/Space keyboard activation (Req 3.6) — the reducer has
 * no notion of input origin, so behavior is identical across sources.
 */
export interface ToggleCategoryFocusAction {
  type: 'toggleCategoryFocus';
  category: SkillCategory;
}

/** All actions accepted by {@link skillFocusReducer}. */
export type SkillFocusAction = ToggleCategoryFocusAction;

/** Convenience constructor for the focus-toggle action. */
export function toggleCategoryFocus(
  category: SkillCategory,
): ToggleCategoryFocusAction {
  return { type: 'toggleCategoryFocus', category };
}

/**
 * Reduce a focus-toggle action against the current focus state.
 *
 * Toggling a category that is not currently focused isolates/focuses it;
 * toggling the currently-focused category returns to the default view. Because
 * the action is its own inverse, dispatching the same toggle twice always
 * returns to the starting state (Req 3.3, 3.6).
 */
export function skillFocusReducer(
  state: SkillFocusState,
  action: SkillFocusAction,
): SkillFocusState {
  switch (action.type) {
    case 'toggleCategoryFocus':
      return {
        focused: state.focused === action.category ? null : action.category,
      };
    default:
      return state;
  }
}
