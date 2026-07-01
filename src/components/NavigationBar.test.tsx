/**
 * Unit/timing tests for `NavigationBar` (Task 13.3).
 *
 * - Req 8.5: below 768px viewport width the full link list is replaced by a
 *   hamburger toggle button; at/above 768px the full link list renders and
 *   no hamburger is present.
 * - Req 8.2 / 13.2: clicking a link scrolls to the target Section via
 *   `scrollIntoView`, instantly (`behavior: 'auto'`) under reduced motion
 *   and smoothly (`behavior: 'smooth'`) otherwise.
 * - Req 8.3 / 8.4 (supporting context): the link whose Section is nearest
 *   the top of the viewport gets `aria-current="true"` and the active
 *   class, recomputed on `scroll`.
 * - Req 8.6 / 8.7 (supporting context): opening the mobile panel moves
 *   focus to its close button; Escape closes it and returns focus to the
 *   hamburger toggle.
 */

import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import { NavigationBar } from './NavigationBar';

vi.mock('@env/index', () => ({
  useEnvironment: vi.fn(),
}));

import { useEnvironment } from '@env/index';

const DEFAULT_CAPABILITY = {
  logicalCores: 4,
  hasDedicatedGpu: false,
  webglSupported: true,
};

function mockEnvironment(overrides: Partial<EnvironmentState> = {}): void {
  vi.mocked(useEnvironment).mockReturnValue({
    capability: DEFAULT_CAPABILITY,
    viewportWidth: 1024,
    prefersReducedMotion: false,
    prefersColorScheme: 'light',
    ...overrides,
  });
}

/** Renders `<div id="...">` stand-ins for every Section a nav link targets. */
function renderSectionTargets() {
  return render(
    <>
      <div id="hero" />
      <div id="about" />
      <div id="skills" />
      <div id="projects" />
      <div id="experience" />
      <div id="contact" />
    </>,
  );
}

describe('NavigationBar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('mobile breakpoint at 768px (Req 8.5)', () => {
    it('renders a hamburger toggle and no full link list below 768px', () => {
      mockEnvironment({ viewportWidth: 500 });
      render(<NavigationBar />);

      expect(
        screen.getByRole('button', { name: 'Open navigation menu' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('renders the full link list and no hamburger at/above 768px', () => {
      mockEnvironment({ viewportWidth: 1024 });
      render(<NavigationBar />);

      expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
      expect(
        screen.queryByRole('button', { name: 'Open navigation menu' }),
      ).not.toBeInTheDocument();
    });

    it('still shows the full link list exactly at the 768px boundary (>= 768 is desktop)', () => {
      mockEnvironment({ viewportWidth: 768 });
      render(<NavigationBar />);

      expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
      expect(
        screen.queryByRole('button', { name: 'Open navigation menu' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('scroll-to-section on link click (Req 8.2, 13.2)', () => {
    it('scrolls smoothly when reduced motion is not preferred', () => {
      mockEnvironment({ viewportWidth: 1024, prefersReducedMotion: false });
      renderSectionTargets();
      render(<NavigationBar />);

      const scrollIntoViewSpy = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoViewSpy;

      fireEvent.click(screen.getByRole('link', { name: 'About' }));

      expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' });
    });

    it('scrolls instantly when reduced motion is preferred', () => {
      mockEnvironment({ viewportWidth: 1024, prefersReducedMotion: true });
      renderSectionTargets();
      render(<NavigationBar />);

      const scrollIntoViewSpy = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoViewSpy;

      fireEvent.click(screen.getByRole('link', { name: 'About' }));

      expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'auto' });
    });
  });

  describe('active-link highlight on scroll (Req 8.3, 8.4)', () => {
    it('marks the link whose Section is nearest the top of the viewport as active', () => {
      mockEnvironment({ viewportWidth: 1024 });
      renderSectionTargets();
      render(<NavigationBar />);

      const topsById: Record<string, number> = {
        hero: -500,
        about: 0,
        skills: 400,
        projects: 800,
        experience: 1200,
        contact: 1600,
      };

      // eslint-disable-next-line @typescript-eslint/no-this-alias
      Element.prototype.getBoundingClientRect = function (
        this: HTMLElement,
      ): DOMRect {
        const top = topsById[this.id] ?? 0;
        return {
          top,
          bottom: top + 100,
          left: 0,
          right: 0,
          width: 0,
          height: 100,
          x: 0,
          y: top,
          toJSON() {
            return this;
          },
        } as DOMRect;
      };

      fireEvent.scroll(window);

      const aboutLink = screen.getByRole('link', { name: 'About' });
      expect(aboutLink).toHaveAttribute('aria-current', 'true');
      expect(aboutLink.className).toContain('navigation-bar__link--active');

      const heroLink = screen.getByRole('link', { name: 'Home' });
      expect(heroLink).not.toHaveAttribute('aria-current');
    });

    it('re-resolves the active link to a new nearest Section after scrolling further', () => {
      mockEnvironment({ viewportWidth: 1024 });
      renderSectionTargets();
      render(<NavigationBar />);

      const topsById: Record<string, number> = {
        hero: -1200,
        about: -800,
        skills: -400,
        projects: 0,
        experience: 400,
        contact: 800,
      };

      // eslint-disable-next-line @typescript-eslint/no-this-alias
      Element.prototype.getBoundingClientRect = function (
        this: HTMLElement,
      ): DOMRect {
        const top = topsById[this.id] ?? 0;
        return {
          top,
          bottom: top + 100,
          left: 0,
          right: 0,
          width: 0,
          height: 100,
          x: 0,
          y: top,
          toJSON() {
            return this;
          },
        } as DOMRect;
      };

      fireEvent.scroll(window);

      const projectsLink = screen.getByRole('link', { name: 'Projects' });
      expect(projectsLink).toHaveAttribute('aria-current', 'true');
    });
  });

  describe('mobile overlay panel (Req 8.6, 8.7)', () => {
    it('opens the panel and moves focus to its close button when the hamburger is clicked', () => {
      mockEnvironment({ viewportWidth: 500 });
      render(<NavigationBar />);

      const hamburger = screen.getByRole('button', { name: 'Open navigation menu' });
      fireEvent.click(hamburger);

      const dialog = screen.getByRole('dialog', { name: 'Navigation menu' });
      expect(dialog).toBeInTheDocument();

      const closeButton = within(dialog).getByRole('button', {
        name: 'Close navigation menu',
      });
      expect(closeButton).toHaveFocus();
    });

    it('closes the panel and returns focus to the hamburger on Escape', () => {
      mockEnvironment({ viewportWidth: 500 });
      render(<NavigationBar />);

      const hamburger = screen.getByRole('button', { name: 'Open navigation menu' });
      fireEvent.click(hamburger);

      const dialog = screen.getByRole('dialog', { name: 'Navigation menu' });
      fireEvent.keyDown(dialog, { key: 'Escape' });

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(hamburger).toHaveFocus();
    });
  });
});
