/**
 * Pure logic for theme resolution.
 *
 * Framework-agnostic helper (no React / DOM / localStorage access) that decides
 * which theme to apply at startup given a previously stored preference and the
 * current system preference. The stored value is read by the caller from
 * localStorage; when localStorage is unavailable the caller passes `null`,
 * which causes the system preference to be used (Req 12.5).
 *
 * This function is the target of Property 12 (theme resolution prefers the
 * stored value over the system value) and supporting unit tests.
 */

/** A concrete, resolved theme. */
export type Theme = 'light' | 'dark';

/**
 * Resolve the initial theme to apply.
 *
 * Returns the `stored` preference when it is present ('light' or 'dark'),
 * giving an explicit user choice precedence (Req 12.1, 12.4). When `stored` is
 * `null` — including the case where localStorage is unavailable and no
 * preference could be read — the `systemPreference` is used instead (Req 12.5).
 */
export function resolveInitialTheme(
  stored: Theme | null,
  systemPreference: Theme,
): Theme {
  return stored ?? systemPreference;
}
