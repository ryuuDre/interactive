/**
 * RenderModeProvider — exposes the current {@link RenderMode} and lets
 * consumers switch to the Fallback layout at runtime (Requirements 9.1, 9.2).
 *
 * Initialization: when `capability.webglSupported` is `false`, the Portfolio
 * never attempts the WebGL layout and starts directly in `'fallback'`
 * (Req 9.1). `capability` is sourced from the `EnvironmentProvider`, so
 * `RenderModeProvider` must be mounted underneath it.
 *
 * Runtime switch: `reportContextLoss()` is exposed for consumers (e.g. an
 * R3F canvas's WebGL `webglcontextlost` handler, wired in a later Hero/Scene
 * task) to call when a previously-working WebGL context is lost. Calling it
 * flips `renderMode` to `'fallback'` and is idempotent — once in fallback,
 * further calls are no-ops (Req 9.2). This task only implements the
 * provider's ability to receive that signal; the actual context-loss event
 * listener is wired up in later tasks.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { RenderMode } from '@/types';
import { useEnvironment } from './EnvironmentContext';

export interface RenderModeContextValue {
  renderMode: RenderMode;
  /** Switches to the Fallback layout at runtime (e.g. on WebGL context loss). */
  reportContextLoss: () => void;
}

const RenderModeContext = createContext<RenderModeContextValue | null>(null);

export interface RenderModeProviderProps {
  children: ReactNode;
}

/**
 * Provides the current {@link RenderMode}, seeded from device capability,
 * with the ability to switch to `'fallback'` at runtime via
 * `reportContextLoss()`. Must be mounted underneath `EnvironmentProvider`.
 */
export function RenderModeProvider({ children }: RenderModeProviderProps): JSX.Element {
  const { capability } = useEnvironment();
  const [renderMode, setRenderMode] = useState<RenderMode>(() =>
    capability.webglSupported ? 'webgl' : 'fallback',
  );

  const reportContextLoss = useCallback(() => {
    setRenderMode('fallback');
  }, []);

  const value = useMemo<RenderModeContextValue>(
    () => ({ renderMode, reportContextLoss }),
    [renderMode, reportContextLoss],
  );

  return <RenderModeContext.Provider value={value}>{children}</RenderModeContext.Provider>;
}

/**
 * Consumes the {@link RenderModeContextValue} provided by
 * {@link RenderModeProvider}. Throws if used outside of a
 * `RenderModeProvider`.
 */
export function useRenderMode(): RenderModeContextValue {
  const value = useContext(RenderModeContext);
  if (value === null) {
    throw new Error('useRenderMode must be used within a RenderModeProvider');
  }
  return value;
}
