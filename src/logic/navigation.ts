/**
 * Pure navigation logic for the Interactive Developer Portfolio.
 *
 * This module is framework-agnostic (no React/Three.js/DOM access) so it can be
 * unit- and property-tested in isolation. It covers two concerns from the
 * design's "Navigation" section:
 *
 *  - Deriving the ordered navigation model from the static portfolio content
 *    (Req 3.1, 8.4).
 *  - Resolving which Section is "active" given the current scroll position
 *    (Req 8.3).
 */

import type { NavLink, PortfolioData, SectionId } from '@/types';

/**
 * The canonical Section order used throughout the portfolio's navigation.
 * Every visible Section appears here exactly once, in render order.
 */
const CANONICAL_SECTION_ORDER: readonly SectionId[] = [
  'hero',
  'about',
  'skills',
  'projects',
  'experience',
  'contact',
] as const;

/** Human-readable navigation labels for each Section. */
const SECTION_LABELS: Record<SectionId, string> = {
  hero: 'Home',
  about: 'About',
  skills: 'Skills',
  projects: 'Projects',
  experience: 'Experience',
  contact: 'Contact',
};

/**
 * Decide whether a Section should be visible (and therefore present in the
 * navigation model) for the given portfolio content.
 *
 * Only the Skills Section is conditional: it is visible if and only if at least
 * one skill node is defined (Req 3.1). All other Sections are always present.
 */
function isSectionVisible(id: SectionId, data: PortfolioData): boolean {
  if (id === 'skills') {
    return data.skills.length > 0;
  }
  return true;
}

/**
 * Derive the ordered navigation model from the static portfolio content.
 *
 * The returned links cover exactly the visible Sections, in the canonical order
 * (Hero, About, Skills, Projects, Experience, Contact). The Skills link is
 * included if and only if at least one skill node is defined, so the presence
 * of the Skills link equals the Skills Section's visibility flag (Req 3.1, 8.4).
 *
 * Every returned link has `visible: true`; non-visible Sections are omitted
 * entirely rather than returned in a hidden state.
 */
export function deriveNavLinks(data: PortfolioData): NavLink[] {
  return CANONICAL_SECTION_ORDER.map<NavLink>((id) => ({
    id,
    label: SECTION_LABELS[id],
    visible: isSectionVisible(id, data),
  })).filter((link) => link.visible);
}

/**
 * Resolve which Section should be highlighted as active given the current
 * scroll position (Req 8.3).
 *
 * Each section reports the document offset of its top edge in `top`, and
 * `viewportTop` is the document offset of the top of the viewport. A section's
 * top edge is considered "within the viewport" when it sits at or below the top
 * of the viewport (`top >= viewportTop`); edges that have scrolled above the top
 * are no longer within view.
 *
 * Among the edges within the viewport, the one nearest the top of the viewport
 * (the smallest non-negative offset) wins. Ties resolve to the first such
 * section in the provided order. When no section edge is within the viewport,
 * the previously active section is retained.
 *
 * The inputs are never mutated.
 */
export function resolveActiveSection(
  sections: { id: SectionId; top: number }[],
  viewportTop: number,
  previousActive: SectionId,
): SectionId {
  let bestId: SectionId | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const section of sections) {
    const distance = section.top - viewportTop;

    // Only edges at or below the top of the viewport are "within" it.
    if (distance < 0) {
      continue;
    }

    if (distance < bestDistance) {
      bestDistance = distance;
      bestId = section.id;
    }
  }

  return bestId ?? previousActive;
}
