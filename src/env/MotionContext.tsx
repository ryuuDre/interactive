/**
 * MotionProvider — exposes the reactive `prefers-reduced-motion` state as
 * its own context (Requirement 13.3), mirroring the design's architecture
 * diagram where the Motion Provider is a sibling of the Theme and Render
 * Mode providers under the shared Environment/Capability provider.
 *
 * The underlying reactive value is owned by `EnvironmentProvider` (it also
 * drives non-motion concerns), so `MotionProvider` simply re-exposes it
 * through a dedicated `useMotion()` hook. This keeps motion-consuming
 * components (Hero pointer rotation, Skills focus animation, Timeline
 * entrance animation, scroll-behavior resolution) decoupled from the
 * broader `EnvironmentState` shape, and gives Req 13 its own seam.
 *
 * Because the value is sourced from `EnvironmentProvider`'s matchMedia
 * `change` listener, motion behavior updates live when the visitor changes
 * their OS-level `prefers-reduced-motion` setting while the Portfolio is
 * open — no page reload required (Req 13.3).
 */

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useEnvironment } from './EnvironmentContext';

export interface MotionContextValue {
  /** Reactive: mirrors `EnvironmentState.prefersReducedMotion`. */
  prefersReducedMotion: boolean;
}

const MotionContext = createContext<MotionContextValue | null>(null);

export interface MotionProviderProps {
  children: ReactNode;
}

/**
 * Provides {@link MotionContextValue} to the component tree. Must be
 * mounted underneath `EnvironmentProvider`.
 */
export function MotionProvider({ children }: MotionProviderProps): JSX.Element {
  const { prefersReducedMotion } = useEnvironment();
  const value = useMemo<MotionContextValue>(
    () => ({ prefersReducedMotion }),
    [prefersReducedMotion],
  );
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

/**
 * Consumes the {@link MotionContextValue} provided by {@link MotionProvider}.
 * Throws if used outside of a `MotionProvider`.
 */
export function useMotion(): MotionContextValue {
  const value = useContext(MotionContext);
  if (value === null) {
    throw new Error('useMotion must be used within a MotionProvider');
  }
  return value;
}
