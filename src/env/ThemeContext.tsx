/**
 * ThemeProvider — manages the current theme and persists it to
 * `localStorage` (Requirements 12.1, 12.3, 12.4, 12.5).
 *
 * Initial theme resolution delegates to the pure `resolveInitialTheme`
 * helper (src/logic/theme.ts): a previously stored preference wins over
 * the system `prefers-color-scheme` value, and a `null` stored value
 * (nothing saved, or localStorage unavailable) falls back to the system
 * preference (Req 12.4, 12.5).
 *
 * `setTheme`/`toggleTheme` update React state and persist to
 * `localStorage`; both localStorage reads and writes are wrapped in
 * try/catch so a throwing or unavailable localStorage (private browsing,
 * disabled storage, quota errors, etc.) degrades silently with no error
 * surfaced to the visitor (Req 12.5).
 *
 * The resolved theme is written to `document.documentElement`'s
 * `data-theme` attribute so CSS custom properties can react to it. A
 * plain synchronous `setAttribute` call is a same-tick DOM mutation, well
 * within the 16ms budget for Req 12.3 (the CSS token cascade repaint that
 * follows is the browser's normal style-recalc pipeline, not additional
 * JS work).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { resolveInitialTheme, type Theme } from '@logic/theme';
import { readSystemColorScheme } from './EnvironmentContext';

const THEME_STORAGE_KEY = 'portfolio:theme';

/**
 * Reads the persisted theme preference from `localStorage`.
 * Returns `null` silently (no thrown error) when localStorage is
 * unavailable, throws, or holds no/invalid value (Req 12.4, 12.5).
 */
export function readStoredTheme(): Theme | null {
  try {
    const stored = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Persists the theme preference to `localStorage`. Silently no-ops if
 * localStorage is unavailable or throws (Req 12.5).
 */
function writeStoredTheme(theme: Theme): void {
  try {
    globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Silent degradation per Req 12.5 — no error surfaced to the visitor.
  }
}

/** Applies the theme to the document so CSS custom properties can react. */
function applyThemeToDocument(theme: Theme): void {
  try {
    document.documentElement?.setAttribute('data-theme', theme);
  } catch {
    // Non-browser environment (SSR/tests) — nothing to apply.
  }
}

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Provides the current {@link Theme} plus `setTheme`/`toggleTheme` mutators
 * to the component tree, applying the theme to the DOM and persisting it
 * to localStorage on every change.
 */
export function ThemeProvider({ children }: ThemeProviderProps): JSX.Element {
  const [theme, setThemeState] = useState<Theme>(() =>
    resolveInitialTheme(readStoredTheme(), readSystemColorScheme()),
  );

  // Apply on mount and on every subsequent change (Req 12.3).
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    writeStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: Theme = current === 'light' ? 'dark' : 'light';
      writeStoredTheme(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Consumes the {@link ThemeContextValue} provided by {@link ThemeProvider}.
 * Throws if used outside of a `ThemeProvider`.
 */
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (value === null) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return value;
}
