/**
 * Pure logic for ordering the Experience & Education Timeline.
 *
 * Framework-agnostic (no DOM / Three.js) so it can be unit- and
 * property-tested in isolation. See design "Experience Timeline" and
 * Requirement 5.1.
 *
 * This module is the target of Property 7 (timeline is ordered
 * reverse-chronologically).
 */

import type { TimelineEntry } from '@/types';

/**
 * Convert an ISO `yyyy-mm` or `yyyy-mm-dd` date string into a single,
 * monotonically-ordered numeric key suitable for comparison.
 *
 * Missing month/day components default to `1` (start of the period), so a
 * `yyyy-mm` value compares as the first day of that month. The encoding
 * `year * 10000 + month * 100 + day` preserves chronological order for any
 * realistic year/month/day combination.
 */
function parseIsoToValue(iso: string): number {
  const [yearPart, monthPart, dayPart] = iso.split('-');
  const year = Number(yearPart);
  const month = monthPart !== undefined ? Number(monthPart) : 1;
  const day = dayPart !== undefined ? Number(dayPart) : 1;
  return year * 10000 + month * 100 + day;
}

/**
 * The "effective date" used to order an entry.
 *
 * A `null` end date means the entry is ongoing ("present") and is therefore
 * treated as the most recent possible date.
 */
function effectiveDateValue(endDate: string | null): number {
  if (endDate === null) {
    return Number.POSITIVE_INFINITY;
  }
  return parseIsoToValue(endDate);
}

/**
 * Order timeline entries reverse-chronologically (most recent first).
 *
 * The effective date for ordering is each entry's `endDate`; a `null` end date
 * ("present") sorts as the most recent. The returned array is a permutation of
 * the input — the input is never mutated — and the ordering is stable: entries
 * with equal effective dates retain their original relative order, making the
 * result fully deterministic (Req 5.1).
 */
export function sortTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const valueA = effectiveDateValue(a.entry.endDate);
      const valueB = effectiveDateValue(b.entry.endDate);
      if (valueA !== valueB) {
        // Descending by effective date (most recent first).
        return valueB - valueA;
      }
      // Tie-break on original index to keep the sort stable/deterministic.
      return a.index - b.index;
    })
    .map(({ entry }) => entry);
}
