/**
 * LoadingScreen — the full-viewport overlay shown while Portfolio assets
 * are being fetched and initialized (Req 1.5, 1.6, 1.7).
 *
 * Behavior:
 * - While `isLoading` is true, renders a full-viewport overlay with a
 *   continuously animated CSS spinner and blocks pointer/keyboard
 *   interaction with the content underneath (Req 1.5).
 * - When `isLoading` transitions from true to false, starts a
 *   {@link FADE_OUT_DURATION_MS} (300ms) opacity fade-out. A
 *   {@link FADE_HARD_CAP_MS} (500ms) timer, started at the same moment,
 *   force-removes the overlay if the fade transition hasn't naturally
 *   finished by then (Req 1.6). `onDismissed` fires exactly once, from
 *   whichever of the two timers resolves first; the other is cleared.
 * - A {@link GLOBAL_TIMEOUT_MS} (10s) timer starts on mount. If `isLoading`
 *   is still true when it fires, the overlay is removed immediately
 *   (`onDismissed`) and `onTimeout` is called so the parent can decide to
 *   fallback-render any assets that didn't finish loading (Req 1.7). Note
 *   that unloaded *assets* falling back is the parent/section's
 *   responsibility — this component's job is only to stop blocking and to
 *   signal that the timeout occurred.
 *
 * Interaction blocking mechanism: a full-viewport `position: fixed`
 * overlay with a high z-index and `pointer-events: auto` is the primary
 * mechanism — while mounted and covering the viewport, no pointer event
 * can reach the elements underneath, and being first in DOM/tab order
 * with `role="alert"`/`aria-busy` keeps keyboard and assistive-tech focus
 * on the overlay rather than the content behind it. We deliberately avoid
 * reaching outside this component (e.g. toggling `aria-hidden`/`inert` on
 * the app root) to keep the component self-contained.
 */

import { useEffect, useRef, useState } from 'react';
import styles from './LoadingScreen.module.css';

/** Duration of the opacity fade-out once loading completes (Req 1.6). */
export const FADE_OUT_DURATION_MS = 300;

/** Hard cap, measured from when loading finished, after which the overlay
 * is force-removed even if the fade-out transition hasn't finished (Req 1.6). */
export const FADE_HARD_CAP_MS = 500;

/** Global timeout, measured from mount (page load), after which the
 * overlay is removed regardless of load state (Req 1.7). */
export const GLOBAL_TIMEOUT_MS = 10000;

type Phase = 'loading' | 'fading' | 'removed';

export interface LoadingScreenProps {
  /** Whether the Portfolio is still loading assets. Controlled by the parent. */
  isLoading: boolean;
  /** Accessible/visible label describing the loading state. */
  label?: string;
  /**
   * Fired exactly once, when the overlay has been fully removed — either
   * because the fade-out completed, the 500ms hard cap was reached, or the
   * 10s global timeout fired.
   */
  onDismissed?: () => void;
  /**
   * Fired if the 10s global timeout elapses while `isLoading` is still
   * true. Distinct from `onDismissed`: this signals the parent should
   * fallback-render any assets that failed to load in time (Req 1.7).
   */
  onTimeout?: () => void;
}

/**
 * Full-viewport loading overlay. See module docs above for timing/blocking
 * behavior and the requirements it satisfies.
 */
export function LoadingScreen({
  isLoading,
  label = 'Loading',
  onDismissed,
  onTimeout,
}: LoadingScreenProps): JSX.Element | null {
  const [phase, setPhase] = useState<Phase>('loading');

  const dismissedRef = useRef(false);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardCapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const globalTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onDismissedRef = useRef(onDismissed);
  onDismissedRef.current = onDismissed;
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const clearFadeTimers = (): void => {
    if (fadeTimerRef.current !== null) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (hardCapTimerRef.current !== null) {
      clearTimeout(hardCapTimerRef.current);
      hardCapTimerRef.current = null;
    }
  };

  const dismiss = (): void => {
    clearFadeTimers();
    if (globalTimeoutRef.current !== null) {
      clearTimeout(globalTimeoutRef.current);
      globalTimeoutRef.current = null;
    }
    setPhase('removed');
    if (!dismissedRef.current) {
      dismissedRef.current = true;
      onDismissedRef.current?.();
    }
  };

  // 10s global timeout, started once on mount (Req 1.7).
  useEffect(() => {
    globalTimeoutRef.current = setTimeout(() => {
      globalTimeoutRef.current = null;
      onTimeoutRef.current?.();
      dismiss();
    }, GLOBAL_TIMEOUT_MS);

    return () => {
      if (globalTimeoutRef.current !== null) {
        clearTimeout(globalTimeoutRef.current);
        globalTimeoutRef.current = null;
      }
    };
    // Runs exactly once for the lifetime of the mount, per Req 1.7's
    // "10 seconds of page load" wording.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loading -> fade-out transition (Req 1.6), with the 500ms hard cap.
  useEffect(() => {
    if (isLoading) {
      return;
    }
    if (phase !== 'loading') {
      return;
    }

    setPhase('fading');

    fadeTimerRef.current = setTimeout(() => {
      fadeTimerRef.current = null;
      dismiss();
    }, FADE_OUT_DURATION_MS);

    hardCapTimerRef.current = setTimeout(() => {
      hardCapTimerRef.current = null;
      dismiss();
    }, FADE_HARD_CAP_MS);

    return clearFadeTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  useEffect(() => clearFadeTimers, []);

  if (phase === 'removed') {
    return null;
  }

  return (
    <div
      className={styles.overlay}
      data-phase={phase}
      role="alert"
      aria-busy={phase === 'loading'}
      aria-live="polite"
    >
      <div className={styles.spinner} aria-hidden="true" />
      <p className={styles.label}>{label}</p>
    </div>
  );
}
