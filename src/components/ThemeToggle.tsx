/**
 * ThemeToggle — pointer- and keyboard-operable control that switches
 * between light and dark modes (Req 12.2).
 *
 * Renders a native `<button>` so pointer activation (click) and keyboard
 * activation (Enter/Space) work without any extra key-handling code.
 * Clicking calls `toggleTheme()` from the theme provider; the provider's
 * own `useEffect` synchronously applies the new `data-theme` attribute to
 * `document.documentElement` and persists the choice to `localStorage` on
 * every change, so this component performs no DOM mutation or
 * persistence of its own (Req 12.3, 12.4, 12.5).
 *
 * The accessible label always describes the action that activating the
 * button will perform ("Switch to dark mode" while in light mode, and
 * vice versa), so assistive technology users hear the button's current
 * state via the resulting action. A visible icon + text label also
 * reflects the *current* theme so the state is never conveyed by color
 * alone (Req 11.5).
 */

import { useTheme } from '@env/ThemeContext';
import styles from './ThemeToggle.module.css';

/** Minimal sun icon, shown while the current theme is light. */
function SunIcon(): JSX.Element {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </g>
    </svg>
  );
}

/** Minimal moon icon, shown while the current theme is dark. */
function MoonIcon(): JSX.Element {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
      />
    </svg>
  );
}

/**
 * Theme toggle control. Reads the current theme and `toggleTheme` mutator
 * from {@link useTheme} and requires no props.
 */
export function ThemeToggle(): JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === 'light' ? 'dark' : 'light';

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} mode`}
    >
      {theme === 'light' ? <SunIcon /> : <MoonIcon />}
      <span className={styles.label}>{theme === 'light' ? 'Light' : 'Dark'}</span>
    </button>
  );
}
