/**
 * EnvironmentProvider — reactive viewport width, `prefers-reduced-motion`,
 * and `prefers-color-scheme` (Requirements 8.5, 9.1, 12.x, 13.3).
 *
 * `capability` (WebGL support, GPU class, CPU cores) is read once via
 * `getDeviceCapability()` per the design ("read once at startup and
 * cached"). The remaining fields are genuinely reactive:
 *
 *   - `viewportWidth` updates on the window `resize` event and drives the
 *     768px navigation breakpoint (Req 8.5).
 *   - `prefersReducedMotion` and `prefersColorScheme` update via
 *     `matchMedia(...).addEventListener('change', ...)` so motion and
 *     theme behavior react live to OS-level changes without a page
 *     reload (Req 13.3, 12.1).
 *
 * All browser API access is guarded so this module degrades gracefully
 * (no throws) in non-browser/test environments.
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { EnvironmentState } from '@/types';
import { getDeviceCapability } from './deviceCapability';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DARK_COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/** Default viewport width used when `window` is unavailable (SSR/tests). */
const DEFAULT_VIEWPORT_WIDTH = 1024;

/** Reads the current viewport width, guarded against non-browser environments. */
function readViewportWidth(): number {
  try {
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number'
      ? window.innerWidth
      : DEFAULT_VIEWPORT_WIDTH;
  } catch {
    return DEFAULT_VIEWPORT_WIDTH;
  }
}

/** Safely creates a `MediaQueryList`, returning `null` if unavailable. */
function tryMatchMedia(query: string): MediaQueryList | null {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return null;
    }
    return window.matchMedia(query);
  } catch {
    return null;
  }
}

/** Reads whether `prefers-reduced-motion: reduce` currently matches. */
export function readPrefersReducedMotion(): boolean {
  return tryMatchMedia(REDUCED_MOTION_QUERY)?.matches ?? false;
}

/** Reads the current system color scheme via `prefers-color-scheme: dark`. */
export function readSystemColorScheme(): 'light' | 'dark' {
  return tryMatchMedia(DARK_COLOR_SCHEME_QUERY)?.matches ? 'dark' : 'light';
}

/**
 * Subscribes to a `MediaQueryList`'s `change` event, tolerating browsers
 * that only implement the legacy `addListener`/`removeListener` API, and
 * returns a no-op unsubscribe when matchMedia is unavailable entirely.
 */
function subscribeToMediaQuery(
  query: string,
  onChange: (matches: boolean) => void,
): () => void {
  const mql = tryMatchMedia(query);
  if (!mql) {
    return () => {};
  }

  const listener = (event: MediaQueryListEvent | MediaQueryList) => {
    onChange(event.matches);
  };

  try {
    mql.addEventListener('change', listener);
    return () => {
      try {
        mql.removeEventListener('change', listener);
      } catch {
        // Ignore teardown failures.
      }
    };
  } catch {
    // Legacy Safari/iOS fallback.
    try {
      mql.addListener(listener);
      return () => {
        try {
          mql.removeListener(listener);
        } catch {
          // Ignore teardown failures.
        }
      };
    } catch {
      return () => {};
    }
  }
}

const EnvironmentContext = createContext<EnvironmentState | null>(null);

export interface EnvironmentProviderProps {
  children: ReactNode;
}

/**
 * Provides {@link EnvironmentState} to the component tree. `capability` is
 * captured once; `viewportWidth`, `prefersReducedMotion`, and
 * `prefersColorScheme` stay in sync with the browser via resize and
 * matchMedia `change` listeners.
 */
export function EnvironmentProvider({ children }: EnvironmentProviderProps): JSX.Element {
  const capability = useMemo(() => getDeviceCapability(), []);
  const [viewportWidth, setViewportWidth] = useState<number>(readViewportWidth);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    readPrefersReducedMotion,
  );
  const [prefersColorScheme, setPrefersColorScheme] = useState<'light' | 'dark'>(
    readSystemColorScheme,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    const handleResize = () => setViewportWidth(readViewportWidth());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(
    () => subscribeToMediaQuery(REDUCED_MOTION_QUERY, setPrefersReducedMotion),
    [],
  );

  useEffect(
    () =>
      subscribeToMediaQuery(DARK_COLOR_SCHEME_QUERY, (matches) =>
        setPrefersColorScheme(matches ? 'dark' : 'light'),
      ),
    [],
  );

  const value = useMemo<EnvironmentState>(
    () => ({ capability, viewportWidth, prefersReducedMotion, prefersColorScheme }),
    [capability, viewportWidth, prefersReducedMotion, prefersColorScheme],
  );

  return <EnvironmentContext.Provider value={value}>{children}</EnvironmentContext.Provider>;
}

/**
 * Consumes the {@link EnvironmentState} provided by {@link EnvironmentProvider}.
 * Throws if used outside of an `EnvironmentProvider` so misuse is caught
 * during development rather than silently returning stale defaults.
 */
export function useEnvironment(): EnvironmentState {
  const value = useContext(EnvironmentContext);
  if (value === null) {
    throw new Error('useEnvironment must be used within an EnvironmentProvider');
  }
  return value;
}
