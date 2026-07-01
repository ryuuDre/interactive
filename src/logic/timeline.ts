/**
 * Pure logic for the Experience Timeline accordion.
 *
 * Framework-agnostic (no React / Three.js / DOM) reducer covering the
 * accordion expand/collapse behavior from the design's "Experience Timeline"
 * section:
 *
 *  - At most one entry is expanded at any time; expanding an entry collapses
 *    any previously expanded one (Req 5.4, 5.6).
 *  - Toggling the currently-expanded entry collapses fully, returning to the
 *    "none expanded" state (Req 5.4).
 *  - The action is origin-agnostic: the same toggle is dispatched whether it
 *    originates from a pointer click or an Enter/Space keyboard activation
 *    (Req 5.7).
 *
 * This reducer is the target of Property 6 (the accordion keeps at most one
 * entry expanded) and supporting unit tests.
 */

/**
 * Accordion state for the Timeline.
 *
 * `expandedId === null` is the fully-collapsed view with no entry expanded; a
 * non-null value is the id of the single currently-expanded entry. The
 * invariant that at most one entry is expanded is encoded directly by storing a
 * single id rather than a set.
 */
export interface TimelineAccordionState {
  expandedId: string | null;
}

/** The default view: no entry expanded. */
export const initialTimelineAccordionState: TimelineAccordionState = {
  expandedId: null,
};

/**
 * The single, origin-agnostic toggle action.
 *
 * The same action is dispatched whether the toggle originates from a pointer
 * click or from an Enter/Space keyboard activation (Req 5.7) — the reducer has
 * no notion of input origin, so behavior is identical across sources.
 */
export interface ToggleEntryAction {
  type: 'toggleEntry';
  id: string;
}

/** All actions accepted by {@link timelineAccordionReducer}. */
export type TimelineAccordionAction = ToggleEntryAction;

/** Convenience constructor for the toggle action. */
export function toggleEntry(id: string): ToggleEntryAction {
  return { type: 'toggleEntry', id };
}

/**
 * Reduce a toggle action against the current accordion state.
 *
 * Toggling an entry that is not currently expanded expands it, collapsing any
 * previously expanded entry (accordion behavior, Req 5.6) so that at most one
 * entry is ever expanded (Req 5.4). Toggling the currently-expanded entry
 * collapses fully, returning to the "none expanded" state. Because the action
 * is its own inverse for a given id, dispatching the same toggle twice in a row
 * always returns to a fully-collapsed state.
 */
export function timelineAccordionReducer(
  state: TimelineAccordionState,
  action: TimelineAccordionAction,
): TimelineAccordionState {
  switch (action.type) {
    case 'toggleEntry':
      return {
        expandedId: state.expandedId === action.id ? null : action.id,
      };
    default:
      return state;
  }
}
