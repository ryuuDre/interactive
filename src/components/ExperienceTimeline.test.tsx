/**
 * Unit tests for `ExperienceTimeline` — scroll-triggered entrance via
 * IntersectionObserver, accordion expand/collapse detail rendering, and
 * reduced-motion disabling of the entrance animation.
 *
 * Validates: Requirements 5.2, 5.3, 13.1.
 *
 * jsdom does not implement `IntersectionObserver`, so a minimal mock class
 * is installed that captures the callback passed to its constructor,
 * letting tests manually invoke it to simulate the entry scrolling into
 * view (per the pattern noted in `ExperienceTimeline.tsx`'s own doc comment
 * about the one-time entrance observer).
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import { ExperienceTimeline } from './ExperienceTimeline';

const baseEnvironment: EnvironmentState = {
  capability: { logicalCores: 4, hasDedicatedGpu: false, webglSupported: true },
  viewportWidth: 1024,
  prefersReducedMotion: false,
  prefersColorScheme: 'light',
};

let mockEnvironment: EnvironmentState = baseEnvironment;

vi.mock('@env/index', () => ({
  useEnvironment: () => mockEnvironment,
}));

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
}

describe('ExperienceTimeline scroll-triggered entrance (Req 5.2)', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.unstubAllGlobals();
  });

  it('adds the visible class once the observer reports intersection', () => {
    render(<ExperienceTimeline />);

    const items = screen.getAllByRole('listitem');
    expect(items[0]).not.toHaveClass('timeline-entry--visible');

    const observerInstance = MockIntersectionObserver.instances[0];
    expect(observerInstance).toBeDefined();

    act(() => {
      observerInstance.callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        observerInstance as unknown as IntersectionObserver,
      );
    });

    expect(items[0]).toHaveClass('timeline-entry--visible');
  });

  it('does not add the visible class while not intersecting', () => {
    render(<ExperienceTimeline />);

    const items = screen.getAllByRole('listitem');
    const observerInstance = MockIntersectionObserver.instances[0];

    act(() => {
      observerInstance.callback(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        observerInstance as unknown as IntersectionObserver,
      );
    });

    expect(items[0]).not.toHaveClass('timeline-entry--visible');
  });
});

describe('ExperienceTimeline accordion expand/collapse (Req 5.3)', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.unstubAllGlobals();
  });

  it('renders the expanded detail block on header click and removes it on re-click', () => {
    render(<ExperienceTimeline />);

    const header = screen.getByRole('button', { name: /senior software engineer/i });

    expect(
      screen.queryByText(/Lead engineer on a real-time collaboration platform/i),
    ).not.toBeInTheDocument();

    fireEvent.click(header);

    expect(
      screen.getByText(/Lead engineer on a real-time collaboration platform/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Cut p95 page load by 45%/i)).toBeInTheDocument();
    expect(header).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(header);

    expect(
      screen.queryByText(/Lead engineer on a real-time collaboration platform/i),
    ).not.toBeInTheDocument();
    expect(header).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('ExperienceTimeline reduced-motion disabling (Req 13.1)', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.unstubAllGlobals();
  });

  it('marks entries no-motion and immediately visible without any observer intersection', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: true };
    render(<ExperienceTimeline />);

    const items = screen.getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item).toHaveClass('timeline-entry--no-motion');
      expect(item).toHaveClass('timeline-entry--visible');
    }

    // No observer should have been created under reduced motion.
    expect(MockIntersectionObserver.instances.length).toBe(0);
  });
});
