/**
 * Experience Timeline — reverse-chronological list of work and education
 * entries with scroll-triggered entrance animation and a single-expansion
 * accordion. See design "Experience Timeline" and Requirements 5.1, 5.2,
 * 5.3, 5.4, 5.6, 5.7, 13.1.
 *
 * - Req 5.1: entries are ordered via the pure `sortTimeline` function.
 * - Req 5.2 / 13.1: each entry observes itself with an `IntersectionObserver`
 *   and flips a `visible` class once it first enters the viewport, which
 *   drives a CSS `opacity`/`transform` transition capped at 400ms (see
 *   `ExperienceTimeline.css`). Under `prefersReducedMotion`, the observer is
 *   never created — entries start (and stay) visible with `transition: none`
 *   applied via a `--no-motion` class, so no entrance animation plays.
 * - Req 5.3 / 5.4 / 5.6: a single `useReducer(timelineAccordionReducer, ...)`
 *   instance is shared across the whole list, so `state.expandedId` can name
 *   at most one entry; toggling dispatches the same origin-agnostic
 *   `toggleEntry(id)` action used by the reducer's own tests.
 * - Req 5.7: each entry's clickable header is a native `<button>`, which the
 *   browser already activates on both Enter and Space, dispatching the same
 *   `onClick` handler (and therefore the same `toggleEntry` action) regardless
 *   of input origin.
 */

import { useEffect, useReducer, useRef, useState } from 'react';
import { sortTimeline } from '@logic/sortTimeline';
import {
  initialTimelineAccordionState,
  timelineAccordionReducer,
  toggleEntry,
} from '@logic/timeline';
import { useEnvironment } from '@env/index';
import { portfolioData } from '@data/portfolio';
import type { TimelineEntry } from '@/types';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './ExperienceTimeline.css';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Format an ISO `yyyy-mm` or `yyyy-mm-dd` string as `"Mon YYYY"`. */
function formatIsoDate(iso: string): string {
  const [year, month] = iso.split('-');
  const monthIndex = month !== undefined ? Number(month) - 1 : 0;
  const monthName = MONTH_NAMES[monthIndex] ?? '';
  return `${monthName} ${year}`.trim();
}

/** Format a start/end pair as a human-readable date range, `null` end => "Present". */
function formatDateRange(startDate: string, endDate: string | null): string {
  const start = formatIsoDate(startDate);
  const end = endDate === null ? 'Present' : formatIsoDate(endDate);
  return `${start} – ${end}`;
}

interface TimelineItemProps {
  entry: TimelineEntry;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  prefersReducedMotion: boolean;
}

/**
 * A single Timeline entry: an entrance-animated `<li>` containing a toggle
 * `<button>` header (title/organization/dates) and a conditionally-rendered
 * detail block (description + details).
 */
function TimelineItem({
  entry,
  isExpanded,
  onToggle,
  prefersReducedMotion,
}: TimelineItemProps): JSX.Element {
  // Req 13.1: under reduced motion, entries start (and stay) visible so no
  // entrance transition ever plays.
  const [visible, setVisible] = useState(prefersReducedMotion);
  const itemRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion) {
      setVisible(true);
      return;
    }

    const node = itemRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      // No observer support (or no node yet): fall back to visible so the
      // entry is never stuck hidden.
      setVisible(true);
      return;
    }

    // Req 5.2: reveal the entry (triggering the ≤400ms CSS transition) the
    // first time it scrolls into the viewport, then stop observing — this is
    // a one-time entrance, not a repeating scroll effect.
    const observer = new IntersectionObserver(
      (observedEntries) => {
        for (const observedEntry of observedEntries) {
          if (observedEntry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const dateRange = formatDateRange(entry.startDate, entry.endDate);
  const itemClassName = [
    'timeline-entry',
    visible ? 'timeline-entry--visible' : '',
    prefersReducedMotion ? 'timeline-entry--no-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li ref={itemRef} className={itemClassName}>
      <button
        type="button"
        className="timeline-entry-header"
        aria-expanded={isExpanded}
        onClick={() => onToggle(entry.id)}
      >
        <h3 className="timeline-entry-title">{entry.title}</h3>
        <p className="timeline-entry-org">{entry.organization}</p>
        <p className="timeline-entry-dates">{dateRange}</p>
      </button>
      {isExpanded && (
        <div className="timeline-entry-detail">
          <p className="timeline-entry-description">{entry.description}</p>
          {entry.details.length > 0 && (
            <ul className="timeline-entry-details-list">
              {entry.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Self-contained Experience Timeline Section.
 *
 * Reads entries from `portfolioData.timeline` and motion preference from
 * `useEnvironment()`, so it takes no props.
 */
export function ExperienceTimeline(): JSX.Element {
  const { prefersReducedMotion } = useEnvironment();
  // Req 5.6: one shared reducer instance so at most one entry across the
  // entire list can be expanded at a time.
  const [state, dispatch] = useReducer(
    timelineAccordionReducer,
    initialTimelineAccordionState,
  );
  const sortedEntries = sortTimeline(portfolioData.timeline);

  const handleToggle = (id: string) => dispatch(toggleEntry(id));

  return (
    <section
      id="experience"
      className="experience-section"
      aria-label="Experience and education timeline"
    >
      <h2 className="experience-heading">Experience &amp; Education</h2>
      <ul className="timeline-list">
        {sortedEntries.map((entry) => (
          <TimelineItem
            key={entry.id}
            entry={entry}
            isExpanded={state.expandedId === entry.id}
            onToggle={handleToggle}
            prefersReducedMotion={prefersReducedMotion}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * `ExperienceTimeline` pre-wrapped in a {@link SectionErrorBoundary} (Req
 * 9.2) so a render fault in this Section can't blank the rest of the
 * portfolio when assembled into the App shell (task 16.1). This is the
 * default export; any test importing the raw `ExperienceTimeline` named
 * export above directly is unaffected by this wrapping.
 */
function ExperienceTimelineWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <ExperienceTimeline />
    </SectionErrorBoundary>
  );
}

export default ExperienceTimelineWithErrorBoundary;
