/**
 * Unit/timing tests for `ThemeToggle` (Task 13.3).
 *
 * - Req 12.2: the accessible label always describes the action that
 *   activating the button will perform ("Switch to X mode"), and the
 *   visible text label reflects the *current* theme. Both flip together
 *   when the button is clicked.
 * - Req 12.3: the theme provider applies the new `data-theme` attribute to
 *   `document.documentElement` synchronously (same tick) on toggle, well
 *   within the 16ms/one-frame budget described in ThemeContext.tsx's own
 *   docs — no `waitFor`/timer advance should be needed to observe it.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@env/ThemeContext';
import { ThemeToggle } from './ThemeToggle';

const DARK_COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/** Mocks `window.matchMedia` to report a fixed `prefers-color-scheme`. */
function mockSystemColorScheme(scheme: 'light' | 'dark'): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query === DARK_COLOR_SCHEME_QUERY && scheme === 'dark',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

describe('ThemeToggle', () => {
  const originalLocalStorage = window.localStorage;

  beforeEach(() => {
    // No stored preference: theme resolution falls back to the system
    // preference (mocked to 'light' by default per-test below).
    window.localStorage.clear();
  });

  afterEach(() => {
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      configurable: true,
      value: originalLocalStorage,
    });
    document.documentElement.removeAttribute('data-theme');
    vi.restoreAllMocks();
  });

  it('reflects the current theme in the label and the opposite theme in aria-label (Req 12.2)', () => {
    mockSystemColorScheme('light');
    renderToggle();

    const button = screen.getByRole('button');
    expect(button).toHaveAccessibleName('Switch to dark mode');
    expect(button).toHaveTextContent('Light');
  });

  it('flips both the visible label and aria-label after a click (Req 12.2)', () => {
    mockSystemColorScheme('light');
    renderToggle();

    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(button).toHaveAccessibleName('Switch to light mode');
    expect(button).toHaveTextContent('Dark');

    fireEvent.click(button);

    expect(button).toHaveAccessibleName('Switch to dark mode');
    expect(button).toHaveTextContent('Light');
  });

  it('starts from a dark system preference and flips to light on click (Req 12.2)', () => {
    mockSystemColorScheme('dark');
    renderToggle();

    const button = screen.getByRole('button');
    expect(button).toHaveAccessibleName('Switch to light mode');
    expect(button).toHaveTextContent('Dark');

    fireEvent.click(button);

    expect(button).toHaveAccessibleName('Switch to dark mode');
    expect(button).toHaveTextContent('Light');
  });

  it('applies the new data-theme attribute to the document synchronously on click (Req 12.3)', () => {
    mockSystemColorScheme('light');
    renderToggle();

    // Initial mount already applies the resolved theme (light).
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    fireEvent.click(screen.getByRole('button'));

    // No `waitFor`/timer advance — the attribute must already be updated
    // in the same tick right after the click, per ThemeContext.tsx's
    // "same-tick DOM mutation, well within the 16ms budget" contract.
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button'));

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
