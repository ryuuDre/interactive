/**
 * Unit tests for `EnvironmentProvider` reactivity:
 * - `prefers-reduced-motion` and `prefers-color-scheme` update live via
 *   `matchMedia(...).addEventListener('change', ...)`, without remounting.
 * - `viewportWidth` updates live on the window `resize` event.
 *
 * Validates: Requirements 13.3 (and the closely related 8.5 width breakpoint
 * reactivity that shares the same "reactive, not read-once" design intent).
 * Design: Environment & Providers / Error Handling
 * ("Reduced-motion / color-scheme / width changes" -> apply reactively).
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeviceCapability } from '@/types';
import { EnvironmentProvider, useEnvironment } from './EnvironmentContext';

// `capability` is sourced from `getDeviceCapability()`, which probes a real
// WebGL context. jsdom doesn't implement `HTMLCanvasElement.getContext` and
// logs noisy "Not implemented" errors for it; mock it out since `capability`
// itself isn't under test here (see EnvironmentContext.tsx's own doc comment:
// capability is read once and cached, the reactive fields are the target).
vi.mock('./deviceCapability', () => ({
  getDeviceCapability: vi.fn(
    (): DeviceCapability => ({
      logicalCores: 4,
      hasDedicatedGpu: false,
      webglSupported: true,
    }),
  ),
}));

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DARK_COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

type ChangeListener = (event: { matches: boolean }) => void;

/**
 * A controllable `window.matchMedia` stand-in that implements the modern
 * `addEventListener`/`removeEventListener` change-listener API (the one
 * `EnvironmentContext`'s `subscribeToMediaQuery` prefers) and lets tests
 * fire a `change` event per query on demand.
 */
function installMatchMediaMock(initialMatches: Record<string, boolean>) {
  const listenersByQuery = new Map<string, Set<ChangeListener>>();
  const matchesByQuery = new Map<string, boolean>(Object.entries(initialMatches));

  const matchMedia = vi.fn((query: string): MediaQueryList => {
    if (!listenersByQuery.has(query)) {
      listenersByQuery.set(query, new Set());
    }
    const listeners = listenersByQuery.get(query) as Set<ChangeListener>;

    return {
      get matches() {
        return matchesByQuery.get(query) ?? false;
      },
      media: query,
      addEventListener: vi.fn((event: string, listener: ChangeListener) => {
        if (event === 'change') listeners.add(listener);
      }),
      removeEventListener: vi.fn((event: string, listener: ChangeListener) => {
        if (event === 'change') listeners.delete(listener);
      }),
    } as unknown as MediaQueryList;
  });

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: matchMedia,
  });

  return {
    /** Simulates the OS/browser firing a `change` event for `query`. */
    fireChange(query: string, matches: boolean): void {
      matchesByQuery.set(query, matches);
      const listeners = listenersByQuery.get(query);
      listeners?.forEach((listener) => listener({ matches }));
    },
  };
}

function renderEnvironment() {
  return renderHook(() => useEnvironment(), {
    wrapper: ({ children }) => <EnvironmentProvider>{children}</EnvironmentProvider>,
  });
}

describe('EnvironmentProvider reactivity', () => {
  const originalInnerWidth = window.innerWidth;

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
  });

  it('updates prefersReducedMotion live when the matchMedia change event fires (Req 13.3)', () => {
    const mock = installMatchMediaMock({ [REDUCED_MOTION_QUERY]: false });
    const { result } = renderEnvironment();

    expect(result.current.prefersReducedMotion).toBe(false);

    act(() => {
      mock.fireChange(REDUCED_MOTION_QUERY, true);
    });
    expect(result.current.prefersReducedMotion).toBe(true);

    act(() => {
      mock.fireChange(REDUCED_MOTION_QUERY, false);
    });
    expect(result.current.prefersReducedMotion).toBe(false);
  });

  it('updates prefersColorScheme live when the matchMedia change event fires (Req 13.3)', () => {
    const mock = installMatchMediaMock({ [DARK_COLOR_SCHEME_QUERY]: false });
    const { result } = renderEnvironment();

    expect(result.current.prefersColorScheme).toBe('light');

    act(() => {
      mock.fireChange(DARK_COLOR_SCHEME_QUERY, true);
    });
    expect(result.current.prefersColorScheme).toBe('dark');

    act(() => {
      mock.fireChange(DARK_COLOR_SCHEME_QUERY, false);
    });
    expect(result.current.prefersColorScheme).toBe('light');
  });

  it('updates viewportWidth live on window resize, without remounting (Req 8.5/13.3)', () => {
    installMatchMediaMock({});
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });

    const { result } = renderEnvironment();
    expect(result.current.viewportWidth).toBe(1024);

    act(() => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 500,
      });
      window.dispatchEvent(new Event('resize'));
    });

    expect(result.current.viewportWidth).toBe(500);
  });
});
