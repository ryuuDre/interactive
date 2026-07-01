/**
 * Unit tests for `ThemeProvider` localStorage-unavailable degradation:
 * a throwing/unavailable `localStorage` (e.g. private browsing) must not
 * surface any error to the visitor, and the theme must fall back to the
 * system `prefers-color-scheme` preference.
 *
 * Validates: Requirements 12.5.
 * Design: Error Handling ("localStorage unavailable" -> fall back to
 * system color scheme, no visitor-facing error).
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeContext';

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

/**
 * Replaces `window.localStorage` with a stand-in whose `getItem`/`setItem`
 * throw, simulating unavailable storage (private browsing, disabled
 * storage, quota errors, etc).
 */
function mockThrowingLocalStorage(): void {
  Object.defineProperty(window, 'localStorage', {
    writable: true,
    configurable: true,
    value: {
      getItem: vi.fn(() => {
        throw new Error('localStorage unavailable');
      }),
      setItem: vi.fn(() => {
        throw new Error('localStorage unavailable');
      }),
      removeItem: vi.fn(),
      clear: vi.fn(),
    },
  });
}

function renderTheme() {
  return renderHook(() => useTheme(), {
    wrapper: ({ children }) => <ThemeProvider>{children}</ThemeProvider>,
  });
}

describe('ThemeProvider localStorage-unavailable degradation (Req 12.5)', () => {
  const originalLocalStorage = window.localStorage;

  afterEach(() => {
    Object.defineProperty(window, 'localStorage', {
      writable: true,
      configurable: true,
      value: originalLocalStorage,
    });
    vi.restoreAllMocks();
  });

  it('falls back to the system preference (dark) when localStorage.getItem throws, without throwing', () => {
    mockSystemColorScheme('dark');
    mockThrowingLocalStorage();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    let result: ReturnType<typeof renderTheme>['result'];
    expect(() => {
      ({ result } = renderTheme());
    }).not.toThrow();

    expect(result!.current.theme).toBe('dark');
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('falls back to the system preference (light) when localStorage.getItem throws, without throwing', () => {
    mockSystemColorScheme('light');
    mockThrowingLocalStorage();

    const { result } = renderTheme();

    expect(result.current.theme).toBe('light');
  });

  it('setTheme does not throw when localStorage.setItem throws, and still updates state', () => {
    mockSystemColorScheme('light');
    mockThrowingLocalStorage();

    const { result } = renderTheme();

    expect(() => {
      act(() => {
        result.current.setTheme('dark');
      });
    }).not.toThrow();

    expect(result.current.theme).toBe('dark');
  });

  it('toggleTheme does not throw when localStorage.setItem throws, and still updates state', () => {
    mockSystemColorScheme('light');
    mockThrowingLocalStorage();

    const { result } = renderTheme();
    expect(result.current.theme).toBe('light');

    expect(() => {
      act(() => {
        result.current.toggleTheme();
      });
    }).not.toThrow();

    expect(result.current.theme).toBe('dark');

    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.theme).toBe('light');
  });
});
