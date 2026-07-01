/**
 * NavigationBar — fixed top navigation driven by the navigation model, with
 * active-link tracking, animated scroll-to-section, and a mobile hamburger
 * overlay. See design "Navigation" and Requirements 8.1-8.7, 13.2.
 *
 * - Req 8.1: rendered with `position: fixed; top: 0`, so it stays visible
 *   while the Visitor scrolls.
 * - Req 8.2 / 13.2: clicking a link scrolls to `document.getElementById(id)`
 *   via `scrollIntoView({ behavior })`, mirroring the convention in
 *   `HeroSection.tsx`'s `scrollToProjects` — `behavior` is `'auto'` (instant)
 *   under reduced motion and `'smooth'` otherwise. Native smooth-scroll is
 *   browser-timed; task 9.4 established the ≤600ms pattern for this project.
 * - Req 8.3 / 8.4: `navLinks` come from `deriveNavLinks(portfolioData)`,
 *   already in canonical order (Hero, About, Skills?, Projects, Experience,
 *   Contact) with Skills present only when visible. A `scroll` listener
 *   measures each mounted section's `getBoundingClientRect().top` (skipping
 *   any not-yet-mounted section) and feeds `{id, top}[]` plus `viewportTop: 0`
 *   (since `getBoundingClientRect().top` is already viewport-relative) to
 *   `resolveActiveSection`, storing the result in state seeded from the
 *   previous value so "no section in view" retains the last active link.
 *   The active link gets `aria-current="true"` plus an underline (a non-color
 *   cue; the full Req 11.5 treatment is a later task).
 * - Req 8.5: below 768px viewport width (`useEnvironment().viewportWidth`),
 *   the full link list is replaced by a hamburger toggle button.
 * - Req 8.6: opening the hamburger renders a full-viewport overlay panel,
 *   moves focus to its close button, and traps Tab/Shift+Tab focus within
 *   the panel's focusable elements.
 * - Req 8.7: clicking a link inside the panel, clicking the backdrop outside
 *   the panel, or pressing Escape all close the panel and return focus to
 *   the hamburger toggle button.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { NavLink, SectionId } from '@/types';
import { deriveNavLinks, resolveActiveSection } from '@logic/navigation';
import { useEnvironment } from '@env/index';
import { portfolioData } from '@data/portfolio';
import './NavigationBar.css';

/** Viewport width (px) below which the nav collapses to a hamburger (Req 8.5). */
const MOBILE_BREAKPOINT_PX = 768;

/** Selector used to enumerate the mobile panel's focusable elements for the focus trap. */
const FOCUSABLE_SELECTOR = 'a, button';

const navLinks: NavLink[] = deriveNavLinks(portfolioData);

/**
 * Scrolls to the Section identified by `id`, instantly under reduced motion
 * and smoothly otherwise (Req 8.2, 13.2). No-ops if the Section isn't
 * mounted yet.
 */
function scrollToSection(id: SectionId, prefersReducedMotion: boolean): void {
  const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
  document.getElementById(id)?.scrollIntoView({ behavior });
}

export function NavigationBar(): JSX.Element {
  const { viewportWidth, prefersReducedMotion } = useEnvironment();
  const isMobile = viewportWidth < MOBILE_BREAKPOINT_PX;

  const [activeId, setActiveId] = useState<SectionId>(navLinks[0]?.id ?? 'hero');
  const [isOpen, setIsOpen] = useState(false);

  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Req 8.3: track which Section is active by measuring each link's target
  // element's top-edge offset relative to the viewport on every scroll.
  useEffect(() => {
    const handleScroll = () => {
      const sections = navLinks
        .map((link) => {
          const el = document.getElementById(link.id);
          return el ? { id: link.id, top: el.getBoundingClientRect().top } : null;
        })
        .filter((s): s is { id: SectionId; top: number } => s !== null);

      setActiveId((previous) => resolveActiveSection(sections, 0, previous));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Establish the initial active link from current scroll position.
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Req 8.7: close the overlay and return focus to the hamburger toggle.
  const closePanel = useCallback(() => {
    setIsOpen(false);
    hamburgerRef.current?.focus();
  }, []);

  const openPanel = useCallback(() => {
    setIsOpen(true);
  }, []);

  // Req 8.6: on open, move keyboard focus into the panel.
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus();
    }
  }, [isOpen]);

  const handleLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, id: SectionId) => {
      event.preventDefault();
      if (isOpen) {
        closePanel();
      }
      scrollToSection(id, prefersReducedMotion);
    },
    [isOpen, closePanel, prefersReducedMotion],
  );

  // Req 8.6 / 8.7: focus trap + Escape-to-close within the mobile panel.
  const handlePanelKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) {
        return;
      }

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (event.shiftKey) {
        if (current === first || !panelRef.current.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (current === last || !panelRef.current.contains(current)) {
          event.preventDefault();
          first.focus();
        }
      }
    },
    [closePanel],
  );

  // Req 8.7: tapping outside the panel (the backdrop) closes it.
  const handleBackdropClick = useCallback(() => {
    closePanel();
  }, [closePanel]);

  const renderLink = (link: NavLink, className: string) => (
    <a
      key={link.id}
      href={`#${link.id}`}
      className={
        activeId === link.id ? `${className} navigation-bar__link--active` : className
      }
      aria-current={activeId === link.id ? 'true' : undefined}
      onClick={(event) => handleLinkClick(event, link.id)}
    >
      {link.label}
    </a>
  );

  return (
    <nav className="navigation-bar" aria-label="Primary">
      {isMobile ? (
        <button
          type="button"
          ref={hamburgerRef}
          className="navigation-bar__hamburger"
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          onClick={openPanel}
        >
          <span aria-hidden="true">☰</span>
        </button>
      ) : (
        <ul className="navigation-bar__list">
          {navLinks.map((link) => (
            <li key={link.id}>{renderLink(link, 'navigation-bar__link')}</li>
          ))}
        </ul>
      )}

      {isMobile && isOpen ? (
        <div className="navigation-bar__backdrop" onClick={handleBackdropClick}>
          <div
            ref={panelRef}
            className="navigation-bar__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={handlePanelKeyDown}
          >
            <button
              type="button"
              ref={closeButtonRef}
              className="navigation-bar__close"
              aria-label="Close navigation menu"
              onClick={closePanel}
            >
              <span aria-hidden="true">×</span>
            </button>
            <ul className="navigation-bar__panel-list">
              {navLinks.map((link) => (
                <li key={link.id}>{renderLink(link, 'navigation-bar__panel-link')}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </nav>
  );
}

export default NavigationBar;
